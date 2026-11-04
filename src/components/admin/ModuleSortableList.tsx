'use client'

import React, { useState, useTransition, useEffect } from 'react'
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
import { GripVertical, Search, Archive, ArchiveRestore } from 'lucide-react'
import { ModuleRowActions } from './ModuleRowActions'
import { reorderModules, setLessonArchived } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { groupLessons } from '@/lib/curriculum/hierarchy'
import { ModuleGroupDialog } from './ModuleGroupDialog'
import { Button } from '@/components/ui/button'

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
  archived_at?: string | null
}

interface ModuleSortableListProps {
  initialModules: Module[]
  trackId: string
}

export function ModuleSortableList({ initialModules, trackId }: ModuleSortableListProps) {
  const [modules, setModules] = useState<Module[]>(initialModules)
  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setModules(initialModules)
  }, [initialModules])

  const activeModules = modules.filter(m => !m.archived_at)
  const archivedModules = modules.filter(m => Boolean(m.archived_at))

  const currentList = activeTab === 'active' ? activeModules : archivedModules

  const filteredModules = currentList.filter(m => {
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
    if (!over || active.id === over.id) return

    const oldIndex = activeModules.findIndex((m) => m.id === active.id)
    const newIndex = activeModules.findIndex((m) => m.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    if ((activeModules[oldIndex].module_group?.trim() || '') !== (activeModules[newIndex].module_group?.trim() || '')) {
      toast.info('Use Manage Module to move lessons between Modules')
      return
    }

    const groupKey = activeModules[oldIndex].module_group?.trim() || ''
    const sameGroup = activeModules.filter(module => (module.module_group?.trim() || '') === groupKey)
    const reorderedGroup = arrayMove(
      sameGroup,
      sameGroup.findIndex(module => module.id === active.id),
      sameGroup.findIndex(module => module.id === over.id)
    )
    let groupIndex = 0
    const newActiveOrder = activeModules.map(module =>
      (module.module_group?.trim() || '') === groupKey ? reorderedGroup[groupIndex++] : module
    )

    const updatedModules = [...newActiveOrder, ...archivedModules]
    setModules(updatedModules)

    startTransition(async () => {
      const result = await reorderModules(newActiveOrder.map(m => m.id))
      if (!result.success) {
        toast.error(result.error)
        setModules(modules) // revert on error
      } else {
        toast.success('Sequence synchronized')
      }
    })
  }

  function handleUnarchive(id: string) {
    startTransition(async () => {
      const result = await setLessonArchived(id, false)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Lesson unarchived')
      setModules(prev => prev.map(item => item.id === id ? { ...item, archived_at: null } : item))
    })
  }

  function handleVisibilityChange(id: string, inactive: boolean) {
    setModules(prev => prev.map(item => item.id === id ? { ...item, archived_at: inactive ? new Date().toISOString() : null } : item))
  }

  return (
    <div className="space-y-6">
      {/* Tabs for Active vs Archived */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2",
              activeTab === 'active'
                ? "bg-slate-900 text-white shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
            )}
          >
            Active Lessons
            <span className={cn(
              "px-2 py-0.5 text-xs rounded-full font-semibold",
              activeTab === 'active' ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
            )}>
              {activeModules.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('archived')}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2",
              activeTab === 'archived'
                ? "bg-slate-900 text-white shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
            )}
          >
            <Archive className="w-4 h-4" />
            Archived
            {archivedModules.length > 0 && (
              <span className={cn(
                "px-2 py-0.5 text-xs rounded-full font-semibold",
                activeTab === 'archived' ? "bg-amber-400 text-slate-950" : "bg-amber-100 text-amber-800"
              )}>
                {archivedModules.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'active' && (
          <ModuleGroupDialog trackId={trackId} lessons={activeModules} />
        )}
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder={activeTab === 'active' ? "Search active lessons..." : "Search archived lessons..."}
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
      </div>

      <div className="bg-white border rounded-xl overflow-hidden">
        {/* Table Header */}
        <div className="bg-slate-50 border-b px-4 py-3 grid grid-cols-[40px_1fr_80px] md:grid-cols-[60px_1fr_140px_100px_120px] gap-3 items-center">
          <div className="text-xs font-semibold text-muted-foreground">{activeTab === 'active' ? 'Order' : '#'}</div>
          <div className="text-xs font-semibold text-muted-foreground">Lesson</div>
          <div className="hidden md:block text-xs font-semibold text-muted-foreground text-center">Category</div>
          <div className="hidden md:block text-xs font-semibold text-muted-foreground text-center">Minutes</div>
          <div className="text-xs font-semibold text-muted-foreground text-right">Actions</div>
        </div>

        {activeTab === 'active' ? (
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
                    <p className="text-muted-foreground text-sm">
                      {search || categoryFilter !== 'all' ? 'No matching active lessons.' : 'No active lessons in this track.'}
                    </p>
                  </div>
                ) : (
                  lessonGroups.map((group, groupIndex) => (
                    <section key={group.title ?? 'direct'} className="space-y-2">
                      {(group.title || lessonGroups.length > 1) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 px-1">
                          <div>
                            <span className="text-xs font-semibold text-primary">
                              {group.title ? `Module ${lessonGroups.slice(0, groupIndex + 1).filter(item => item.title).length}` : 'Direct lessons'}
                            </span>
                            {group.title && <h3 className="font-semibold text-slate-800">{group.title}</h3>}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-500">
                              {group.lessons.length} {group.lessons.length === 1 ? 'lesson' : 'lessons'}
                            </span>
                            {group.title && <ModuleGroupDialog trackId={trackId} lessons={activeModules} groupName={group.title} />}
                          </div>
                        </div>
                      )}
                      {group.lessons.map(module => (
                        <SortableItem
                          key={module.id}
                          module={module}
                          index={activeModules.findIndex(m => m.id === module.id) + 1}
                          onDelete={(id) => setModules(prev => prev.filter(m => m.id !== id))}
                          onVisibilityChange={(inactive) => handleVisibilityChange(module.id, inactive)}
                        />
                      ))}
                    </section>
                  ))
                )}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          /* Archived Tab Content */
          <div className="p-3">
            {filteredModules.length === 0 ? (
              <div className="p-16 text-center bg-slate-50/50 rounded-xl border border-dashed my-2">
                <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-3">
                  <Archive className="w-6 h-6" />
                </div>
                <h4 className="text-base font-semibold text-slate-800 mb-1">
                  {search || categoryFilter !== 'all' ? 'No matching archived lessons' : 'No archived lessons'}
                </h4>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  {search || categoryFilter !== 'all'
                    ? 'Try adjusting your search query or category filter.'
                    : 'Lessons archived from this track will appear here. They are hidden from learners and the active curriculum sequence, but can be unarchived at any time.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredModules.map((module, idx) => {
                  const latestVersion = module.module_versions && module.module_versions.length > 0
                    ? Math.max(...module.module_versions.map((v: any) => v.version || 0))
                    : 0

                  return (
                    <div
                      key={module.id}
                      className="grid grid-cols-[40px_1fr_auto] md:grid-cols-[60px_1fr_140px_100px_120px] gap-3 px-4 py-3 items-center bg-white border border-amber-100 rounded-lg hover:border-amber-200 transition-colors"
                    >
                      <div className="text-sm font-medium text-muted-foreground text-center">
                        {idx + 1}
                      </div>

                      <div className="min-w-0">
                        <div className="font-medium text-sm flex items-center flex-wrap gap-2">
                          {module.module_code && (
                            <span className="text-xs font-semibold bg-slate-100 px-2 py-0.5 text-slate-600 rounded">
                              {module.module_code}
                            </span>
                          )}
                          <span className="text-slate-900">{module.title}</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            <Archive className="w-3 h-3" /> Archived
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {module.module_group && (
                            <span className="text-[11px] font-medium text-primary bg-primary/5 px-2 py-0.5 rounded">
                              {module.module_group}
                            </span>
                          )}
                          <p className="text-xs text-muted-foreground truncate max-w-[200px] md:max-w-none">
                            {module.description || 'No description'}
                          </p>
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

                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 font-medium"
                          onClick={() => handleUnarchive(module.id)}
                          disabled={isPending}
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Unarchive</span>
                        </Button>

                        <ModuleRowActions
                          moduleId={module.id}
                          moduleTitle={module.title}
                          currentVersion={latestVersion}
                          archivedAt={module.archived_at}
                          onVisibilityChange={(inactive) => handleVisibilityChange(module.id, inactive)}
                          onDeleted={() => setModules(prev => prev.filter(m => m.id !== module.id))}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SortableItem({
  module,
  index,
  onDelete,
  onVisibilityChange,
}: {
  module: Module
  index: number
  onDelete: (id: string) => void
  onVisibilityChange: (inactive: boolean) => void
}) {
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
        "grid grid-cols-[40px_1fr_80px] md:grid-cols-[60px_1fr_140px_100px_120px] gap-3 px-4 py-3 items-center hover:bg-slate-50 transition-colors bg-white border rounded-lg group",
        isDragging && "shadow-md border-y border-slate-200 z-10"
      )}
    >
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-primary transition-colors focus:outline-none"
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
          archivedAt={module.archived_at}
          onVisibilityChange={onVisibilityChange}
          onDeleted={() => onDelete(module.id)}
        />
      </div>
    </div>
  )
}
