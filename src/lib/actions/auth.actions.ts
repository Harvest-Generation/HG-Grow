'use server'

import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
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
import { actionError, AuthorizationError, requireActiveUser, requireSuperAdmin, requirePermission } from '@/lib/auth/authorization'
import { safeReturnTo } from '@/lib/auth/return-to'
import { parseCsv } from '@/lib/reporting/csv'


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
    if (!(err instanceof AuthorizationError && err.code === 'UNAUTHENTICATED')) {
      console.error('[getSessionUser]', err)
    }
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

type ProvisionResult = { status: 'created'; id: string } | { status: 'exists' } | { status: 'failed' }

// Creates a confirmed account with an unguessable random password that is never
// shown, emailed or stored; the person signs in with an emailed one-time code.
async function provisionAccount(adminClient: ReturnType<typeof createAdminClient>,
  account: { email: string; fullName: string; role: UserRole }): Promise<ProvisionResult> {
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email: account.email,
    password: randomBytes(32).toString('base64url'),
    email_confirm: true,
    user_metadata: { full_name: account.fullName },
  })
  if (authError || !authData.user) {
    if (authError?.message?.toLowerCase().includes('already')) return { status: 'exists' }
    console.error('[provisionAccount] auth.admin.createUser failed:', authError)
    return { status: 'failed' }
  }
  // handle_new_user created the public.users row as a Learner; apply the chosen role.
  const { error: updateError } = await adminClient.from('users')
    .update({ role: account.role, full_name: account.fullName }).eq('id', authData.user.id)
  if (updateError) {
    console.error('[provisionAccount] role update failed:', updateError)
    return { status: 'failed' }
  }
  if (account.role === 'user' || account.role === 'admin') {
    const { error: profileError } = await adminClient.from('learner_profiles')
      .upsert({ user_id: authData.user.id, whatsapp_opt_in: false }, { onConflict: 'user_id', ignoreDuplicates: true })
    if (profileError) console.error('[provisionAccount] learner profile failed:', profileError)
  }
  return { status: 'created', id: authData.user.id }
}

