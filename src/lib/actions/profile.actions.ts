'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'
import { z } from 'zod'
import { profileSchema, type ProfileInput } from '@/lib/schemas/profile.schema'

export async function getProfile(): Promise<ActionResult<ProfileInput>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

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
  } catch (err: any) {
    console.error('[getProfile]', err)
    return { success: false, error: 'Failed to load profile' }
  }
}

export async function updateProfile(input: ProfileInput): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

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
  } catch (err: any) {
    console.error('[updateProfile]', err)
    return { success: false, error: 'Failed to update profile' }
  }
}

export async function updateCohort(userId: string, cohortLabel: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (caller?.role !== 'admin') return { success: false, error: 'Unauthorized' }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // Upsert learner profile
    const { error } = await adminClient
      .from('learner_profiles')
      .upsert({ user_id: userId, cohort_label: cohortLabel || null })

    if (error) throw error

    revalidatePath(`/admin/users/${userId}`)
    revalidatePath('/admin/users')
    
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[updateCohort]', err)
    return { success: false, error: 'Failed to update cohort' }
  }
}

export async function getUserProfileDetails(userId: string): Promise<ActionResult<any>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Using admin client to fetch user data as we might be querying other users (if admin)
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data: userData, error: userError } = await adminClient
      .from('users')
      .select('id, email, full_name, phone, role, created_at')
      .eq('id', userId)
      .single()

    if (userError || !userData) return { success: false, error: 'User not found' }

    // Fetch cohort and teacher assignment
    const { data: profile } = await adminClient
      .from('learner_profiles')
      .select('cohort_label')
      .eq('user_id', userId)
      .single()

    const { data: assignment } = await adminClient
      .from('teacher_assignments')
      .select('teacher:users!teacher_assignments_teacher_id_fkey(full_name)')
      .eq('learner_id', userId)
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
  } catch (err: any) {
    console.error('[getUserProfileDetails]', err)
    return { success: false, error: 'Failed to load user profile' }
  }
}
