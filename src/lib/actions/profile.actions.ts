'use server'

import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'
import { z } from 'zod'
import { profileSchema, type ProfileInput } from '@/lib/schemas/profile.schema'
import {
  actionError,
  requireActiveUser,
  requireSuperAdmin,
  requireSelfOrAssignedTeacherOrAdmin,
} from '@/lib/auth/authorization'

const userIdSchema = z.string().uuid()

export async function getProfile(): Promise<ActionResult<ProfileInput>> {
  try {
    const { supabase, user } = await requireActiveUser()

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('full_name, phone, avatar_url')
      .eq('id', user.id)
      .single()

    if (userError) return { success: false, error: userError.message }

    return {
      success: true,
      data: {
        fullName: userData.full_name || '',
        phone: userData.phone || '',
        avatarUrl: userData.avatar_url || ''
      }
    }
  } catch (err) {
    console.error('[getProfile]', err)
    return { success: false, error: actionError(err, 'Failed to load profile') }
  }
}

export async function updateProfile(input: ProfileInput): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireActiveUser()

    const parsed = profileSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    // Update users table
    const { error: userError } = await supabase
      .from('users')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone || null,
        avatar_url: parsed.data.avatarUrl || null
      })
      .eq('id', user.id)

    if (userError) return { success: false, error: userError.message }


    revalidatePath('/learner/settings')
    revalidatePath('/learner')
    revalidatePath('/admin/settings')
    revalidatePath('/admin')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateProfile]', err)
    return { success: false, error: actionError(err, 'Failed to update profile') }
  }
}

export async function updateCohort(userId: string, cohortLabel: string): Promise<ActionResult> {
  try {
    const parsedUserId = userIdSchema.safeParse(userId)
    if (!parsedUserId.success) return { success: false, error: 'Invalid user ID' }

    await requireSuperAdmin()
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // Upsert learner profile
    const { error } = await adminClient
      .from('learner_profiles')
      .upsert({ user_id: parsedUserId.data, cohort_label: cohortLabel || null })

    if (error) throw error

    revalidatePath(`/admin/users/${parsedUserId.data}`)
    revalidatePath('/admin/users')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateCohort]', err)
    return { success: false, error: actionError(err, 'Failed to update cohort') }
  }
}

export async function getUserProfileDetails(userId: string): Promise<ActionResult<any>> {
  try {
    const parsedUserId = userIdSchema.safeParse(userId)
    if (!parsedUserId.success) return { success: false, error: 'Invalid user ID' }

    const { adminClient } = await requireSelfOrAssignedTeacherOrAdmin(parsedUserId.data)

    const { data: userData, error: userError } = await adminClient
      .from('users')
      .select('id, email, full_name, phone, role, created_at, is_active, deleted_at')
      .eq('id', parsedUserId.data)
      .single()

    if (userError || !userData || !userData.is_active || userData.deleted_at) {
      return { success: false, error: 'User not found' }
    }

    // Fetch cohort and teacher assignment
    const { data: profile } = await adminClient
      .from('learner_profiles')
      .select('cohort_label')
      .eq('user_id', parsedUserId.data)
      .single()

    const { data: assignment } = await adminClient
      .from('teacher_assignments')
      .select('teacher:users!teacher_assignments_teacher_id_fkey(full_name)')
      .eq('learner_id', parsedUserId.data)
      .eq('is_active', true)
      .single()

    return {
      success: true,
      data: {
        ...userData,
        cohort_label: profile?.cohort_label,
        teacher_name: (assignment?.teacher as any)?.full_name
      }
    }
  } catch (err) {
    console.error('[getUserProfileDetails]', err)
    return { success: false, error: actionError(err, 'Failed to load user profile') }
  }
}
