'use server'

import { requireActiveUser } from '@/lib/auth/authorization'
import { groupByTrack, trackProgress, type TrackProgress } from '@/lib/curriculum/hierarchy'
import type { ActionResult } from '@/lib/types/app.types'

export type CompletionProvenance = {
  method: string | null
  sessionTitle: string | null
  sessionDate: string | null
  teachers: string[]
}

export interface LearnerModule {
  id: string
  title: string
  module_code: string | null
  description: string | null
  category: string | null
  module_order: number
  estimated_minutes: number | null
  status: 'not_started' | 'in_progress' | 'completed'
  completed_at: string | null
  started_at: string | null
  parent_id: string | null
  module_group: string | null
  trackTitle: string | null
  provenance: CompletionProvenance | null
  /**
   * Why study notes are (or aren't) open: 'completed' by attendance, 'teaching'
   * because this Admin may teach the Module (or manages the curriculum), else 'locked'.
   */
  notesAccess: 'completed' | 'teaching' | 'locked'
}

export interface LearnerTrack {
  id: string
  title: string
  description: string | null
  category: string | null
  module_code: string | null
  modules: LearnerModule[]
}

export interface LearnerDashboardData {
  /** Overall share of published Modules completed (Tracks never count). */
  progress: number
  completedModules: number
  totalModules: number
  journey: TrackProgress[]
  tracks: LearnerTrack[]
  /** Completed Modules, most recent first. */
  completed: LearnerModule[]
}

type CompletionRow = {
  module_id: string
  completed_at: string | null
  completion_method: string | null
  session: { id: string; title: string; starts_at: string } | null
  teachers: string[]
}

export async function getLearnerDashboardData(): Promise<ActionResult<LearnerDashboardData>> {
  try {
    const { supabase, user } = await requireActiveUser()

    const [modulesResult, progressResult, completionsResult] = await Promise.all([
      supabase.from('modules')
        .select('id, parent_id, title, module_code, description, category, module_order, estimated_minutes, module_group')
        .eq('is_published', true).is('deleted_at', null)
        .is('archived_at', null).is('hidden_at', null)
        .order('module_order', { ascending: true }),
      supabase.from('learner_progress').select('module_id, status, started_at, completed_at').eq('learner_id', user.id),
      // Historical provenance: source session -> session teachers (never permanent assignments).
      supabase.rpc('get_my_completions'),
    ])
    const error = modulesResult.error || progressResult.error || completionsResult.error
    if (error) {
      console.error('[getLearnerDashboardData]', error)
      return { success: false, error: 'Unable to load your curriculum' }
    }

    // Admins can open the notes of Modules they may teach without attending. Ask the
    // database per Module using the same rule as storage RLS (learners never can).
    const teachable = new Set<string>()
    if (user.role !== 'user') {
      const leafIds = (modulesResult.data || []).filter(row => row.parent_id).map(row => row.id)
      const checks = await Promise.all(leafIds.map(id => supabase.rpc('can_access_module_notes', { target_module_id: id })))
      checks.forEach((check, index) => { if (check.data === true) teachable.add(leafIds[index]) })
    }

    const progressByModule = new Map((progressResult.data || []).map(row => [row.module_id, row]))
    const provenanceByModule = new Map(((completionsResult.data ?? []) as unknown as CompletionRow[]).map(row => [row.module_id, row]))
    const availableTracks = new Set((modulesResult.data || []).filter(row => !row.parent_id).map(row => row.id))
    const rows = (modulesResult.data || []).filter(row => !row.parent_id || availableTracks.has(row.parent_id))
    const titleById = new Map(rows.map(row => [row.id, row.title]))

    const toModule = (row: typeof rows[number]): LearnerModule => {
      const progress = progressByModule.get(row.id)
      const provenance = provenanceByModule.get(row.id)
      const status = (progress?.status ?? 'not_started') as LearnerModule['status']
      return {
        id: row.id, title: row.title, module_code: row.module_code, description: row.description,
        category: row.category, module_order: row.module_order, estimated_minutes: row.estimated_minutes,
        status, completed_at: progress?.completed_at ?? null, started_at: progress?.started_at ?? null,
        parent_id: row.parent_id, module_group: row.module_group,
        trackTitle: row.parent_id ? titleById.get(row.parent_id) ?? null : null,
        provenance: status === 'completed' && provenance ? {
          method: provenance.completion_method,
          sessionTitle: provenance.session?.title ?? null,
          sessionDate: provenance.session?.starts_at ?? null,
          teachers: provenance.teachers ?? [],
        } : null,
        notesAccess: status === 'completed' ? 'completed' : teachable.has(row.id) ? 'teaching' : 'locked',
      }
    }

    const tracks: LearnerTrack[] = groupByTrack(rows).map(({ track, modules }) => ({
      id: track.id, title: track.title, description: track.description, category: track.category,
      module_code: track.module_code, modules: modules.map(toModule),
    }))
    const leafModules = tracks.flatMap(track => track.modules)
    const completed = leafModules.filter(module => module.status === 'completed')
      .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))

    return {
      success: true,
      data: {
        progress: leafModules.length ? Math.round((completed.length / leafModules.length) * 100) : 0,
        completedModules: completed.length,
        totalModules: leafModules.length,
        journey: trackProgress(rows, new Set(completed.map(module => module.id))),
        tracks,
        completed,
      },
    }
  } catch (err) {
    console.error('[getLearnerDashboardData]', err)
    return { success: false, error: 'Internal system error' }
  }
}

/** The signed-in learner's own session attendance times (RLS limits rows to the learner). */
export async function getMyAttendance(): Promise<ActionResult<{ sessionId: string; at: string }[]>> {
  try {
    const { supabase, user } = await requireActiveUser()
    const { data, error } = await supabase.from('session_attendances')
      .select('session_id, scanned_at, manual_recorded_at, created_at')
      .eq('learner_id', user.id)
    if (error) {
      console.error('[getMyAttendance]', error)
      return { success: false, error: 'Unable to load your attendance' }
    }
    return {
      success: true,
      data: (data ?? []).map(row => ({ sessionId: row.session_id, at: row.scanned_at ?? row.manual_recorded_at ?? row.created_at })),
    }
  } catch (err) {
    console.error('[getMyAttendance]', err)
    return { success: false, error: 'Internal system error' }
  }
}
