'use client'

import React, { useState, useTransition, useRef, useEffect } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, FileText, ChevronRight } from 'lucide-react'
import { ModuleRowActions } from './ModuleRowActions'
import { reorderModules } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface Module {
  id: string
  title: string
  module_code?: string | null
  description: string | null
  category: string | null
  module_order: number
  module_versions: any[]
  estimated_minutes: number | null
}

interface ModuleSortableListProps {
  initialModules: Module[]
}

export function ModuleSortableList({ initialModules }: ModuleSortableListProps) {
  const [modules, setModules] = useState(initialModules)
  const [isPending, startTransition] = useTransition()

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = modules.findIndex((m) => m.id === active.id)
      const newIndex = modules.findIndex((m) => m.id === over.id)
      
      const newOrder = arrayMove(modules, oldIndex, newIndex)
      setModules(newOrder)

      startTransition(async () => {
        const result = await reorderModules(newOrder.map(m => m.id))
        if (!result.success) {
          toast.error(result.error)
          setModules(modules) // revert on error
        } else {
          toast.success('Sequence synchronized')
        }
      })
    }
  }

  return (
    <div className="bg-white border border-slate-100 shadow-premium overflow-hidden">
      {/* Refined Gallery Header */}
      <div className="bg-slate-50/50 border-b border-slate-100 px-10 py-5 grid grid-cols-[40px_1fr_100px_80px] md:grid-cols-[60px_1fr_140px_140px_100px_80px] gap-4 items-center">
        <div className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Seq.</div>
        <div className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Study Area</div>
        <div className="hidden md:block text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] text-center">Category</div>
        <div className="hidden md:block text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] text-center">Manuscript</div>
        <div className="hidden md:block text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] text-center">Span</div>
        <div className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] text-right">Actions</div>
      </div>

      <DndContext
        id="module-sortable-list"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={modules.map(m => m.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="divide-y divide-slate-50">
            {modules.length === 0 ? (
              <div className="p-20 text-center bg-slate-50/20">
                <p className="text-slate-300 font-serif italic text-sm">No modules have been drafted.</p>
              </div>
            ) : (
              modules.map((module, idx) => (
                <SortableItem key={module.id} module={module} index={idx + 1} />
              ))
            )}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}

function SortableItem({ module, index }: { module: Module; index: number }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: module.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.4 : 1,
  }

  const latestVersion = module.module_versions?.[0]?.version || 0

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={cn(
        "grid grid-cols-[40px_1fr_100px_80px] md:grid-cols-[60px_1fr_140px_140px_100px_80px] gap-4 px-10 py-6 items-center hover:bg-slate-50/50 transition-all duration-500 bg-white group",
        isDragging && "shadow-premium border-y border-slate-100 ring-4 ring-slate-900/5"
      )}
    >
      <div className="flex items-center gap-4">
        <button 
          className="cursor-grab active:cursor-grabbing text-slate-200 hover:text-primary transition-colors focus:outline-none"
          {...attributes} 
          {...listeners}
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <span className="font-serif text-slate-300 text-[11px] tabular-nums font-bold italic">{index.toString().padStart(2, '0')}</span>
      </div>
      
      <div className="min-w-0">
        <p className="font-serif font-medium text-slate-900 text-[15px] tracking-tight group-hover:text-primary transition-colors flex items-center gap-2">
          {module.module_code && (
            <span className="text-[10px] font-sans font-bold bg-slate-100 px-2 py-0.5 text-slate-500 uppercase tracking-widest">
              {module.module_code}
            </span>
          )}
          {module.title}
        </p>
        <div className="flex items-center gap-3 mt-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
          <p className="text-[10px] text-muted-foreground truncate max-w-[150px] md:max-w-none font-serif italic">{module.description || 'No abstract defined'}</p>
          <span className="md:hidden text-[9px] font-bold text-slate-400 uppercase tracking-tighter bg-slate-50 border border-slate-100 px-1.5 py-0.5 whitespace-nowrap tabular-nums">
            v{latestVersion}
          </span>
        </div>
      </div>

      <div className="hidden md:block text-center">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-3 py-1 border border-slate-50 bg-white">
          {module.category || 'Standard'}
        </span>
      </div>

      <div className="hidden md:flex items-center justify-center gap-2">
        <div className={cn(
          "w-1.5 h-1.5 rounded-full",
          latestVersion > 0 ? "bg-emerald-400" : "bg-slate-200"
        )} />
        <span className="text-[11px] font-serif italic text-slate-500 tabular-nums">Manuscript v{latestVersion}</span>
      </div>

      <div className="hidden md:block text-center text-[10px] font-bold text-slate-300 uppercase tracking-[0.1em]">
        {module.estimated_minutes ? `${module.estimated_minutes}m` : '—'}
      </div>

      <div className="text-right">
        <ModuleRowActions 
          moduleId={module.id} 
          moduleTitle={module.title}
          currentVersion={latestVersion} 
        />
      </div>
    </div>
  )
}
