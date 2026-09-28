import { AdminPermissionsEditor } from '@/components/admin/AdminPermissionsEditor'
import { loadAdminGrants, loadPermissionCurriculum } from '@/lib/admin/permissions-data'
import { ROLE_LABELS } from '@/lib/auth/roles'
import type { UserRole } from '@/lib/types/app.types'
import { requireSuperAdmin } from '@/lib/auth/authorization'
import { notFound } from 'next/navigation'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { ArrowLeft, User, BookOpen, Sparkles, Mail, Users } from 'lucide-react'
import { AdminOverrideTable } from '@/components/admin/AdminOverrideTable'
import Link from 'next/link'

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireSuperAdmin()

  const { id } = await params
  
  // Get Learner
  const { data: learner } = await supabase
    .from('users')
    .select('*, learner_profiles(id,user_id,baptism_date,cohort_label,whatsapp_opt_in,assigned_teacher_name,created_at,updated_at)')
    .eq('id', id)
    .single()

  if (!learner) return notFound()

  // A cohort is a permanent learner attribute; attended sessions are not cohorts.
  const profile = Array.isArray(learner.learner_profiles) ? learner.learner_profiles[0] : learner.learner_profiles
  const cohortText = profile?.cohort_label || 'No Cohort'

  const { data: cohortRows } = await supabase
    .from('learner_profiles')
    .select('cohort_label')
    .not('cohort_label', 'is', null)

  const uniqueCohorts = Array.from(new Set(
    (cohortRows || []).map(row => row.cohort_label).filter((label): label is string => Boolean(label))
  ))

  // Get ALL published modules
  const { data: modules } = await supabase
    .from('modules')
    .select('id, title, module_order, parent_id')
    .eq('is_published', true)
    .is('deleted_at', null)
    .order('module_order', { ascending: true })

  // Get progress
  const { data: progress } = await supabase
    .from('learner_progress')
    .select('*')
    .eq('learner_id', id)

  const progressMap = new Map((progress || []).map(p => [p.module_id, p]))

  const allModules = (modules || []).map(m => {
    const p = progressMap.get(m.id)
    return {
      id: m.id,
      title: m.title,
      parent_id: m.parent_id,
      status: p?.status || 'not_started',
      cohort_label: p?.cohort_label || '',
    }
  }).filter(m => m.parent_id) // Modules only; Tracks are never completed

  const [grants, curriculum] = learner.role === 'admin'
    ? await Promise.all([loadAdminGrants(supabase, id), loadPermissionCurriculum(supabase)])
    : [null, null]

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24">
      <Link href="/admin/users" className="inline-flex items-center text-sm font-bold text-slate-500 hover:text-slate-800 transition-colors uppercase tracking-widest">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Users
      </Link>
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-10">
        <div className="flex min-w-0 items-center gap-4 md:gap-6">
          <div className="w-16 h-16 md:w-20 md:h-20 shrink-0 rounded-[1.5rem] bg-indigo-100 flex items-center justify-center text-indigo-600 text-3xl font-bold shadow-sm border-4 border-white">
            {learner.full_name?.[0] || '?'}
          </div>
          <div className="min-w-0 space-y-1 max-w-2xl">
            <h2 className="break-words text-3xl md:text-5xl font-extrabold tracking-tight text-slate-800">
              {learner.full_name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-slate-500">
              <span className="flex min-w-0 items-center gap-1"><Mail className="w-4 h-4 shrink-0" /> <span className="break-all">{learner.email}</span></span>
              <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {ROLE_LABELS[learner.role as UserRole]}</span>
              <span className="flex items-center gap-1"><Sparkles className="w-4 h-4" /> {cohortText}</span>
            </div>
          </div>
        </div>
      </div>

      {grants && curriculum && (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            Shortcut to this Admin&apos;s grants. All Admins are managed in <Link href={`/admin/permissions?admin=${id}`} className="text-indigo-600 hover:underline">Permissions</Link>.
          </p>
          <AdminPermissionsEditor userId={id} adminName={learner.full_name || learner.email}
            permissions={grants.permissions} moduleIds={grants.moduleIds} curriculum={curriculum} />
        </div>
      )}
      {learner.role === 'super_admin' && <p>Super Admins have all permissions and may teach every Module.</p>}
      <div className="space-y-6">
        <div className="flex flex-col gap-2 mb-6">
           <div className="flex items-center gap-2">
             <BookOpen className="w-5 h-5 text-indigo-500" />
             <h2 className="text-2xl font-bold tracking-tight text-slate-800">Manual Completion Override</h2>
           </div>
           <p className="text-slate-500 text-sm max-w-3xl">
             Session QR attendance is the normal way Modules are completed. Use this override only for exceptions; it is recorded as a manual completion.
           </p>
        </div>
        <AdminOverrideTable learnerId={learner.id} allModules={allModules} availableCohorts={uniqueCohorts} />
      </div>
    </div>
  )
}
