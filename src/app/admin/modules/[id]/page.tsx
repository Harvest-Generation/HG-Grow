import { requirePermission } from '@/lib/auth/authorization'
import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ModuleForm } from '@/components/modules/ModuleForm'
import { PdfViewerWrapper } from '@/components/modules/PdfViewerWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getLessons, getModules } from '@/lib/actions/modules'
import { ModuleSortableList } from '@/components/admin/ModuleSortableList'
import { CreateModuleDialog } from '@/components/admin/CreateModuleDialog'
import { ModuleEnrollmentsTable } from '@/components/admin/ModuleEnrollmentsTable'

export default async function ModuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('manage_curriculum')

  const { id } = await params
  const supabase = await createClient()
  const { data: module } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .eq('id', id)
    .single()

  if (!module) return notFound()

  const currentVersions = module.module_versions?.filter((v: any) => v.is_current) || []
  const enVersion = currentVersions.find((v: any) => v.language === 'en')
  const zhVersion = currentVersions.find((v: any) => v.language === 'zh')
  const isCurriculum = module.parent_id === null

  const lessons = isCurriculum ? await getLessons(module.id) : []
  const curriculums = await getModules()

  let learnersWithProgress: any[] = []
  if (!isCurriculum) {
    const { data: learners } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('is_active', true)
      .is('deleted_at', null)

    const { data: progress } = await supabase
      .from('learner_progress')
      .select('learner_id, status')
      .eq('module_id', module.id)

    const progressMap = new Map((progress || []).map(p => [p.learner_id, p.status]))

    learnersWithProgress = (learners || []).map(l => ({
      ...l,
      status: progressMap.get(l.id) || 'not_started'
    }))
  }

  return (
    <div className="max-w-6xl mx-auto space-y-24 pb-24">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-2xl">
           <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground">Module Details</span>
              <div className="w-1 h-1 rounded-full bg-slate-300" />
              <span className="text-sm font-medium text-emerald-700">{module.is_published ? 'Live' : 'Draft'}</span>
           </div>
           <h1 className="text-4xl font-bold tracking-tight text-slate-900">{module.title}</h1>
           <p className="text-muted-foreground text-sm">Manage module details and study material.</p>
        </div>
        <div className="w-full md:w-auto">
        </div>
      </div>

      <Tabs defaultValue={isCurriculum ? "lessons" : "preview"} className="w-full">
        <div className="flex mb-8">
          <TabsList className={cn("grid w-full max-w-2xl", isCurriculum ? "grid-cols-4" : "grid-cols-4")}>
            {isCurriculum && (
              <TabsTrigger value="lessons">
                Modules
              </TabsTrigger>
            )}
            {!isCurriculum && (
              <TabsTrigger value="enrollments">
                Learners
              </TabsTrigger>
            )}
            <TabsTrigger value="preview">
              Preview
            </TabsTrigger>
            <TabsTrigger value="settings">
              Settings
            </TabsTrigger>
            <TabsTrigger value="versions">
              History
            </TabsTrigger>
          </TabsList>
        </div>

        {isCurriculum && (
          <TabsContent value="lessons" className="mt-0 outline-none">
            <div className="bg-white border rounded-xl shadow-sm p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b pb-6">
                <h3 className="text-xl font-semibold">Modules</h3>
                <CreateModuleDialog parentId={module.id} />
              </div>
              <ModuleSortableList initialModules={lessons as any[]} />
            </div>
          </TabsContent>
        )}

        {!isCurriculum && (
          <TabsContent value="enrollments" className="mt-0 outline-none">
            <div className="space-y-6">
               <div className="flex flex-col gap-2">
                 <h3 className="text-xl font-semibold">Learner Enrollments</h3>
                 <p className="text-slate-500 text-sm">Bulk mark this module as complete for multiple learners at once.</p>
               </div>
               <ModuleEnrollmentsTable moduleId={module.id} learners={learnersWithProgress} />
            </div>
          </TabsContent>
        )}

        <TabsContent value="preview" className="mt-0 outline-none">
          <div className="bg-white border rounded-xl shadow-sm p-6 md:p-10 relative overflow-hidden">
            {(enVersion || zhVersion) ? (
              <PdfViewerWrapper enPath={enVersion?.storage_path} zhPath={zhVersion?.storage_path} moduleId={module.id} moduleTitle={module.title} allowDownload={true} />
            ) : (
              <div className="py-20 text-center border-2 border-dashed rounded-lg bg-slate-50/50">
                <p className="text-muted-foreground text-sm">No PDF uploaded yet.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="settings" className="mt-0 outline-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
               <div className="bg-white border rounded-xl shadow-sm p-6 md:p-8">
                  <div className="mb-8 border-b pb-6">
                     <h3 className="text-xl font-semibold">Module Settings</h3>
                  </div>
                  <ModuleForm module={module} curriculums={curriculums} />
               </div>
            </div>
            <div className="lg:col-span-4 space-y-8">
               <div className="p-6 bg-slate-50 border rounded-xl shadow-sm">
                  <h4 className="text-sm font-semibold mb-6">Module Info</h4>
                  <div className="space-y-4">
                     <div className="flex justify-between border-b pb-3">
                        <span className="text-sm text-muted-foreground">ID</span>
                        <span className="text-sm font-medium">{module.id.slice(0, 8)}</span>
                     </div>
                     <div className="flex justify-between border-b pb-3">
                        <span className="text-sm text-muted-foreground">Created</span>
                        <span className="text-sm font-medium">{new Date(module.created_at).toLocaleDateString()}</span>
                     </div>
                     <div className="flex justify-between border-b pb-3">
                        <span className="text-sm text-muted-foreground">Status</span>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 border">{module.is_published ? 'Public' : 'Hidden'}</span>
                     </div>
                  </div>
               </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="versions" className="mt-0 outline-none">
          <div className="bg-white border rounded-xl shadow-sm p-6 md:p-8">
            <div className="mb-8 border-b pb-6">
               <h3 className="text-xl font-semibold">Version History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b">
                  <tr>
                    <th className="py-3 font-medium text-muted-foreground">Version</th>
                    <th className="py-3 font-medium text-muted-foreground">File Name</th>
                    <th className="py-3 font-medium text-muted-foreground">Uploaded At</th>
                    <th className="py-3 text-right font-medium text-muted-foreground">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {module.module_versions?.sort((a: any, b: any) => b.version - a.version).map((v: any) => (
                    <tr key={v.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 text-muted-foreground">v{v.version.toString()}</td>
                      <td className="py-4 font-medium">{v.file_name}</td>
                      <td className="py-4 text-muted-foreground">
                         {new Date(v.created_at).toLocaleString()}
                      </td>
                      <td className="py-4 text-right">
                        {v.is_current ? (
                          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary">Current</span>
                        ) : (
                          <span className="text-xs font-medium px-2.5 py-1 rounded-full border text-muted-foreground">Archived</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!module.module_versions || module.module_versions.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-muted-foreground">No version history found.</td>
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
