import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { PdfViewerWrapper } from '@/components/modules/PdfViewerWrapper'
import { markModuleInProgress } from '@/lib/actions/progress.actions'
import { RequestWhatsAppNotesButton } from '@/components/modules/RequestWhatsAppNotesButton'
import { AiReflectionAssistant } from '@/components/modules/AiReflectionAssistant'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'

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
    .select('status')
    .eq('learner_id', user.id)
    .eq('module_id', id)
    .maybeSingle()
    
  const currentStatus = progressData?.status || 'in_progress'

  // Check if they have requested notes for this module via WhatsApp
  const { data: whatsappLogs } = await supabase
    .from('whatsapp_logs')
    .select('id')
    .eq('recipient_id', user.id)
    .eq('template_name', 'shepherd_study_note')
    .contains('payload', { module_id: moduleData.id })
    .limit(1)
    
  const hasRequestedNotes = whatsappLogs && whatsappLogs.length > 0

  const currentVersion = moduleData.module_versions?.find((v: any) => v.is_current)

  // Get user's phone for default
  const { data: userData } = await supabase
    .from('users')
    .select('phone')
    .eq('id', user.id)
    .single()

  // Get assigned teacher for default
  const { data: assignment } = await supabase
    .from('teacher_assignments')
    .select('teacher_id, teacher:users!teacher_assignments_teacher_id_fkey(full_name)')
    .eq('learner_id', user.id)
    .eq('is_active', true)
    .maybeSingle()

  const teacherData = assignment?.teacher as any
  const assignedTeacherId = assignment?.teacher_id || ''

  const { getTeachersList } = await import('@/lib/actions/teacher.actions')
  const result = await getTeachersList()
  const teachers = result.success ? result.data : []

  return (
    <div className="max-w-4xl mx-auto py-12 px-6 sm:px-8">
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
              <RequestWhatsAppNotesButton 
                moduleId={moduleData.id} 
                moduleTitle={moduleData.title} 
                defaultPhone={userData?.phone || ''}
                defaultTeacherId={assignedTeacherId}
                teachers={teachers}
              />
            </div>
            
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

      <div className="bg-white/70 backdrop-blur-xl rounded-2xl sm:rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-2 sm:p-8 overflow-hidden">
        {currentVersion ? (
          <PdfViewerWrapper path={currentVersion.storage_path} moduleId={moduleData.id} teachers={teachers} defaultTeacherId={assignedTeacherId} />
        ) : (
            <div className="text-center py-20 flex flex-col items-center">
              <h3 className="text-xl font-bold text-slate-800">No content available</h3>
              <p className="mt-3 text-slate-500 max-w-md">
                The teacher hasn't uploaded a PDF for this module yet.
              </p>
            </div>
          )}
        </div>

        {/* AI Reflection Assistant Section */}
        <div className="mt-12">
          <AiReflectionAssistant 
            moduleTitle={moduleData.title} 
            moduleCategory={moduleData.category || 'General'} 
          />
        </div>
    </div>
  )
}
