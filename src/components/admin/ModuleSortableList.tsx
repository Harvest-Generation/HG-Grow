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
import { Search, Filter } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { groupLessons } from '@/lib/curriculum/hierarchy'
import { ModuleGroupDialog } from './ModuleGroupDialog'

interface Module {
  id: string
  title: string
  module_code?: string | null
  description: string | null
  category: string | null
  module_order: number
  module_versions: any[]
  estimated_minutes: number | null
  module_group?: string | null
}

interface ModuleSortableListProps {
  initialModules: Module[]
  trackId: string
}

export function ModuleSortableList({ initialModules, trackId }: ModuleSortableListProps) {
  const [modules, setModules] = useState(initialModules)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setModules(initialModules)
  }, [initialModules])

  const filteredModules = modules.filter(m => {
    const matchesSearch = m.title.toLowerCase().includes(search.toLowerCase()) ||
                          (m.module_code?.toLowerCase().includes(search.toLowerCase()))
    const matchesCategory = categoryFilter === 'all' || m.category === categoryFilter
    return matchesSearch && matchesCategory
  })

  // Get unique categories for the filter
  const categories = Array.from(new Set(modules.map(m => m.category).filter(Boolean)))
  const lessonGroups = groupLessons(filteredModules)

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
      if (oldIndex === -1 || newIndex === -1) return
      if ((modules[oldIndex].module_group?.trim() || '') !== (modules[newIndex].module_group?.trim() || '')) {
        toast.info('Use Manage Module to move lessons between Modules')
        return
      }

      const groupKey = modules[oldIndex].module_group?.trim() || ''
      const sameGroup = modules.filter(module => (module.module_group?.trim() || '') === groupKey)
      const reorderedGroup = arrayMove(
        sameGroup,
        sameGroup.findIndex(module => module.id === active.id),
        sameGroup.findIndex(module => module.id === over.id)
      )
      let groupIndex = 0
      const newOrder = modules.map(module =>
        (module.module_group?.trim() || '') === groupKey ? reorderedGroup[groupIndex++] : module
      )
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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Search curriculum..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 h-11 w-full lg:w-[450px] rounded-lg text-base border-border focus-visible:ring-primary/30 transition-colors"
          />
        </div>
        <div className="w-full md:w-[220px]">
          <Select value={categoryFilter} onValueChange={(val) => setCategoryFilter(val || 'all')}>
            <SelectTrigger className="h-11 px-4 rounded-lg text-base font-medium border-border bg-white hover:bg-slate-50 transition-colors focus:ring-primary/30 capitalize">
              <SelectValue placeholder="Filter category" />
            </SelectTrigger>
            <SelectContent className="rounded-md border-slate-200 shadow-lg">
              <SelectItem value="all" className="py-2.5 cursor-pointer hover:bg-slate-50">All Categories</SelectItem>
              {categories.map((c: any) => (
                <SelectItem key={c} value={c} className="py-2.5 cursor-pointer hover:bg-slate-50 capitalize">{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ModuleGroupDialog trackId={trackId} lessons={modules} />
      </div>

      <div className="bg-white border rounded-xl overflow-hidden">
      {/* Refined Gallery Header */}
      <div className="bg-slate-50 border-b px-4 py-3 grid grid-cols-[40px_1fr_80px] md:grid-cols-[60px_1fr_140px_100px_80px] gap-3 items-center">
        <div className="text-xs font-semibold text-muted-foreground">Order</div>
        <div className="text-xs font-semibold text-muted-foreground">Lesson</div>
        <div className="hidden md:block text-xs font-semibold text-muted-foreground text-center">Category</div>
        <div className="hidden md:block text-xs font-semibold text-muted-foreground text-center">Minutes</div>
        <div className="text-xs font-semibold text-muted-foreground text-right">Actions</div>
      </div>

      <DndContext
        id="module-sortable-list"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={filteredModules.map(m => m.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3 p-3">
            {filteredModules.length === 0 ? (
              <div className="p-20 text-center bg-slate-50/20">
                <p className="text-muted-foreground text-sm">No lessons found.</p>
              </div>
            ) : (
              lessonGroups.map((group, groupIndex) => (
                <section key={group.title ?? 'direct'} className="space-y-2">
                  {(group.title || lessonGroups.length > 1) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 px-1">
                      <div>
                        <span className="text-xs font-semibold text-primary">{group.title ? `Module ${lessonGroups.slice(0, groupIndex + 1).filter(item => item.title).length}` : 'Direct lessons'}</span>
                        {group.title && <h3 className="font-semibold text-slate-800">{group.title}</h3>}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500">{group.lessons.length} {group.lessons.length === 1 ? 'lesson' : 'lessons'}</span>
                        {group.title && <ModuleGroupDialog trackId={trackId} lessons={modules} groupName={group.title} />}
                      </div>
                    </div>
                  )}
                  {group.lessons.map(module => (
                    <SortableItem key={module.id} module={module} index={modules.findIndex(m => m.id === module.id) + 1} onDelete={(id) => setModules(prev => prev.filter(m => m.id !== id))} />
                  ))}
                </section>
              ))
            )}
          </div>
        </SortableContext>
      </DndContext>
    </div>
    </div>
  )
}

function SortableItem({ module, index, onDelete }: { module: Module; index: number; onDelete: (id: string) => void }) {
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

  const latestVersion = module.module_versions && module.module_versions.length > 0
    ? Math.max(...module.module_versions.map((v: any) => v.version || 0))
    : 0

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "grid grid-cols-[40px_1fr_80px] md:grid-cols-[60px_1fr_140px_100px_80px] gap-3 px-4 py-3 items-center hover:bg-slate-50 transition-colors bg-white border rounded-lg group",
        isDragging && "shadow-md border-y border-slate-200 z-10"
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
        <span className="text-sm font-medium text-muted-foreground">{index}</span>
      </div>

      <div className="min-w-0">
        <p className="font-medium text-sm flex items-center gap-2">
          {module.module_code && (
            <span className="text-xs font-semibold bg-slate-100 px-2 py-0.5 text-slate-600 rounded">
              {module.module_code}
            </span>
          )}
          {module.title}
        </p>
        <div className="flex items-center gap-3 mt-1 opacity-70 group-hover:opacity-100 transition-opacity">
          <p className="text-xs text-muted-foreground truncate max-w-[150px] md:max-w-none">{module.description || 'No description'}</p>
        </div>
      </div>

      <div className="hidden md:block text-center">
        <span className="text-xs font-medium text-slate-600 px-2 py-1 rounded bg-slate-100">
          {module.category || 'Standard'}
        </span>
      </div>

      <div className="hidden md:block text-center text-sm text-muted-foreground">
        {module.estimated_minutes ? `${module.estimated_minutes}m` : '—'}
      </div>

      <div className="text-right">
        <ModuleRowActions
          moduleId={module.id}
          moduleTitle={module.title}
          currentVersion={latestVersion}
          onDeleted={() => onDelete(module.id)}
        />
      </div>
    </div>
  )
}
