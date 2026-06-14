import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ModuleForm } from '@/components/modules/ModuleForm'
import { SendModuleNotes } from '@/components/admin/SendModuleNotes'
import { PdfViewer } from '@/components/modules/PdfViewer'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default async function ModuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: module } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .eq('id', id)
    .single()

  if (!module) return notFound()

  const currentVersion = module.module_versions?.find((v: any) => v.is_current)

  return (
    <div className="max-w-6xl mx-auto space-y-24 pb-24">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-2xl">
           <div className="flex items-center gap-3">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Module Archive</span>
              <div className="w-1 h-1 rounded-full bg-slate-100" />
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">{module.is_published ? 'Live' : 'Draft'}</span>
           </div>
           <h1 className="text-6xl font-serif leading-[0.9] tracking-tighter text-primary">{module.title}</h1>
           <p className="text-muted-foreground text-sm font-serif italic pl-1">Comprehensive management and manuscript verification.</p>
        </div>
        <div className="w-full md:w-auto">
          <SendModuleNotes moduleId={module.id} moduleTitle={module.title} />
        </div>
      </div>

      <Tabs defaultValue="preview" className="w-full">
        <div className="flex justify-center mb-20">
          <TabsList className="bg-slate-50 p-1 rounded-none border border-slate-100 h-14 w-full max-w-2xl grid grid-cols-3">
            <TabsTrigger value="preview" className="rounded-none h-full text-[10px] font-bold uppercase tracking-[0.2em] data-[state=active]:bg-white data-[state=active]:shadow-premium data-[state=active]:text-primary transition-all">
              Live Preview
            </TabsTrigger>
            <TabsTrigger value="settings" className="rounded-none h-full text-[10px] font-bold uppercase tracking-[0.2em] data-[state=active]:bg-white data-[state=active]:shadow-premium data-[state=active]:text-primary transition-all">
              Configuration
            </TabsTrigger>
            <TabsTrigger value="versions" className="rounded-none h-full text-[10px] font-bold uppercase tracking-[0.2em] data-[state=active]:bg-white data-[state=active]:shadow-premium data-[state=active]:text-primary transition-all">
              History
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="preview" className="mt-0 outline-none animate-in fade-in duration-700">
          <div className="bg-white border border-slate-100 shadow-premium p-10 md:p-20 relative overflow-hidden group">
            {currentVersion ? (
              <PdfViewer path={currentVersion.storage_path} moduleId={module.id} />
            ) : (
              <div className="py-40 text-center border border-dashed border-slate-100 bg-slate-50/10">
                <p className="text-slate-300 font-serif italic text-sm">No verified manuscript has been attached.</p>
              </div>
            )}
            <div className="absolute inset-0 opacity-[0.01] pointer-events-none bg-dot-pattern" />
          </div>
        </TabsContent>

        <TabsContent value="settings" className="mt-0 outline-none animate-in fade-in duration-700">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-20">
            <div className="lg:col-span-8">
               <div className="bg-white border border-slate-100 shadow-premium p-10 md:p-16">
                  <div className="mb-12 border-b border-slate-50 pb-8">
                     <h3 className="text-3xl font-serif tracking-tighter italic opacity-80">Structure Settings</h3>
                  </div>
                  <ModuleForm module={module} />
               </div>
            </div>
            <div className="lg:col-span-4 space-y-12">
               <div className="p-10 bg-slate-900 text-white shadow-premium relative overflow-hidden group">
                  <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/40 mb-8">Metadata Console</h4>
                  <div className="space-y-6 relative z-10">
                     <div className="flex justify-between border-b border-white/5 pb-4">
                        <span className="text-[10px] text-white/30 font-bold uppercase tracking-widest">Entry ID</span>
                        <span className="text-[10px] tabular-nums text-white/60 font-medium">{module.id.slice(0, 8)}</span>
                     </div>
                     <div className="flex justify-between border-b border-white/5 pb-4">
                        <span className="text-[10px] text-white/30 font-bold uppercase tracking-widest">Initialized</span>
                        <span className="text-[10px] text-white/60 font-medium italic">{new Date(module.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                     </div>
                     <div className="flex justify-between border-b border-white/5 pb-4">
                        <span className="text-[10px] text-white/30 font-bold uppercase tracking-widest">Visibility</span>
                        <span className="text-[9px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/10">{module.is_published ? 'Public' : 'Hidden'}</span>
                     </div>
                  </div>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-1000" />
               </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="versions" className="mt-0 outline-none animate-in fade-in duration-700">
          <div className="bg-white border border-slate-100 shadow-premium p-10 md:p-16">
            <div className="mb-12 border-b border-slate-50 pb-8">
               <h3 className="text-3xl font-serif tracking-tighter italic opacity-80">Chronicle History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-slate-100">
                  <tr>
                    <th className="py-5 text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Version</th>
                    <th className="py-5 text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Manuscript Title</th>
                    <th className="py-5 text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Synchronized At</th>
                    <th className="py-5 text-right text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {module.module_versions?.sort((a: any, b: any) => b.version - a.version).map((v: any) => (
                    <tr key={v.id} className="group hover:bg-slate-50/50 transition-all duration-300">
                      <td className="py-6 text-[11px] font-bold text-slate-400 tabular-nums italic">v{v.version.toString().padStart(2, '0')}</td>
                      <td className="py-6 text-base font-serif italic text-primary">{v.file_name}</td>
                      <td className="py-6 text-[10px] text-slate-400 font-bold uppercase tracking-widest tabular-nums">
                         {new Date(v.created_at).toLocaleString(undefined, { hour12: true, hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="py-6 text-right">
                        {v.is_current ? (
                          <span className="text-[9px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 bg-primary text-white shadow-minimal">Active</span>
                        ) : (
                          <span className="text-[9px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 border border-slate-100 text-slate-300 italic">Archived</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!module.module_versions || module.module_versions.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-32 text-center text-slate-200 font-serif italic">No historical manuscripts detected.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
