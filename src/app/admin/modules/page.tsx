import { requirePermission } from '@/lib/auth/authorization'
import React from 'react'
import { Search, Filter, Sparkles, ChevronDown, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getAllActiveModules } from '@/lib/actions/modules'
import { CurriculumManager } from '@/components/admin/CurriculumManager'
import { CreateModuleDialog } from '@/components/admin/CreateModuleDialog'
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export default async function ModulesPage() {
  await requirePermission('manage_curriculum')

  const modules = await getAllActiveModules()

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 border-b pb-5">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight">
            Curriculum
          </h2>
          <p className="text-muted-foreground text-lg">
            Arrange Tracks, optional Modules and Lessons. Sessions and teaching permissions stay attached to Lessons.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <CreateModuleDialog />
        </div>
      </div>

      <div>
        <CurriculumManager initialModules={modules as any[]} />
      </div>

    </div>
  )
}