// Sends the standard sign-in email (link + one-time code). Uses a cookie-less
// anon client so the sender's own session is untouched.
async function sendSignInInvitation(email: string) {
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await anon.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback` },
  })
  if (error) console.error('[sendSignInInvitation]', error)
  return !error
}

export async function createUser(input: CreateUserInput): Promise<ActionResult<{ id: string; invited: boolean }>> {
  try {
    const { admin } = await requirePermission('manage_users')
    const parsed = createUserSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
    // manage_users covers Learners only; staff accounts need a Super Admin.
    if (parsed.data.role !== 'user') await requireSuperAdmin()

    const result = await provisionAccount(createAdminClient(), parsed.data)
    if (result.status === 'exists') return { success: false, error: 'A user with this email already exists.' }
    if (result.status === 'failed') return { success: false, error: 'Failed to create user account. Please try again.' }
    const invited = parsed.data.sendInvite ? await sendSignInInvitation(parsed.data.email) : false

    await logEvent(admin.id, 'account_provisioned', 'users', result.id, {
      account_id: result.id, created_role: parsed.data.role, invited, method: 'single',
    })
    revalidatePath('/admin/users')
    return { success: true, data: { id: result.id, invited } }
  } catch (err) {
    console.error('[createUser]', err)
    return { success: false, error: actionError(err, 'Operation failed. Please try again.') }
  }
}

// Resend the sign-in email (link + one-time code) to an existing active account.
export async function sendSignInEmail(userId: string): Promise<ActionResult> {
  try {
    const { admin } = await requirePermission('manage_users')
    const adminClient = createAdminClient()
    const { data: target, error } = await adminClient.from('users')
      .select('id, email, role, is_active, deleted_at').eq('id', userId).maybeSingle()
    if (error) throw error
    if (!target || !target.is_active || target.deleted_at) return { success: false, error: 'Account is not active.' }
    if (target.role !== 'user') await requireSuperAdmin()
    if (!await sendSignInInvitation(target.email)) {
      return { success: false, error: 'Could not send the email. Wait a minute and try again.' }
    }
    await logEvent(admin.id, 'account_updated', 'users', target.id, { action: 'sign_in_email_sent', account_id: target.id })
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[sendSignInEmail]', err)
    return { success: false, error: actionError(err, 'Could not send the email.') }
  }
}

export type ImportRowResult = {
  line: number
  email: string
  status: 'created' | 'exists' | 'invalid' | 'forbidden' | 'duplicate' | 'failed'
  message: string
}
const MAX_IMPORT_ROWS = 200

/**
 * CSV import: header row with email, full_name and optional role
 * (learner/user, admin, super_admin). Validates every row first, creates the
 * valid ones and returns a per-row summary. Staff roles require a Super Admin.
 */
export async function importUsersFromCsv(csvText: string, sendInvite: boolean): Promise<ActionResult<{ created: number; rows: ImportRowResult[] }>> {
  try {
    const { admin } = await requirePermission('manage_users')
    if (typeof csvText !== 'string' || csvText.length > 200_000) return { success: false, error: 'CSV is too large.' }
    const table = parseCsv(csvText)
    if (table.length < 2) return { success: false, error: 'Add a header row and at least one account.' }
    const header = table[0].map(cell => cell.trim().toLowerCase().replace(/\s+/g, '_'))
    const emailColumn = header.indexOf('email')
    const nameColumn = header.findIndex(cell => cell === 'full_name' || cell === 'name')
    const roleColumn = header.indexOf('role')
    if (emailColumn < 0 || nameColumn < 0) return { success: false, error: 'Header must include "email" and "full_name".' }
    if (table.length - 1 > MAX_IMPORT_ROWS) return { success: false, error: `Import at most ${MAX_IMPORT_ROWS} accounts at a time.` }

    const roleAliases: Record<string, UserRole> = { '': 'user', user: 'user', learner: 'user', admin: 'admin', super_admin: 'super_admin', 'super admin': 'super_admin' }
    const seen = new Set<string>()
    const rows: ImportRowResult[] = []
    const valid: { line: number; email: string; fullName: string; role: UserRole }[] = []
    for (const [index, cells] of table.slice(1).entries()) {
      const line = index + 2
      const role = roleAliases[(cells[roleColumn] ?? '').trim().toLowerCase()]
      const parsed = createUserSchema.safeParse({ email: cells[emailColumn] ?? '', fullName: cells[nameColumn] ?? '', role: role ?? 'user', sendInvite })
      const email = (cells[emailColumn] ?? '').trim().toLowerCase()
      if (!role) { rows.push({ line, email, status: 'invalid', message: 'Unknown role' }); continue }
      if (!parsed.success) { rows.push({ line, email, status: 'invalid', message: parsed.error.issues[0].message }); continue }
      if (seen.has(parsed.data.email)) { rows.push({ line, email, status: 'duplicate', message: 'Repeated in this file' }); continue }
      seen.add(parsed.data.email)
      if (role !== 'user' && admin.role !== 'super_admin') {
        rows.push({ line, email, status: 'forbidden', message: 'Only a Super Admin can create Admin accounts' }); continue
      }
      valid.push({ line, email: parsed.data.email, fullName: parsed.data.fullName, role })
    }

    const adminClient = createAdminClient()
    const { data: existing, error: existingError } = valid.length
      ? await adminClient.from('users').select('email').in('email', valid.map(row => row.email))
      : { data: [], error: null }
    if (existingError) throw existingError
    const taken = new Set((existing || []).map(row => row.email.toLowerCase()))

    let created = 0
    for (const row of valid) {
      if (taken.has(row.email)) { rows.push({ line: row.line, email: row.email, status: 'exists', message: 'Account already exists' }); continue }
      const result = await provisionAccount(adminClient, row)
      if (result.status !== 'created') {
        rows.push({ line: row.line, email: row.email, status: result.status, message: result.status === 'exists' ? 'Account already exists' : 'Could not create account' })
        continue
      }
      created++
      const invited = sendInvite ? await sendSignInInvitation(row.email) : false
      rows.push({ line: row.line, email: row.email, status: 'created', message: invited ? 'Created and invited' : 'Created' })
      await logEvent(admin.id, 'account_provisioned', 'users', result.id, {
        account_id: result.id, created_role: row.role, invited, method: 'csv_import',
      })
    }
    rows.sort((a, b) => a.line - b.line)
    revalidatePath('/admin/users')
    return { success: true, data: { created, rows } }
  } catch (err) {
    console.error('[importUsersFromCsv]', err)
    return { success: false, error: actionError(err, 'Import failed. Please try again.') }
  }
}

export async function updateUserRole(input: UpdateUserRoleInput): Promise<ActionResult<void>> {
  try {
    const { admin } = await requireSuperAdmin()
    if (input.userId === admin.id) return { success: false, error: 'Cannot change your own role' }

    const parsed = updateUserRoleSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const adminClient = createAdminClient()
    const { data: previous, error: previousError } = await adminClient
      .from('users').select('role').eq('id', parsed.data.userId).single()
    if (previousError || !previous) return { success: false, error: 'Account not found' }
    const { error } = await adminClient
      .from('users')
      .update({ role: parsed.data.role })
      .eq('id', parsed.data.userId)

    if (error) {
      // e.g. the last-Super-Admin guard (23514) explains itself.
      if (error.code === '23514') return { success: false, error: error.message }
      throw error
    }

    // Grants are cleared by the database on any role change; record who did it.
    await logEvent(admin.id, 'account_updated', 'users', parsed.data.userId, {
      action: 'role_changed', account_id: parsed.data.userId, previous_role: previous.role, new_role: parsed.data.role,
    })
    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateUserRole]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

async function getManageableAccount(userId: string) {
  const { admin } = await requirePermission('manage_users')
  if (admin.id === userId) return { error: 'Cannot change your own account' } as const

  const adminClient = createAdminClient()
  const { data: target, error } = await adminClient.from('users')
    .select('id, role, is_active, deleted_at, removed_at').eq('id', userId).maybeSingle()
  if (error) throw error
  if (!target || target.removed_at) return { error: 'Account not found' } as const
  if (target.role !== 'user') await requireSuperAdmin()
  return { admin, adminClient, target } as const
}

export async function deactivateUser(userId: string): Promise<ActionResult<void>> {
  try {
    const account = await getManageableAccount(userId)
    if ('error' in account) return { success: false, error: account.error ?? 'Account not found' }
    const { admin, adminClient, target } = account
    if (!target.is_active || target.deleted_at) return { success: false, error: 'Account is already deactivated.' }

    let query = adminClient.from('users').update({ is_active: false })
      .eq('id', userId).eq('is_active', true).is('removed_at', null)
    if (admin.role !== 'super_admin') query = query.eq('role', 'user')
    const { data, error } = await query.select('id').maybeSingle()
    if (error) {
      if (error.code === '23514') return { success: false, error: error.message }
      throw error
    }
    if (!data) return { success: false, error: 'Account changed. Refresh and try again.' }

    await logEvent(admin.id, 'account_updated', 'users', userId, {
      action: 'deactivated', account_id: userId, role: target.role,
    })
    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deactivateUser]', err)
    return { success: false, error: actionError(err, 'Could not deactivate account.') }
  }
}

export async function reactivateUser(userId: string): Promise<ActionResult<void>> {
  try {
    const account = await getManageableAccount(userId)
    if ('error' in account) return { success: false, error: account.error ?? 'Account not found' }
    const { admin, adminClient, target } = account
    if (target.is_active && !target.deleted_at) return { success: false, error: 'Account is already active.' }

    let query = adminClient.from('users').update({ is_active: true, deleted_at: null })
      .eq('id', userId).eq('is_active', false).is('removed_at', null)
    if (admin.role !== 'super_admin') query = query.eq('role', 'user')
    const { data, error } = await query.select('id').maybeSingle()
    if (error) {
      if (error.code === '23514') return { success: false, error: error.message }
      throw error
    }
    if (!data) return { success: false, error: 'Account changed. Refresh and try again.' }

    await logEvent(admin.id, 'account_updated', 'users', userId, {
      action: 'reactivated', account_id: userId, role: target.role,
    })
    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[reactivateUser]', err)
    return { success: false, error: actionError(err, 'Could not reactivate account.') }
  }
}

export async function deleteAccountRecord(userId: string): Promise<ActionResult<void>> {
  try {
    const account = await getManageableAccount(userId)
    if ('error' in account) return { success: false, error: account.error ?? 'Account not found' }
    const { admin, adminClient, target } = account

    // An unused account without history can be removed from Auth entirely.
    // Auth deletion cascades to public.users, so signed-in accounts and any
    // account with history must instead retain their row for reporting.
    const { data: canPermanentlyDelete, error: checkError } = await adminClient
      .rpc('can_delete_unused_account', { target_user_id: userId })
    if (checkError) throw checkError
    if (canPermanentlyDelete) {
      const { error } = await adminClient.auth.admin.deleteUser(userId)
      if (error) throw error
      await logEvent(admin.id, 'account_updated', 'users', userId, {
        action: 'unused_account_deleted', account_id: userId, role: target.role,
      })
      revalidatePath('/admin/users')
      return { success: true, data: undefined }
    }

    if (target.is_active && !target.deleted_at) return {
      success: false,
      error: 'Deactivate this account before deleting its record.',
    }

    // Keep the user row and its foreign keys so attendance, progress, and
    // reports remain intact. This also covers older soft-deleted accounts.
    const removedAt = new Date().toISOString()
    let query = adminClient.from('users').update({
      is_active: false,
      deleted_at: removedAt,
      removed_at: removedAt,
    }).eq('id', userId).or('is_active.eq.false,deleted_at.not.is.null').is('removed_at', null)
    if (admin.role !== 'super_admin') query = query.eq('role', 'user')
    const { data, error } = await query.select('id').maybeSingle()
    if (error) {
      if (error.code === '23514') return { success: false, error: error.message }
      throw error
    }
    if (!data) return { success: false, error: 'Account changed. Refresh and try again.' }

    await logEvent(admin.id, 'account_updated', 'users', userId, {
      action: 'account_removed_history_retained', account_id: userId, role: target.role,
    })
    revalidatePath('/admin/users')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteAccountRecord]', err)
    return { success: false, error: actionError(err, 'Could not delete the account record.') }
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
    const safeDestination = safeReturnTo(returnTo)
    if (safeDestination) {
      redirectUrl += `?returnTo=${encodeURIComponent(safeDestination)}`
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
