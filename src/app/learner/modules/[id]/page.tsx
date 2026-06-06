import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { PdfViewer } from '@/components/modules/PdfViewer'
import { markModuleInProgress } from '@/lib/actions/progress.actions'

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

  // Mark in progress when they view it
  await markModuleInProgress(moduleData.id)

  const currentVersion = moduleData.module_versions?.find((v: any) => v.is_current)

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">{moduleData.title}</h1>
        <p className="text-slate-600">{moduleData.description}</p>
        <div className="flex gap-2 mt-4">
          <span className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-700/10">
            {moduleData.category}
          </span>
          <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">
            {moduleData.estimated_minutes || 0} mins
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        {currentVersion ? (
          <PdfViewer path={currentVersion.storage_path} />
        ) : (
          <div className="text-center py-12">
            <h3 className="text-lg font-medium text-slate-900">No content available</h3>
            <p className="mt-2 text-sm text-slate-500">
              The teacher hasn't uploaded a PDF for this module yet.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
