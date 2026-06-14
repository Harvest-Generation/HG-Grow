import React from 'react'
import { Search, Filter, Sparkles, ChevronDown, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getModules } from '@/lib/actions/modules'
import { ModuleSortableList } from '@/components/admin/ModuleSortableList'
import { CreateModuleDialog } from '@/components/admin/CreateModuleDialog'

export default async function ModulesPage() {
  const modules = await getModules()

  return (
    <div className="space-y-12 md:space-y-20 max-w-6xl mx-auto pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/40 pb-10">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
            Curriculum Design
          </h2>
          <p className="text-slate-500 text-lg">
            Constructing the study pathway and architectural focus of our spiritual community.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <CreateModuleDialog />
        </div>
      </div>

      <div className="space-y-8">
        <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-4 px-6 rounded-[2rem] border border-white/50">
          <div className="relative flex-1 group w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <Input 
              placeholder="Search curriculum..." 
              className="pl-12 bg-white/50 border-none h-14 rounded-full text-base font-medium focus-visible:ring-0 placeholder:text-slate-400 shadow-inner" 
            />
          </div>
          <Button className="h-14 rounded-full px-8 text-sm font-bold bg-white text-slate-600 hover:text-blue-600 hover:bg-slate-50 transition-all w-full md:w-auto border border-white shadow-sm">
            <Filter className="w-4 h-4 mr-2" strokeWidth={2.5} />
            Refine View
          </Button>
        </div>
        
        <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2.5rem] p-4 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
           <ModuleSortableList initialModules={modules as any[]} />
           
           {modules.length > 0 && (
             <div className="mt-8 flex items-center justify-center gap-4 py-4 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">End of Curriculum</span>
             </div>
           )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
         <div className="bg-white/50 backdrop-blur-md p-8 rounded-[2rem] border border-white/80 space-y-4 transition-transform">
            <div className="w-12 h-12 bg-blue-100 flex items-center justify-center text-blue-600 rounded-full">
               <span className="text-sm font-extrabold tabular-nums">1</span>
            </div>
            <h4 className="font-bold text-slate-800 text-xl tracking-tight">Logical Flow</h4>
            <p className="text-sm text-slate-500 font-medium leading-relaxed">Arrange modules to create a progressive narrative. Drag to redefine the sequence.</p>
         </div>
         <div className="bg-white/50 backdrop-blur-md p-8 rounded-[2rem] border border-white/80 space-y-4 transition-transform">
            <div className="w-12 h-12 bg-emerald-100 flex items-center justify-center text-emerald-600 rounded-full">
               <span className="text-sm font-extrabold tabular-nums">2</span>
            </div>
            <h4 className="font-bold text-slate-800 text-xl tracking-tight">Integrity</h4>
            <p className="text-sm text-slate-500 font-medium leading-relaxed">Ensure every study area has a high-fidelity PDF manuscript attached before publishing.</p>
         </div>
         <div className="bg-white/50 backdrop-blur-md p-8 rounded-[2rem] border border-white/80 space-y-4 transition-transform">
            <div className="w-12 h-12 bg-amber-100 flex items-center justify-center text-amber-600 rounded-full">
               <span className="text-sm font-extrabold tabular-nums">3</span>
            </div>
            <h4 className="font-bold text-slate-800 text-xl tracking-tight">Outreach</h4>
            <p className="text-sm text-slate-500 font-medium leading-relaxed">Distribute updates via WhatsApp only once the material has been verified.</p>
         </div>
      </div>
    </div>
  )
}
