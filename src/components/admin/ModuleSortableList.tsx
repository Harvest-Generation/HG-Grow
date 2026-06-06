'use client'

import React, { useState, useTransition } from 'react'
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
import { GripVertical, FileText } from 'lucide-react'
import { ModuleRowActions } from './ModuleRowActions'
import { reorderModules } from '@/lib/actions/modules'
import { toast } from 'sonner'

interface Module {
  id: string
  title: string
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
          toast.success('Modules reordered')
        }
      })
    }
  }

  return (
    <div className="bg-white border border-slate-200/60 shadow-sm overflow-hidden">
      <div className="bg-slate-50/50 border-b border-slate-200/60 px-4 py-3 grid grid-cols-[50px_1fr_120px_120px_100px_80px] gap-4">
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Pos.</div>
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Module Title</div>
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest text-center">Category</div>
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest text-center">Version</div>
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest text-center">Duration</div>
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-widest text-right">Actions</div>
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
          <div className="divide-y divide-slate-100">
            {modules.map((module, idx) => (
              <SortableItem key={module.id} module={module} index={idx + 1} />
            ))}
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
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`grid grid-cols-[50px_1fr_120px_120px_100px_80px] gap-4 px-4 py-3 items-center hover:bg-slate-50 transition-colors bg-white ${isDragging ? 'shadow-md ring-1 ring-slate-200' : ''}`}
    >
      <div className="flex items-center gap-2">
        <button 
          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600"
          {...attributes} 
          {...listeners}
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <span className="font-serif text-slate-400 text-xs">{index}</span>
      </div>
      
      <div className="min-w-0">
        <p className="font-serif font-medium text-slate-900 text-sm truncate">{module.title}</p>
        <p className="text-[11px] text-slate-500 truncate mt-0.5">{module.description}</p>
      </div>

      <div className="text-center">
        <span className="text-[9px] font-medium uppercase tracking-widest text-slate-500 border border-slate-200 px-2 py-0.5">
          {module.category || 'General'}
        </span>
      </div>

      <div className="flex items-center justify-center gap-1.5">
        <FileText className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />
        <span className="text-xs font-serif text-slate-700">v{module.module_versions?.[0]?.version || 0}</span>
      </div>

      <div className="text-center text-xs text-slate-500 font-serif">
        {module.estimated_minutes ? `${module.estimated_minutes}m` : '—'}
      </div>

      <div className="text-right">
        <ModuleRowActions 
          moduleId={module.id} 
          moduleTitle={module.title}
          currentVersion={module.module_versions?.[0]?.version || 0} 
        />
      </div>
    </div>
  )
}
