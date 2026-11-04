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
import { GripVertical, ChevronDown, ChevronRight, FolderTree, Archive, ArchiveRestore, EyeOff } from 'lucide-react'
import { ModuleRowActions } from './ModuleRowActions'
import { reorderModules, setLessonArchived } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { CreateModuleDialog } from './CreateModuleDialog'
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
  parent_id: string | null
  module_group?: string | null
  archived_at?: string | null
  hidden_at?: string | null
}

interface CurriculumManagerProps {
  initialModules: Module[]
}

// ─── Root manager: owns all state and both DndContexts ───────────────────────
export function CurriculumManager({ initialModules }: CurriculumManagerProps) {
  const [modules, setModules] = useState<Module[]>(initialModules)
  const [curriculumTab, setCurriculumTab] = useState<'tracks' | 'archived'>('tracks')
  const [, startTransition] = useTransition()
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null)

  useEffect(() => {
    setModules(initialModules)
  }, [initialModules])

  const tracks = [...modules.filter(m => !m.parent_id)].sort(
    (a, b) => a.module_order - b.module_order
  )

  const allArchivedLessons = modules.filter(m => m.parent_id && m.archived_at)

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

    const activeToSave = reorderedLessons.filter(l => !l.archived_at)
    startTransition(async () => {
      const result = await reorderModules(activeToSave.map(m => m.id))
      if (!result.success) {
        toast.error(result.error)
        setModules(modules)
      } else {
        toast.success('Lesson order saved')
      }
    })
  }

  function handleDelete(id: string) {
    setModules(prev => prev.filter(m => m.id !== id && m.parent_id !== id))
  }

  function handleVisibilityChange(id: string, inactive: boolean, isTrack: boolean) {
    setModules(prev => prev.map(module => module.id === id
      ? { ...module, [isTrack ? 'hidden_at' : 'archived_at']: inactive ? new Date().toISOString() : null }
      : module))
  }

  function handleUnarchiveLesson(id: string) {
    startTransition(async () => {
      const result = await setLessonArchived(id, false)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Lesson unarchived')
      handleVisibilityChange(id, false, false)
    })
  }

  const activeTrack = activeTrackId ? tracks.find(t => t.id === activeTrackId) : null

  if (tracks.length === 0) {
    return (
      <div className="bg-white border rounded-xl p-12 text-center">
        <FolderTree className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-slate-900 mb-2">No Tracks Found</h3>
        <p className="text-slate-500 mb-6 max-w-sm mx-auto">
          Create your first track to start building your curriculum structure.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top-level View Switcher */}
      <div className="flex items-center justify-between border-b pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurriculumTab('tracks')}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2",
              curriculumTab === 'tracks'
                ? "bg-slate-900 text-white shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
            )}
          >
            Curriculum Tracks
            <span className={cn(
              "px-2 py-0.5 text-xs rounded-full font-semibold",
              curriculumTab === 'tracks' ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
            )}>
              {tracks.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCurriculumTab('archived')}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2",
              curriculumTab === 'archived'
                ? "bg-slate-900 text-white shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
            )}
          >
            <Archive className="w-4 h-4" />
            Archived Lessons
            {allArchivedLessons.length > 0 && (
              <span className={cn(
                "px-2 py-0.5 text-xs rounded-full font-semibold",
                curriculumTab === 'archived' ? "bg-amber-400 text-slate-950" : "bg-amber-100 text-amber-800"
              )}>
                {allArchivedLessons.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {curriculumTab === 'tracks' ? (
        /* ── Track-level DndContext ── */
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
                    onVisibilityChange={handleVisibilityChange}
                    onUnarchiveLesson={handleUnarchiveLesson}
                  />
                )
              })}
            </div>
          </SortableContext>

          {/* Ghost card shown while dragging a track */}
          <DragOverlay dropAnimation={null}>
            {activeTrack ? (
              <div className="bg-slate-50 border-2 border-primary/50 rounded-xl shadow-overlay p-4 md:p-6 flex items-center gap-3 cursor-grabbing w-full">
                <GripVertical className="w-5 h-5 text-blue-400 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-lg text-slate-900">{activeTrack.title}</h3>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {modules.filter(m => m.parent_id === activeTrack.id && !m.archived_at).length} active lessons
                  </p>
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        /* ── Curriculum-wide Archived Lessons View ── */
        <div className="space-y-4">
          {allArchivedLessons.length === 0 ? (
            <div className="bg-white border rounded-xl p-16 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-3">
                <Archive className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-medium text-slate-900 mb-1">No Archived Lessons</h3>
              <p className="text-slate-500 max-w-sm mx-auto text-sm">
                When you archive lessons from any track, they will be safely preserved here. They are hidden from learners and the active curriculum, but can be unarchived at any time.
              </p>
            </div>
          ) : (
            <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 border-b px-4 py-3 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_160px_100px_auto] gap-3 items-center">
                <div className="text-xs font-semibold text-muted-foreground">Archived Lesson</div>
                <div className="hidden md:block text-xs font-semibold text-muted-foreground">Track</div>
                <div className="hidden md:block text-xs font-semibold text-muted-foreground text-center">Minutes</div>
                <div className="text-xs font-semibold text-muted-foreground text-right">Actions</div>
              </div>
              <div className="space-y-3 p-3">
                {allArchivedLessons.map((lesson) => {
                  const parentTrack = tracks.find(t => t.id === lesson.parent_id)
                  const latestVersion = lesson.module_versions && lesson.module_versions.length > 0
                    ? Math.max(...lesson.module_versions.map((v: any) => v.version || 0))
                    : 0

                  return (
                    <div
                      key={lesson.id}
                      className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_160px_100px_auto] gap-3 px-4 py-3 items-center bg-white border border-amber-100 rounded-lg hover:border-amber-200 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-sm flex items-center flex-wrap gap-2">
                          {lesson.module_code && (
                            <span className="text-xs font-semibold bg-slate-100 px-2 py-0.5 text-slate-600 rounded">
                              {lesson.module_code}
                            </span>
                          )}
                          <span className="text-slate-900">{lesson.title}</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            <Archive className="w-3 h-3" /> Archived
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {lesson.module_group && (
                            <span className="text-[11px] font-medium text-primary bg-primary/5 px-2 py-0.5 rounded">
                              {lesson.module_group}
                            </span>
                          )}
                          <p className="text-xs text-muted-foreground truncate max-w-[200px] md:max-w-none">
                            {lesson.description || 'No description'}
                          </p>
                        </div>
                      </div>

                      <div className="hidden md:block">
                        <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2.5 py-1 rounded truncate block max-w-[150px]">
                          {parentTrack?.title || 'Unknown Track'}
                        </span>
                      </div>

                      <div className="hidden md:block text-center text-sm text-muted-foreground">
                        {lesson.estimated_minutes ? `${lesson.estimated_minutes}m` : '—'}
                      </div>

                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 font-medium"
                          onClick={() => handleUnarchiveLesson(lesson.id)}
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Unarchive</span>
                        </Button>
                        <ModuleRowActions
                          moduleId={lesson.id}
                          moduleTitle={lesson.title}
                          currentVersion={latestVersion}
                          archivedAt={lesson.archived_at}
                          onVisibilityChange={(inactive) => handleVisibilityChange(lesson.id, inactive, false)}
                          onDeleted={() => handleDelete(lesson.id)}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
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
  onVisibilityChange,
  onUnarchiveLesson,
}: {
  track: Module
  index: number
  lessons: Module[]
  sensors: ReturnType<typeof useSensors>
  onLessonReorder: (parentId: string, reordered: Module[]) => void
  onDelete: (id: string) => void
  onVisibilityChange: (id: string, inactive: boolean, isTrack: boolean) => void
  onUnarchiveLesson: (id: string) => void
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [trackTab, setTrackTab] = useState<'active' | 'archived'>('active')
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)

  const activeLessons = lessons.filter(l => !l.archived_at)
  const archivedLessons = lessons.filter(l => Boolean(l.archived_at))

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

    const oldIndex = activeLessons.findIndex(m => m.id === active.id)
    const newIndex = activeLessons.findIndex(m => m.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    if ((activeLessons[oldIndex].module_group?.trim() || '') !== (activeLessons[newIndex].module_group?.trim() || '')) {
      toast.info('Use Manage Module to move lessons between Modules')
      return
    }

    const groupKey = activeLessons[oldIndex].module_group?.trim() || ''
    const sameGroup = activeLessons.filter(lesson => (lesson.module_group?.trim() || '') === groupKey)
    const reorderedGroup = arrayMove(
      sameGroup,
      sameGroup.findIndex(lesson => lesson.id === active.id),
      sameGroup.findIndex(lesson => lesson.id === over.id)
    )
    let groupIndex = 0
    const reorderedActive = activeLessons.map(lesson =>
      (lesson.module_group?.trim() || '') === groupKey ? reorderedGroup[groupIndex++] : lesson
    ).map((m, idx) => ({
      ...m,
      module_order: idx + 1,
    }))

    // Keep archived lessons attached to track order
    onLessonReorder(track.id, [...reorderedActive, ...archivedLessons])
  }

  const lessonGroups = groupLessons(activeLessons)
  const activeLesson = activeLessonId
    ? activeLessons.find(l => l.id === activeLessonId)
    : null

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'bg-white border rounded-xl overflow-hidden',
        isDragging && 'shadow-lg ring-2 ring-primary/50'
      )}
    >
      {/* Track header */}
      <div className="bg-slate-50 border-b p-4 flex flex-wrap items-center justify-between gap-3">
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
              <h3 className="font-semibold text-lg text-slate-900 break-words flex items-center flex-wrap gap-2">
                Track {index}: {track.title}
                {track.hidden_at && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-medium text-amber-800">
                    <EyeOff className="w-3 h-3" /> Hidden from Learners
                  </span>
                )}
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {activeLessons.length} {activeLessons.length === 1 ? 'lesson' : 'lessons'}
                {archivedLessons.length > 0 && (
                  <span className="text-amber-600 font-medium ml-2">
                    • {archivedLessons.length} archived
                  </span>
                )}
              </p>
            </div>
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ModuleGroupDialog trackId={track.id} lessons={activeLessons} />
          <CreateModuleDialog parentId={track.id} />
          <ModuleRowActions
            moduleId={track.id}
            moduleTitle={track.title}
            currentVersion={0}
            onDeleted={() => onDelete(track.id)}
            isTrack={true}
            hiddenAt={track.hidden_at}
            onVisibilityChange={(inactive) => onVisibilityChange(track.id, inactive, true)}
          />
        </div>
      </div>

      {/* Expanded Track View */}
      {isExpanded && (
        <div className="bg-white p-4 space-y-4">
          {/* Inner Tab Bar for Track: Active vs Archived */}
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setTrackTab('active')}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5",
                  trackTab === 'active'
                    ? "bg-white text-slate-900 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Active Lessons ({activeLessons.length})
              </button>
              <button
                type="button"
                onClick={() => setTrackTab('archived')}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5",
                  trackTab === 'archived'
                    ? "bg-white text-slate-900 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Archive className="w-3.5 h-3.5" />
                Archived
                {archivedLessons.length > 0 && (
                  <span className="bg-amber-100 text-amber-800 text-[10px] font-semibold px-1.5 py-0.2 rounded-full">
                    {archivedLessons.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {trackTab === 'active' ? (
            /* Active Lessons with DnD */
            <DndContext
              id={`lessons-dnd-${track.id}`}
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleLessonDragStart}
              onDragEnd={handleLessonDragEnd}
            >
              <SortableContext
                items={activeLessons.map(l => l.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {activeLessons.length === 0 ? (
                    <div className="text-center py-8 rounded-lg bg-slate-50">
                      <p className="text-sm text-muted-foreground">
                        No active lessons in this track yet.
                      </p>
                    </div>
                  ) : (
                    lessonGroups.map((group, groupIndex) => (
                      <section key={group.title ?? 'direct'} className="space-y-2">
                        {(group.title || lessonGroups.length > 1) && (
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2">
                            <div>
                              <span className="text-xs font-semibold text-primary">{group.title ? `Module ${lessonGroups.slice(0, groupIndex + 1).filter(item => item.title).length}` : 'Direct lessons'}</span>
                              {group.title && <h4 className="font-semibold text-slate-800">{group.title}</h4>}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-xs text-slate-500">{group.lessons.length} {group.lessons.length === 1 ? 'lesson' : 'lessons'}</span>
                              {group.title && <ModuleGroupDialog trackId={track.id} lessons={activeLessons} groupName={group.title} />}
                            </div>
                          </div>
                        )}
                        {group.lessons.map(lesson => (
                          <LessonItem
                            key={lesson.id}
                            lesson={lesson}
                            index={activeLessons.indexOf(lesson) + 1}
                            onDelete={onDelete}
                            onVisibilityChange={onVisibilityChange}
                          />
                        ))}
                      </section>
                    ))
                  )}
                </div>
              </SortableContext>

              <DragOverlay>
                {activeLesson ? (
                  <div className="bg-white border-2 border-primary/50 rounded-lg shadow-overlay p-4 opacity-90 flex items-center gap-3">
                    <GripVertical className="w-4 h-4 text-slate-500" />
                    <span className="font-medium text-sm text-slate-900">
                      {activeLesson.title}
                    </span>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          ) : (
            /* Archived Lessons in Track */
            <div>
              {archivedLessons.length === 0 ? (
                <div className="text-center py-10 rounded-lg bg-slate-50/70 border border-dashed">
                  <Archive className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">No archived lessons in this track.</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Archived lessons are hidden from learners and the active curriculum.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {archivedLessons.map((lesson, idx) => {
                    const latestVersion = lesson.module_versions && lesson.module_versions.length > 0
                      ? Math.max(...lesson.module_versions.map((v: any) => v.version || 0))
                      : 0

                    return (
                      <div
                        key={lesson.id}
                        className="grid grid-cols-[36px_1fr_auto] md:grid-cols-[45px_1fr_110px_auto] gap-3 p-3 items-center bg-white border border-amber-100 rounded-lg hover:border-amber-200 transition-colors"
                      >
                        <span className="text-sm font-medium text-slate-400 text-center">{idx + 1}</span>

                        <div className="min-w-0">
                          <div className="font-medium text-sm text-slate-900 flex items-center flex-wrap gap-2">
                            {lesson.module_code && (
                              <span className="text-xs font-semibold bg-slate-100 px-2 py-0.5 text-slate-600 rounded">
                                {lesson.module_code}
                              </span>
                            )}
                            <span>{lesson.title}</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              <Archive className="w-3 h-3" /> Archived
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {lesson.module_group && (
                              <span className="text-[11px] font-medium text-primary bg-primary/5 px-2 py-0.5 rounded">
                                {lesson.module_group}
                              </span>
                            )}
                            <p className="text-xs text-muted-foreground truncate">
                              {lesson.description || 'No description'}
                            </p>
                          </div>
                        </div>

                        <div className="hidden md:block text-center text-sm text-muted-foreground">
                          {lesson.estimated_minutes ? `${lesson.estimated_minutes}m` : '—'}
                        </div>

                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 font-medium"
                            onClick={() => onUnarchiveLesson(lesson.id)}
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Unarchive</span>
                          </Button>
                          <ModuleRowActions
                            moduleId={lesson.id}
                            moduleTitle={lesson.title}
                            currentVersion={latestVersion}
                            onDeleted={() => onDelete(lesson.id)}
                            archivedAt={lesson.archived_at}
                            onVisibilityChange={(inactive) => onVisibilityChange(lesson.id, inactive, false)}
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
      )}
    </div>
  )
}

// ─── Individual lesson row (sortable) ────────────────────────────────────────
function LessonItem({
  lesson,
  index,
  onDelete,
  onVisibilityChange,
}: {
  lesson: Module
  index: number
  onDelete: (id: string) => void
  onVisibilityChange: (id: string, inactive: boolean, isTrack: boolean) => void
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
        'grid grid-cols-[36px_1fr_80px] md:grid-cols-[45px_1fr_110px_80px] gap-3 p-3 items-center bg-white border rounded-lg hover:border-slate-300 transition-colors',
        isDragging && 'shadow-md ring-1 ring-primary/50'
      )}
    >
      <div className="flex items-center gap-3">
        <button
          className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 transition-colors focus:outline-none touch-none"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder lesson"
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

      <div className="hidden md:block text-center text-sm text-muted-foreground">
        {lesson.estimated_minutes ? `${lesson.estimated_minutes}m` : '—'}
      </div>

      <div className="text-right">
        <ModuleRowActions
          moduleId={lesson.id}
          moduleTitle={lesson.title}
          currentVersion={latestVersion}
          onDeleted={() => onDelete(lesson.id)}
          archivedAt={lesson.archived_at}
          onVisibilityChange={(inactive) => onVisibilityChange(lesson.id, inactive, false)}
        />
      </div>
    </div>
  )
}
