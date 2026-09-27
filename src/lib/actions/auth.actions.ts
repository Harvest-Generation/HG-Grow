'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logEvent } from './activity.actions'
import { createUserSchema, updateUserRoleSchema } from '@/lib/schemas/user.schema'
import { requestResetSchema, updatePasswordSchema } from '@/lib/schemas/auth.schemas'
import type { ActionResult, SessionUser, UserRole } from '@/lib/types/app.types'
import type { CreateUserInput, UpdateUserRoleInput } from '@/lib/schemas/user.schema'
import type { RequestResetInput, UpdatePasswordInput, SignUpInput } from '@/lib/schemas/auth.schemas'
import { signUpSchema, verifyOtpSchema, loginOtpSchema } from '@/lib/schemas/auth.schemas'
import type { VerifyOtpInput, LoginOtpInput } from '@/lib/schemas/auth.schemas'
import { actionError, requireActiveUser, requireSuperAdmin, requirePermission } from '@/lib/auth/authorization'

function normalizeInternalReturnTo(returnTo?: string) {
  if (!returnTo || !returnTo.startsWith('/') || returnTo.startsWith('//')) {
    return undefined
  }

  try {
    const parsed = new URL(returnTo, 'http://internal.local')
    return parsed.pathname + parsed.search
  } catch {
    return undefined
  }
}

export async function getSessionUser(): Promise<ActionResult<SessionUser>> {
  try {
    const { supabase, user } = await requireActiveUser()

    const { data: userRow, error: rowError } = await supabase
      .from('users')
      .select('id, email, full_name, role, avatar_url, is_active, deleted_at')
      .eq('id', user.id)
      .single()

    if (rowError || !userRow || !userRow.is_active || userRow.deleted_at) {
      return { success: false, error: 'User profile not found' }
    }

    return {
      success: true,
      data: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        role: userRow.role as UserRole,
        avatarUrl: userRow.avatar_url,
      }
    }
  } catch (err) {
    console.error('[getSessionUser]', err)
    return { success: false, error: actionError(err, 'Operation failed. Please try again.') }
  }
}

