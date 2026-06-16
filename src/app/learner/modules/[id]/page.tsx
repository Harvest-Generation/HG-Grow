import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { PdfViewerWrapper } from '@/components/modules/PdfViewerWrapper'
import { markModuleInProgress } from '@/lib/actions/progress.actions'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { TeacherPromptDialog } from '@/components/modules/TeacherPromptDialog'

export default async function LearnerModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: moduleData } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .eq('id', id)
    .single()

  if (!moduleData) notFound()

  // Mark in progress when they view it (skip revalidate to prevent render crash)
  await markModuleInProgress(moduleData.id, true)

  const { data: progressData } = await supabase
    .from('learner_progress')
    .select('status, notes')
    .eq('learner_id', user.id)
    .eq('module_id', id)
    .maybeSingle()
    
  const currentStatus = progressData?.status || 'in_progress'

  // Get user's phone for default
  const { data: userData } = await supabase
    .from('users')
    .select('phone')
    .eq('id', user.id)
    .single()
    
  const currentVersions = moduleData.module_versions?.filter((v: any) => v.is_current) || []
  const enVersion = currentVersions.find((v: any) => !v.storage_path.includes('/zh/'))
  const zhVersion = currentVersions.find((v: any) => v.storage_path.includes('/zh/'))

  const { createAdminClient } = await import('@/lib/supabase/admin')
  const adminClient = createAdminClient()

  // Get assigned teacher specifically for this module
  const { data: moduleProgress } = await adminClient
    .from('learner_progress')
    .select('teacher_id, teacher:users!learner_progress_teacher_id_fkey(full_name)')
    .eq('learner_id', user.id)
    .eq('module_id', id)
    .maybeSingle()

  let assignedTeacherId = moduleProgress?.teacher_id

  // Fallback to legacy assignment if no module-specific teacher is found
  if (!assignedTeacherId) {
    const { data: assignment } = await adminClient
      .from('teacher_assignments')
      .select('teacher_id, teacher:users!teacher_assignments_teacher_id_fkey(full_name)')
      .eq('learner_id', user.id)
      .eq('is_active', true)
      .maybeSingle()
      
    assignedTeacherId = assignment?.teacher_id
  }

  const { getTeachersList } = await import('@/lib/actions/teacher.actions')
  const result = await getTeachersList()
  const teachers = result.success ? result.data : []

  return (
    <div className="max-w-4xl mx-auto py-12 px-6 sm:px-8">
      <TeacherPromptDialog teachers={teachers} defaultOpen={!assignedTeacherId} moduleId={moduleData.id} />
      <div className="mb-10 text-center flex flex-col items-center">
        <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight mb-4 flex items-center justify-center gap-3 flex-wrap">
          {moduleData.module_code && (
            <span className="text-2xl font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-lg font-sans tracking-widest uppercase">
              {moduleData.module_code}
            </span>
          )}
          {moduleData.title}
        </h1>
        <p className="text-lg text-slate-500 max-w-xl">{moduleData.description}</p>
        <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-4 mt-8 w-full max-w-xl">
          <div className="flex gap-3 justify-center sm:justify-start">
            <span className="inline-flex items-center rounded-full bg-indigo-50/80 px-4 py-1.5 text-xs font-bold text-indigo-700 border border-indigo-100 shadow-sm">
              {moduleData.category}
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-4 py-1.5 text-xs font-bold text-slate-600 border border-slate-200 shadow-sm">
              {moduleData.estimated_minutes || 0} mins
            </span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">

            <div className="w-full sm:w-auto flex justify-center">
              <MarkCompleteButton 
                learnerId={user.id} 
                moduleId={moduleData.id} 
                currentStatus={currentStatus} 
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl sm:rounded-xl shadow-sm border p-2 sm:p-8 overflow-hidden">
        {(enVersion || zhVersion) ? (
          <PdfViewerWrapper enPath={enVersion?.storage_path} zhPath={zhVersion?.storage_path} moduleId={moduleData.id} teachers={teachers} defaultTeacherId={assignedTeacherId || ''} />
        ) : (
            <div className="text-center py-20 flex flex-col items-center">
              <h3 className="text-xl font-bold text-slate-800">No content available</h3>
              <p className="mt-3 text-slate-500 max-w-md">
                The teacher hasn't uploaded a PDF for this module yet.
              </p>
            </div>
          )}
        </div>

    </div>
  )
}
