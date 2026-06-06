import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ModuleForm } from '@/components/modules/ModuleForm'
import { SendModuleNotes } from '@/components/admin/SendModuleNotes'

export default async function ModuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: module } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .eq('id', id)
    .single()

  if (!module) return notFound()

  return (
    <div className="max-w-4xl mx-auto py-8 px-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-serif font-medium text-slate-900">{module.title}</h1>
        <div className="w-full md:w-auto">
          <SendModuleNotes moduleId={module.id} moduleTitle={module.title} />
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <ModuleForm module={module} />
        </div>

        <div className="bg-white p-6 border border-slate-200/60 shadow-sm h-fit">
          <h2 className="text-lg font-serif font-medium text-slate-900 mb-6 border-b border-slate-100 pb-3">PDF Versions</h2>
          {module.module_versions?.length === 0 ? (
            <p className="text-slate-500 text-sm italic">No PDFs uploaded yet.</p>
          ) : (
            <ul className="space-y-3">
              {module.module_versions?.sort((a: any, b: any) => b.version - a.version).map((v: any) => (
                <li key={v.id} className="p-4 bg-slate-50/50 flex justify-between items-center border border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-slate-900">{v.file_name}</span>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">Version {v.version}</span>
                  </div>
                  {v.is_current && <span className="bg-slate-900 text-white px-2 py-0.5 text-[9px] font-bold tracking-widest">CURRENT</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