export async function signInWithPassword(email: string, password: string): Promise<ActionResult<{ role: string }>> {
  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      return { success: false, error: 'Invalid email or password.' }
    }

    if (!data.user) {
      return { success: false, error: 'Sign in failed. Please try again.' }
    }

    // Fetch role from users table
    const { data: userRow } = await supabase
      .from('users')
      .select('role, is_active, deleted_at')
      .eq('id', data.user.id)
      .single()

    if (!userRow?.is_active || userRow.deleted_at) {
      await supabase.auth.signOut()
      return { success: false, error: 'Account is inactive.' }
    }

    const role = userRow?.role ?? 'user'

    await logEvent(data.user.id, 'user_login', 'users', data.user.id, {
      method: 'password',
    })
    revalidatePath('/', 'layout')
    return { success: true, data: { role } }
  } catch (err) {
    console.error('[signInWithPassword]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function signUpWithPassword(input: SignUpInput): Promise<ActionResult<{ role: string }>> {
  try {
    const parsed = signUpSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const { email, password, fullName } = parsed.data
    const supabase = await createServerClient()

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })

    if (error) {
      if (error.message.includes('already registered')) {
        return { success: false, error: 'A user with this email already exists.' }
      }
      return { success: false, error: error.message || 'Sign up failed. Please try again.' }
    }

    if (!data.user) {
      return { success: false, error: 'Sign up failed. Please try again.' }
    }

    // Insert learner profile for the new user
    await supabase.from('learner_profiles').insert({
      user_id: data.user.id,
      whatsapp_opt_in: false
    })

    // Role will default to 'user' as per DB trigger. Let's return 'user'.
    return { success: true, data: { role: 'user' } }
  } catch (err) {
    console.error('[signUpWithPassword]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}


export async function signOut(): Promise<ActionResult<void>> {
  try {
    const supabase = await createServerClient()
    await supabase.auth.signOut()
    revalidatePath('/', 'layout')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[signOut]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function createUser(input: CreateUserInput): Promise<ActionResult<{ id: string }>> {
  try {
    const { admin } = await requirePermission('manage_users')

    // 2. Validate input
    const parsed = createUserSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const { email, fullName, role, password } = parsed.data
    if (role !== 'user') await requireSuperAdmin()

    // 3. Create auth user via service role (bypasses email confirmation)
    const adminClient = createAdminClient()
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    })

    if (authError || !authData.user) {
      console.error('[createUser] auth.admin.createUser failed:', authError)
      // Surface duplicate email as a friendly message
      if (authError?.message?.includes('already registered')) {
        return { success: false, error: 'A user with this email already exists.' }
      }
      return { success: false, error: 'Failed to create user account. Please try again.' }
    }

    // 4. The handle_new_user trigger has inserted a public.users row.
    //    Update it to set the correct role (trigger defaults to no role/learner).
    const { error: updateError } = await adminClient
      .from('users')
      .update({ role, full_name: fullName })
      .eq('id', authData.user.id)

    if (updateError) {
      console.error('[createUser] Failed to set role:', updateError)
      return { success: false, error: 'User was created, but role provisioning failed.' }
    }

    // 5. If learner or teacher, create learner_profile row
    if (role === 'user' || role === 'admin') {
      const { error: profileError } = await adminClient
        .from('learner_profiles')
        .insert({ user_id: authData.user.id, whatsapp_opt_in: false })
      if (profileError) throw profileError
    }

    // 6. Log + revalidate
    await logEvent(admin.id, 'user_login', 'users', authData.user.id, {
      action: 'admin_created',
      created_role: role,
    })
    revalidatePath('/admin/users')

    return { success: true, data: { id: authData.user.id } }
  } catch (err) {
    console.error('[createUser]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function updateUserRole(input: UpdateUserRoleInput): Promise<ActionResult<void>> {
  try {
    const { admin } = await requireSuperAdmin()
    if (input.userId === admin.id) return { success: false, error: 'Cannot change your own role' }

    const parsed = updateUserRoleSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const adminClient = createAdminClient()
    const { error } = await adminClient
      .from('users')
      .update({ role: parsed.data.role })
      .eq('id', parsed.data.userId)

    if (error) throw error

    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateUserRole]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function deleteUser(userId: string): Promise<ActionResult<void>> {
  try {
    const { admin } = await requirePermission('manage_users')

    if (admin.id === userId) {
      return { success: false, error: 'Cannot delete your own account' }
    }

    const adminClient = createAdminClient()
    const { data: target, error: targetError } = await adminClient.from('users').select('role').eq('id', userId).single()
    if (targetError || !target) return { success: false, error: 'Account not found' }
    if (target.role !== 'user') await requireSuperAdmin()
    let deleteQuery = adminClient
      .from('users')
      .update({ deleted_at: new Date().toISOString(), is_active: false })
      .eq('id', userId)
    if (admin.role !== 'super_admin') deleteQuery = deleteQuery.eq('role', 'user')
    const { error } = await deleteQuery

    if (error) throw error

    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteUser]', err)
    return { success: false, error: 'Failed to delete user. Please try again.' }
  }
}

export async function requestPasswordReset(input: RequestResetInput): Promise<ActionResult<void>> {
  try {
    const parsed = requestResetSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const supabase = await createServerClient()
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password`,
    })

    if (error) {
      console.error('[requestPasswordReset]', error)
      // Don't reveal whether email exists
    }

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[requestPasswordReset]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function updatePassword(input: UpdatePasswordInput): Promise<ActionResult<void>> {
  try {
    const parsed = updatePasswordSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const supabase = await createServerClient()
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password })

    if (error) {
      console.error('[updatePassword]', error)
      return { success: false, error: 'Failed to update password. Your session may have expired.' }
    }

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updatePassword]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function sendAuthOTP(email: string, type: 'magiclink' | 'otp', returnTo?: string): Promise<ActionResult<{ waitSeconds?: number }>> {
  try {
    const parsed = loginOtpSchema.safeParse({ email })
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const supabase = await createServerClient()
    
    let redirectUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`
    const safeReturnTo = normalizeInternalReturnTo(returnTo)
    if (safeReturnTo) {
      redirectUrl += `?returnTo=${encodeURIComponent(safeReturnTo)}`
    }
    
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: redirectUrl,
      },
    })
    
    if (error) {
      if (error.message.includes('request this after')) {
        const match = error.message.match(/after (\d+) seconds/)
        const waitSeconds = match ? parseInt(match[1], 10) : 60
        return { success: true, data: { waitSeconds } }
      }
      throw error
    }

    return { success: true, data: {} }
  } catch (err: any) {
    console.error('[sendAuthOTP]', err)
    return { success: false, error: err?.message || 'Failed to send verification code. Please try again.' }
  }
}

export async function verifyAuthOTP(input: VerifyOtpInput): Promise<ActionResult<{ role: string; needsName: boolean }>> {
  try {
    const parsed = verifyOtpSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const supabase = await createServerClient()
    const { data, error } = await supabase.auth.verifyOtp({
      email: parsed.data.email,
      token: parsed.data.code,
      type: 'email',
    })

    if (error) {
      return { success: false, error: 'Invalid or expired verification code.' }
    }

    if (!data.user) {
      return { success: false, error: 'Verification failed. Please try again.' }
    }

    // Fetch role from users table
    const { data: userRow } = await supabase
      .from('users')
      .select('role, full_name, is_active, deleted_at')
      .eq('id', data.user.id)
      .single()

    if (!userRow?.is_active || userRow.deleted_at) {
      await supabase.auth.signOut()
      return { success: false, error: 'Account is inactive.' }
    }

    const role = userRow?.role ?? 'user'
    const needsName = !userRow?.full_name || userRow.full_name.trim() === ''

    await logEvent(data.user.id, 'user_login', 'users', data.user.id, {
      method: 'email_otp',
    })
    revalidatePath('/', 'layout')
    return { success: true, data: { role, needsName } }
  } catch (err) {
    console.error('[verifyAuthOTP]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function updateProfileName(fullName: string): Promise<ActionResult<void>> {
  try {
    if (!fullName || fullName.trim().length < 2) {
      return { success: false, error: 'Name must be at least 2 characters long.' }
    }

    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return { success: false, error: 'Unauthenticated' }
    }

    const { error } = await supabase
      .from('users')
      .update({ full_name: fullName.trim() })
      .eq('id', user.id)

    if (error) throw error

    revalidatePath('/', 'layout')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateProfileName]', err)
    return { success: false, error: 'Failed to update name. Please try again.' }
  }
}
