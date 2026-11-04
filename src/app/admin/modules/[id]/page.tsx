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
import { ModuleRowActions } from '@/components/admin/ModuleRowActions'
import { Archive, EyeOff } from 'lucide-react'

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
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-slate-100 pb-6">
        <div className="space-y-2 max-w-2xl">
           <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground">{isCurriculum ? 'Track' : 'Lesson'} Details</span>
              <div className="w-1 h-1 rounded-full bg-slate-300" />
              <span className="text-sm font-medium text-emerald-700">{module.archived_at ? 'Archived' : module.hidden_at ? 'Hidden' : module.is_published ? 'Live' : 'Draft'}</span>
           </div>
           <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{module.title}</h1>
           <p className="text-muted-foreground text-sm">Manage {isCurriculum ? 'the Track and its Lessons' : 'lesson details and study material'}.</p>
        </div>
        <div className="w-full md:w-auto">
          <ModuleRowActions
            moduleId={module.id}
            moduleTitle={module.title}
            currentVersion={0}
            isTrack={isCurriculum}
            archivedAt={module.archived_at}
            hiddenAt={module.hidden_at}
          />
        </div>
      </div>

      {module.archived_at && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-3 text-amber-900">
          <div className="flex items-center gap-3">
            <Archive className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold">This lesson is archived</p>
              <p className="text-xs text-amber-700">Archived lessons are hidden from learners and the active curriculum sequence.</p>
            </div>
          </div>
        </div>
      )}

      {module.hidden_at && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-3 text-amber-900">
          <div className="flex items-center gap-3">
            <EyeOff className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold">This track is hidden</p>
              <p className="text-xs text-amber-700">This track and all its lessons are hidden from learners.</p>
            </div>
          </div>
        </div>
      )}

      <Tabs defaultValue={isCurriculum ? "lessons" : "preview"} className="w-full">
        <div className="flex mb-5">
          <TabsList className={cn("grid w-full max-w-2xl", isCurriculum ? "grid-cols-2" : "grid-cols-3")}>
            {isCurriculum && (
              <TabsTrigger value="lessons">
                Lessons
              </TabsTrigger>
            )}
            {!isCurriculum && (
              <TabsTrigger value="enrollments">
                Learners
              </TabsTrigger>
            )}
            {!isCurriculum && <TabsTrigger value="preview">Preview</TabsTrigger>}
            <TabsTrigger value="settings">
              Settings
            </TabsTrigger>
          </TabsList>
        </div>

        {isCurriculum && (
          <TabsContent value="lessons" className="mt-0 outline-none">
            <div className="bg-white border rounded-xl p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 border-b pb-4">
                <h3 className="text-xl font-semibold">Lessons</h3>
                <CreateModuleDialog parentId={module.id} />
              </div>
              <ModuleSortableList initialModules={lessons as any[]} trackId={module.id} />
            </div>
          </TabsContent>
        )}

        {!isCurriculum && (
          <TabsContent value="enrollments" className="mt-0 outline-none">
            <div className="space-y-6">
               <div className="flex flex-col gap-2">
                 <h3 className="text-xl font-semibold">Learner Enrollments</h3>
                 <p className="text-slate-500 text-sm">Bulk mark this lesson as complete for multiple learners at once.</p>
               </div>
               <ModuleEnrollmentsTable moduleId={module.id} learners={learnersWithProgress} />
            </div>
          </TabsContent>
        )}

        {!isCurriculum && <TabsContent value="preview" className="mt-0 outline-none">
          <div className="bg-white border rounded-xl p-6 md:p-8 relative overflow-hidden">
            {(enVersion || zhVersion) ? (
              <PdfViewerWrapper enPath={enVersion?.storage_path} zhPath={zhVersion?.storage_path} moduleId={module.id} moduleTitle={module.title} allowDownload={true} />
            ) : (
              <div className="py-20 text-center border-2 border-dashed rounded-lg bg-slate-50/50">
                <p className="text-muted-foreground text-sm">No PDF uploaded yet.</p>
              </div>
            )}
          </div>
        </TabsContent>}

        <TabsContent value="settings" className="mt-0 outline-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
               <div className="bg-white border rounded-xl p-6 md:p-8">
                  <div className="mb-8 border-b pb-6">
                     <h3 className="text-xl font-semibold">{isCurriculum ? 'Track' : 'Lesson'} Settings</h3>
                  </div>
                  <ModuleForm module={module} curriculums={curriculums} />
               </div>
            </div>
            <div className="lg:col-span-4 space-y-8">
               <div className="p-6 bg-slate-50 border rounded-xl">
                  <h4 className="text-sm font-semibold mb-6">{isCurriculum ? 'Track' : 'Lesson'} Info</h4>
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
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100">{module.archived_at ? 'Archived' : module.hidden_at ? 'Hidden' : module.is_published ? 'Public' : 'Draft'}</span>
                     </div>
                  </div>
               </div>
            </div>
          </div>
        </TabsContent>

      </Tabs>
    </div>
  )
}
