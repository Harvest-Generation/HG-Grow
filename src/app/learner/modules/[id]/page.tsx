import { requireActiveUser } from '@/lib/auth/authorization'
import { notFound, redirect } from 'next/navigation'
import { PdfViewerWrapper } from '@/components/modules/PdfViewerWrapper'
import { ModuleViewTracker } from '@/components/modules/ModuleViewTracker'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { formatInAppZone } from '@/lib/datetime'
import { Lock, CheckCircle2, GraduationCap } from 'lucide-react'
import { InAppQrScanner } from '@/components/learners/InAppQrScanner'

type CompletionProvenance = {
  status: string
  completed_at: string | null
  completion_method: string | null
  session: { id: string; title: string; starts_at: string } | null
  teachers: string[]
} | null

export default async function LearnerModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, user } = await requireActiveUser()

  const { data: moduleData } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .eq('id', id)
    .single()

  if (!moduleData) notFound()

  const { data: progressData } = await supabase
    .from('learner_progress')
    .select('status, notes')
    .eq('learner_id', user.id)
    .eq('module_id', id)
    .maybeSingle()
    
  const currentStatus = progressData?.status || 'not_started'

  // Get user's phone for default
  const { data: userData } = await supabase
    .from('users')
    .select('phone')
    .eq('id', user.id)
    .single()
    
  const currentVersions = moduleData.module_versions?.filter((v: any) => v.is_current) || []
  const enVersion = currentVersions.find((v: any) => v.language === 'en')
  const zhVersion = currentVersions.find((v: any) => v.language === 'zh')

  // Server-side gate (same rule as storage RLS and the signed-URL route):
  // study notes unlock only after the learner completes the module.
  const [{ data: notesUnlocked }, { data: completion }] = await Promise.all([
    supabase.rpc('can_access_module_notes', { target_module_id: moduleData.id }),
    supabase.rpc('get_my_module_completion', { target_module_id: moduleData.id }),
  ])
  const provenance = completion as unknown as CompletionProvenance
  // Admins may open notes for Modules they can teach without attending; show that
  // instead of a learner progress state that doesn't apply to them.
  const teachingAccess = Boolean(notesUnlocked) && currentStatus !== 'completed' && user.role !== 'user'

  return (
    <div className="max-w-4xl mx-auto py-12 px-6 sm:px-8">
      <ModuleViewTracker moduleId={moduleData.id} />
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
            <span className="inline-flex items-center rounded-full bg-indigo-50/80 px-4 py-1.5 text-xs font-bold text-indigo-700 border border-indigo-100 shadow-sm whitespace-nowrap">
              {moduleData.category}
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-4 py-1.5 text-xs font-bold text-slate-600 border border-slate-200 shadow-sm whitespace-nowrap">
              {moduleData.estimated_minutes || 0} mins
            </span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">

            <div className="w-full sm:w-auto flex justify-center">
              {teachingAccess ? (
                <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700">
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  Teaching access · notes open
                </span>
              ) : (
                <MarkCompleteButton
                  learnerId={user.id}
                  moduleId={moduleData.id}
                  currentStatus={currentStatus}
                  readOnly
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {provenance?.status === 'completed' && provenance.session && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600" />
          <p>
            Completed through <strong>{provenance.session.title}</strong> on {formatInAppZone(provenance.session.starts_at, 'd MMM yyyy')}
            {provenance.teachers.length > 0 && <> · Taught by {provenance.teachers.join(', ')}</>}
          </p>
        </div>
      )}

      <div className="bg-white rounded-2xl sm:rounded-xl shadow-sm border p-2 sm:p-8 overflow-hidden">
        <h2 className="sr-only">Study Notes</h2>
        {!notesUnlocked ? (
          <div className="text-center py-20 flex flex-col items-center">
            <div className="p-4 rounded-full bg-slate-100 mb-4">
              <Lock className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-xl font-bold text-slate-800">Study Notes</h3>
            <p className="mt-3 text-slate-500 max-w-md">Locked — available after attendance. Scan the session QR code in class to unlock.</p>
            <InAppQrScanner label="Scan QR to unlock" className="mt-6"
              description={`Scan the QR code shown in your ${moduleData.title} class to check in and unlock its study notes.`} />
          </div>
        ) : (enVersion || zhVersion) ? (
          <PdfViewerWrapper enPath={enVersion?.storage_path} zhPath={zhVersion?.storage_path} moduleId={moduleData.id} moduleTitle={moduleData.title} />
        ) : (
            <div className="text-center py-20 flex flex-col items-center">
              <h3 className="text-xl font-bold text-slate-800">No content available</h3>
              <p className="mt-3 text-slate-500 max-w-md">
                Study notes have not been uploaded for this Module yet.
              </p>
            </div>
          )}
        </div>

    </div>
  )
}
