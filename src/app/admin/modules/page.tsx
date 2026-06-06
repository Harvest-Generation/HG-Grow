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
    <div className="space-y-24 max-w-6xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-xl">
          <h2 className="text-6xl font-serif leading-[0.9] tracking-tighter">
            Curriculum <br />
            <span className="italic opacity-60 pl-12">Design</span>
          </h2>
          <p className="text-muted-foreground text-sm font-serif italic pl-1">
            Constructing the study pathway and architectural focus of our spiritual community.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <CreateModuleDialog />
        </div>
      </div>

      <div className="space-y-12">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="relative flex-1 group w-full">
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Search curriculum..." 
              className="pl-8 bg-transparent border-none h-12 rounded-none text-lg font-serif focus-visible:ring-0 placeholder:text-slate-200 border-b border-slate-50 focus:border-primary transition-all shadow-none" 
            />
          </div>
          <Button variant="ghost" className="h-12 rounded-none px-6 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-primary hover:bg-slate-50 transition-all w-full md:w-auto border border-slate-50">
            <Filter className="w-3 h-3 mr-3" strokeWidth={2.5} />
            Refine View
          </Button>
        </div>
        
        <div className="relative group">
          <div className="absolute -left-12 top-0 bottom-0 w-px bg-slate-100 hidden xl:block" />
          <div className="shadow-minimal border border-slate-100 bg-white">
             <ModuleSortableList initialModules={modules as any[]} />
          </div>
          
          {modules.length > 0 && (
            <div className="mt-12 flex items-center justify-center gap-4 py-8 border-t border-slate-50">
               <div className="h-px w-8 bg-slate-100" />
               <span className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.4em] leading-none italic">Curriculum Boundary</span>
               <div className="h-px w-8 bg-slate-100" />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-16 border-t border-slate-100 pt-16">
         <div className="space-y-4">
            <div className="w-10 h-10 bg-slate-50 flex items-center justify-center border border-slate-100">
               <span className="text-[10px] font-bold tabular-nums">01</span>
            </div>
            <h4 className="font-serif text-xl tracking-tight">Logical Flow</h4>
            <p className="text-xs text-muted-foreground font-serif italic leading-relaxed">Arrange modules to create a progressive narrative. Drag to redefine the sequence.</p>
         </div>
         <div className="space-y-4">
            <div className="w-10 h-10 bg-slate-50 flex items-center justify-center border border-slate-100">
               <span className="text-[10px] font-bold tabular-nums">02</span>
            </div>
            <h4 className="font-serif text-xl tracking-tight">Integrity</h4>
            <p className="text-xs text-muted-foreground font-serif italic leading-relaxed">Ensure every study area has a high-fidelity PDF manuscript attached before publishing.</p>
         </div>
         <div className="space-y-4">
            <div className="w-10 h-10 bg-slate-50 flex items-center justify-center border border-slate-100">
               <span className="text-[10px] font-bold tabular-nums">03</span>
            </div>
            <h4 className="font-serif text-xl tracking-tight">Outreach</h4>
            <p className="text-xs text-muted-foreground font-serif italic leading-relaxed">Distribute updates via WhatsApp only once the material has been verified.</p>
         </div>
      </div>
    </div>
  )
}
