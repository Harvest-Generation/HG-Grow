'use client'

import React, { useState, useTransition, useEffect } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  closestCorners,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, ChevronDown, ChevronRight, FolderTree } from 'lucide-react'
import { ModuleRowActions } from './ModuleRowActions'
import { reorderModules } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { CreateModuleDialog } from './CreateModuleDialog'

interface Module {
  id: string
  title: string
  module_code?: string | null
  description: string | null
  category: string | null
  module_order: number
  module_versions: any[]
  estimated_minutes: number | null
  parent_id: string | null
}

interface CurriculumManagerProps {
  initialModules: Module[]
}

// ─── Root manager: owns all state and both DndContexts ───────────────────────
export function CurriculumManager({ initialModules }: CurriculumManagerProps) {
  const [modules, setModules] = useState(initialModules)
  const [, startTransition] = useTransition()
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null)

  useEffect(() => {
    setModules(initialModules)
  }, [initialModules])

  const tracks = [...modules.filter(m => !m.parent_id)].sort(
    (a, b) => a.module_order - b.module_order
  )

  // Require a 8px movement before drag starts — prevents accidental drags on clicks
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  function handleTrackDragStart(event: DragStartEvent) {
    setActiveTrackId(event.active.id as string)
  }

  function handleTrackDragEnd(event: DragEndEvent) {
    setActiveTrackId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = tracks.findIndex(m => m.id === active.id)
    const newIndex = tracks.findIndex(m => m.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = arrayMove(tracks, oldIndex, newIndex).map((m, idx) => ({
      ...m,
      module_order: idx + 1,
    }))

    const nonTracks = modules.filter(m => m.parent_id)
    setModules([...reordered, ...nonTracks])

    startTransition(async () => {
      const result = await reorderModules(reordered.map(m => m.id))
      if (!result.success) {
        toast.error(result.error)
        setModules(modules) // revert
      } else {
        toast.success('Track order saved')
      }
    })
  }

  function handleLessonReorder(
    parentId: string,
    reorderedLessons: Module[]
  ) {
    const otherModules = modules.filter(m => m.parent_id !== parentId)
    setModules([...otherModules, ...reorderedLessons])

    startTransition(async () => {
      const result = await reorderModules(reorderedLessons.map(m => m.id))
      if (!result.success) {
        toast.error(result.error)
        setModules(modules)
      } else {
        toast.success('Module order saved')
      }
    })
  }

  function handleDelete(id: string) {
    setModules(prev => prev.filter(m => m.id !== id && m.parent_id !== id))
  }

  const activeTrack = activeTrackId ? tracks.find(t => t.id === activeTrackId) : null

  if (tracks.length === 0) {
    return (
      <div className="bg-white border rounded-xl shadow-sm p-12 text-center">
        <FolderTree className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-slate-900 mb-2">No Tracks Found</h3>
        <p className="text-slate-500 mb-6 max-w-sm mx-auto">
          Create your first track to start building your curriculum structure.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* ── Track-level DndContext ── */}
      <DndContext
        id="tracks-dnd"
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleTrackDragStart}
        onDragEnd={handleTrackDragEnd}
      >
        <SortableContext items={tracks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {tracks.map((track, idx) => {
              const lessons = [...modules.filter(m => m.parent_id === track.id)].sort(
                (a, b) => a.module_order - b.module_order
              )
              return (
                <TrackItem
                  key={track.id}
                  track={track}
                  index={idx + 1}
                  lessons={lessons}
                  sensors={sensors}
                  onLessonReorder={handleLessonReorder}
                  onDelete={handleDelete}
                />
              )
            })}
          </div>
        </SortableContext>

        {/* Ghost card shown while dragging a track */}
        <DragOverlay dropAnimation={null}>
          {activeTrack ? (
            <div className="bg-slate-50 border-2 border-blue-400 rounded-xl shadow-2xl p-4 md:p-6 flex items-center gap-3 cursor-grabbing w-full">
              <GripVertical className="w-5 h-5 text-blue-400 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-lg text-slate-900">{activeTrack.title}</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  {modules.filter(m => m.parent_id === activeTrack.id).length} modules
                </p>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

// ─── Single track row (sortable) + inner lesson DndContext ────────────────────
function TrackItem({
  track,
  index,
  lessons,
  sensors,
  onLessonReorder,
  onDelete,
}: {
  track: Module
  index: number
  lessons: Module[]
  sensors: ReturnType<typeof useSensors>
  onLessonReorder: (parentId: string, reordered: Module[]) => void
  onDelete: (id: string) => void
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: track.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.4 : 1,
  }

  function handleLessonDragStart(event: DragStartEvent) {
    setActiveLessonId(event.active.id as string)
  }

  function handleLessonDragEnd(event: DragEndEvent) {
    setActiveLessonId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = lessons.findIndex(m => m.id === active.id)
    const newIndex = lessons.findIndex(m => m.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = arrayMove(lessons, oldIndex, newIndex).map((m, idx) => ({
      ...m,
      module_order: idx + 1,
    }))
    onLessonReorder(track.id, reordered)
  }

  const activeLesson = activeLessonId
    ? lessons.find(l => l.id === activeLessonId)
    : null

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'bg-white border rounded-xl shadow-sm overflow-hidden',
        isDragging && 'shadow-lg ring-2 ring-blue-400'
      )}
    >
      {/* Track header */}
      <div className="bg-slate-50 border-b p-4 md:p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
          {/* Drag handle — spread listeners here, NOT on the whole card */}
          <button
            className="-m-1.5 shrink-0 cursor-grab rounded-md p-1.5 text-slate-300 hover:text-slate-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 active:cursor-grabbing touch-none"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder track"
            tabIndex={0}
          >
            <GripVertical className="w-5 h-5" />
          </button>

          {/* Expand / collapse */}
          <button
            onClick={() => setIsExpanded(e => !e)}
            className="flex min-w-0 items-center gap-3 text-left focus:outline-none"
            aria-expanded={isExpanded}
          >
            <div
              className={cn(
                'p-1.5 rounded-md hover:bg-slate-200 transition-colors',
                isExpanded && 'bg-slate-200'
              )}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-slate-600" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-600" />
              )}
            </div>
            <div>
              <h3 className="font-semibold text-lg text-slate-900 break-words">
                Track {index}: {track.title}
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {lessons.length} {lessons.length === 1 ? 'module' : 'modules'}
              </p>
            </div>
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <CreateModuleDialog parentId={track.id} />
          <ModuleRowActions
            moduleId={track.id}
            moduleTitle={track.title}
            currentVersion={0}
            onDeleted={() => onDelete(track.id)}
            isTrack={true}
          />
        </div>
      </div>

      {/* Lesson list — separate DndContext so it doesn't conflict with track DnD */}
      {isExpanded && (
        <div className="bg-white p-4 md:p-6">
          <DndContext
            id={`lessons-dnd-${track.id}`}
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleLessonDragStart}
            onDragEnd={handleLessonDragEnd}
          >
            <SortableContext
              items={lessons.map(l => l.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {lessons.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed rounded-lg bg-slate-50/50">
                    <p className="text-sm text-muted-foreground">
                      No modules in this track yet.
                    </p>
                  </div>
                ) : (
                  lessons.map((lesson, idx) => (
                    <LessonItem
                      key={lesson.id}
                      lesson={lesson}
                      index={idx + 1}
                      onDelete={onDelete}
                    />
                  ))
                )}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeLesson ? (
                <div className="bg-white border-2 border-blue-400 rounded-lg shadow-xl p-4 opacity-90 flex items-center gap-3">
                  <GripVertical className="w-4 h-4 text-slate-500" />
                  <span className="font-medium text-sm text-slate-900">
                    {activeLesson.title}
                  </span>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}
    </div>
  )
}

// ─── Individual lesson row (sortable) ────────────────────────────────────────
function LessonItem({
  lesson,
  index,
  onDelete,
}: {
  lesson: Module
  index: number
  onDelete: (id: string) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.4 : 1,
  }

  const latestVersion = lesson.module_versions && lesson.module_versions.length > 0
    ? Math.max(...lesson.module_versions.map((v: any) => v.version || 0))
    : 0

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'grid grid-cols-[40px_1fr_100px_80px] md:grid-cols-[50px_1fr_120px_100px_80px] gap-4 p-4 items-center bg-white border rounded-lg hover:border-slate-300 transition-colors',
        isDragging && 'shadow-md ring-1 ring-blue-400'
      )}
    >
      <div className="flex items-center gap-3">
        <button
          className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 transition-colors focus:outline-none touch-none"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder module"
          tabIndex={0}
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <span className="text-sm font-medium text-slate-500">{index}</span>
      </div>

      <div className="min-w-0">
        <p className="font-medium text-sm text-slate-900 truncate">{lesson.title}</p>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {lesson.description || 'No description'}
        </p>
      </div>

      <div className="hidden md:flex items-center justify-center gap-2">
        <div
          className={cn(
            'w-2 h-2 rounded-full',
            latestVersion > 0 ? 'bg-emerald-500' : 'bg-slate-300'
          )}
        />
        <span className="text-xs text-muted-foreground">v{latestVersion}</span>
      </div>

      <div className="hidden md:block text-center text-sm text-muted-foreground">
        {lesson.estimated_minutes ? `${lesson.estimated_minutes}m` : '—'}
      </div>

      <div className="text-right">
        <ModuleRowActions
          moduleId={lesson.id}
          moduleTitle={lesson.title}
          currentVersion={latestVersion}
          onDeleted={() => onDelete(lesson.id)}
        />
      </div>
    </div>
  )
}
