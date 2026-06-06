import React from 'react'
import { Search, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getModules } from '@/lib/actions/modules'
import { ModuleSortableList } from '@/components/admin/ModuleSortableList'
import { CreateModuleDialog } from '@/components/admin/CreateModuleDialog'

export default async function ModulesPage() {
  const modules = await getModules()

  return (
    <div className="space-y-6 md:space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/60 pb-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Module Management</h2>
          <p className="text-slate-500 text-sm">Create, edit and organize Bible study modules.</p>
        </div>
        <div className="w-full md:w-auto">
          <CreateModuleDialog />
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white border border-slate-200/60 p-4 shadow-sm">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Search modules..." className="pl-9 bg-white border-slate-200/60 h-9 rounded-none text-sm focus:ring-1 focus:ring-slate-900 focus:border-slate-900 w-full" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="bg-white border-slate-200/60 rounded-none h-9 text-slate-600 hover:text-slate-900 font-medium flex-1 md:flex-none">
                <Filter className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
                Category
              </Button>
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto -mx-4 md:mx-0">
          <div className="inline-block min-w-full align-middle md:px-0">
            <ModuleSortableList initialModules={modules as any[]} />
          </div>
        </div>
      </div>
    </div>
  )
}
