// Curriculum hierarchy (modules.parent_id):
//   parent_id IS NULL      -> Track (grouping only; never completed, taught or granted)
//   parent_id = <track id> -> Module (leaf; sessions, grants and completion target these)
export type CurriculumRow = {
  id: string
  parent_id: string | null
  title: string
  module_code?: string | null
  module_order?: number | null
}

export type TrackGroup<T extends CurriculumRow> = { track: T; modules: T[] }

export type ModuleGroup<T> = { title: string | null; lessons: T[] }

/** Keep existing direct lessons flat; group only lessons with a module heading. */
export function groupLessons<T extends { module_group?: string | null }>(lessons: T[]): ModuleGroup<T>[] {
  const groups = new Map<string, ModuleGroup<T>>()
  for (const lesson of lessons) {
    const title = lesson.module_group?.trim() || null
    const key = title ?? ''
    if (!groups.has(key)) groups.set(key, { title, lessons: [] })
    groups.get(key)!.lessons.push(lesson)
  }
  return [...groups.values()]
}

export const isTrack = (row: Pick<CurriculumRow, 'parent_id'>) => row.parent_id === null
export const isModule = (row: Pick<CurriculumRow, 'parent_id'>) => row.parent_id !== null

const byOrder = (a: CurriculumRow, b: CurriculumRow) =>
  (a.module_order ?? 0) - (b.module_order ?? 0) || a.title.localeCompare(b.title)

/** Tracks in order, each with its Modules in order. Orphaned Modules are dropped. */
export function groupByTrack<T extends CurriculumRow>(rows: T[]): TrackGroup<T>[] {
  const tracks = rows.filter(isTrack).sort(byOrder)
  return tracks.map(track => ({
    track,
    modules: rows.filter(row => row.parent_id === track.id).sort(byOrder),
  }))
}

export function moduleLabel(row: Pick<CurriculumRow, 'title' | 'module_code'>) {
  return row.module_code ? `${row.module_code} ${row.title}` : row.title
}

export type TrackProgress = { trackId: string; title: string; completed: number; total: number; percent: number }

/** Progress per Track counting child Modules only (the Track row itself never counts). */
export function trackProgress<T extends CurriculumRow>(rows: T[], completedModuleIds: Set<string>): TrackProgress[] {
  return groupByTrack(rows).filter(group => group.modules.length > 0).map(({ track, modules }) => {
    const completed = modules.filter(module => completedModuleIds.has(module.id)).length
    return {
      trackId: track.id, title: track.title, completed, total: modules.length,
      percent: Math.round((completed / modules.length) * 100),
    }
  })
}
