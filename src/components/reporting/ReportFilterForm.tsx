import type { ParsedReportFilters } from '@/lib/reporting/filters'
import { moduleLabel } from '@/lib/curriculum/hierarchy'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const selectClass = 'h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm'

/** Server-rendered GET form: filters live in the URL (shareable, no client JS required). */
export function ReportFilterForm({ filters, dates = {}, tracks, modules, teachers, showStatus = true, action }: {
  filters: ParsedReportFilters
  /** Raw yyyy-mm-dd values from the URL, echoed back into the date inputs. */
  dates?: { from?: string; to?: string }
  tracks: { id: string; title: string }[]
  modules: { id: string; title: string; module_code: string | null; parent_id: string }[]
  teachers?: { id: string; name: string }[]
  showStatus?: boolean
  action: string
}) {
  const years = Array.from({ length: 6 }, (_, index) => new Date().getUTCFullYear() - index)
  const trackTitle = new Map(tracks.map(track => [track.id, track.title]))
  return (
    <form method="get" action={action} className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4" aria-label="Report filters">
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Year
        <select name="year" defaultValue={filters.year} className={selectClass}>
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Month
        <select name="month" defaultValue={filters.month ?? ''} className={selectClass}>
          <option value="">Whole year</option>
          {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">From
        <input type="date" name="from" defaultValue={dates.from ?? ''} className={selectClass} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">To
        <input type="date" name="to" defaultValue={dates.to ?? ''} className={selectClass} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Track
        <select name="track" defaultValue={filters.trackId ?? ''} className={selectClass}>
          <option value="">All Tracks</option>
          {tracks.map(track => <option key={track.id} value={track.id}>{track.title}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Module
        <select name="module" defaultValue={filters.moduleId ?? ''} className={selectClass}>
          <option value="">All Modules</option>
          {modules.map(module => (
            <option key={module.id} value={module.id}>{trackTitle.get(module.parent_id) ?? 'Track'} · {moduleLabel(module)}</option>
          ))}
        </select>
      </label>
      {teachers && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Session teacher
          <select name="teacher" defaultValue={filters.teacherId ?? ''} className={selectClass}>
            <option value="">All teachers</option>
            {teachers.map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
          </select>
        </label>
      )}
      {showStatus && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Session status
          <select name="status" defaultValue={filters.status ?? ''} className={selectClass}>
            <option value="">Any status</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      )}
      <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800">Apply</button>
      <a href={action} className="h-10 inline-flex items-center px-2 text-sm text-slate-500 hover:text-slate-800">Reset</a>
    </form>
  )
}
