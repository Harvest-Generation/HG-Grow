import { AdminPermissionsEditor } from '@/components/admin/AdminPermissionsEditor'
import { ROLE_LABELS } from '@/lib/auth/roles'
import type { UserRole } from '@/lib/types/app.types'
import { requireSuperAdmin } from '@/lib/auth/authorization'
import { createServerClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { ArrowLeft, User, BookOpen, Sparkles, Mail, Users } from 'lucide-react'
import { AdminOverrideTable } from '@/components/admin/AdminOverrideTable'
import Link from 'next/link'

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperAdmin()

  const { id } = await params
  const supabase = await createServerClient()
  
  // Get Learner
  const { data: learner } = await supabase
    .from('users')
    .select('*, learner_profiles(id,user_id,baptism_date,cohort_label,whatsapp_opt_in,assigned_teacher_name,created_at,updated_at)')
    .eq('id', id)
    .single()

  if (!learner) return notFound()

  // Get joined events to derive cohort
  const { data: attendances } = await supabase
    .from('event_attendances')
    .select('events(name)')
    .eq('learner_id', id)
    
  const joinedEvents = Array.from(new Set(
    (attendances || [])
      .map((a: any) => a.events?.name)
      .filter(Boolean)
  ))
  const cohortText = joinedEvents.length > 0 ? joinedEvents.join(', ') : 'No Cohort'

  // Get all active events for the cohort dropdown
  const { data: allEvents } = await supabase
    .from('events')
    .select('name')
    .is('deleted_at', null)
  
  const uniqueCohorts = Array.from(new Set(
    (allEvents || []).map(e => e.name).filter(Boolean)
  ))

  // Get ALL published modules
  const { data: modules } = await supabase
    .from('modules')
    .select('id, title, module_order, parent_id')
    .eq('is_published', true)
    .is('deleted_at', null)
    .order('module_order', { ascending: true })

  const { createAdminClient } = await import('@/lib/supabase/admin')
  const adminClient = createAdminClient()

  const { data: allTeachers } = await adminClient
    .from('users')
    .select('id, full_name')
    .eq('is_active', true)
    .is('deleted_at', null)
    .in('role', ['admin', 'super_admin'])
    .order('full_name')

  const availableTeachers = allTeachers || []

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
      teacher_id: p?.teacher_id || ''
    }
  }).filter(m => m.parent_id) // Only show lessons, not parent curriculum categories

  const [{ data: permissions }, { data: teaching }, { data: teachingModules }] = await Promise.all([
    supabase.from('admin_permissions').select('permission').eq('user_id', id),
    supabase.from('module_teaching_permissions').select('module_id').eq('user_id', id),
    supabase.from('modules').select('id, title').is('deleted_at', null).order('title'),
  ])

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24 animate-in fade-in px-4 sm:px-6 md:px-8 duration-700">
      <Link href="/admin/users" className="inline-flex items-center text-sm font-bold text-slate-500 hover:text-slate-800 transition-colors uppercase tracking-widest">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Users
      </Link>
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-10">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 rounded-[1.5rem] bg-indigo-100 flex items-center justify-center text-indigo-600 text-3xl font-bold shadow-sm border-4 border-white rotate-3 hover:rotate-0 transition-transform duration-300">
            {learner.full_name?.[0] || '?'}
          </div>
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
              {learner.full_name}
            </h2>
            <div className="flex items-center gap-4 text-sm font-medium text-slate-500">
              <span className="flex items-center gap-1"><Mail className="w-4 h-4" /> {learner.email}</span>
              <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {ROLE_LABELS[learner.role as UserRole]}</span>
              <span className="flex items-center gap-1"><Sparkles className="w-4 h-4" /> {cohortText}</span>
            </div>
          </div>
        </div>
      </div>

      {learner.role === 'admin' && <AdminPermissionsEditor userId={id}
        permissions={(permissions || []).map(row => row.permission)}
        moduleIds={(teaching || []).map(row => row.module_id)} modules={teachingModules || []} />}
      {learner.role === 'super_admin' && <p>Super Admins have all permissions and may teach every module.</p>}
      <div className="space-y-6">
        <div className="flex flex-col gap-2 mb-6">
           <div className="flex items-center gap-2">
             <BookOpen className="w-5 h-5 text-indigo-500" />
             <h2 className="text-2xl font-bold tracking-tight text-slate-800">Admin Override: Module Progress</h2>
           </div>
           <p className="text-slate-500 text-sm max-w-3xl">
             As an admin, you can manually override and mark any published module as complete for this user, even if they haven't started it yet in the system.
           </p>
        </div>
        <AdminOverrideTable learnerId={learner.id} allModules={allModules} availableCohorts={uniqueCohorts} availableTeachers={availableTeachers} />
      </div>
    </div>
  )
}
