import type { ParsedReportFilters } from '@/lib/reporting/filters'
import { moduleLabel } from '@/lib/curriculum/hierarchy'
import { DateFilterField } from '@/components/reporting/DateFilterField'
import { NativeSelect } from '@/components/ui/native-select'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const selectClass = 'h-11 min-w-0 rounded-lg border border-border bg-white pl-3 text-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20'
const labelClass = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground'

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
    <form method="get" action={action} className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Report filters">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <label className={labelClass}>Year
        <NativeSelect name="year" defaultValue={filters.year} className={selectClass}>
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </NativeSelect>
      </label>
      <label className={labelClass}>Month
        <NativeSelect name="month" defaultValue={filters.month ?? ''} className={selectClass}>
          <option value="">Whole year</option>
          {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </NativeSelect>
      </label>
      <DateFilterField name="from" label="From" defaultValue={dates.from} />
      <DateFilterField name="to" label="To" defaultValue={dates.to} />
      <label className={labelClass}>Track
        <NativeSelect name="track" defaultValue={filters.trackId ?? ''} className={selectClass}>
          <option value="">All Tracks</option>
          {tracks.map(track => <option key={track.id} value={track.id}>{track.title}</option>)}
        </NativeSelect>
      </label>
      <label className={labelClass}>Module
        <NativeSelect name="module" defaultValue={filters.moduleId ?? ''} className={selectClass}>
          <option value="">All Modules</option>
          {modules.map(module => (
            <option key={module.id} value={module.id}>{trackTitle.get(module.parent_id) ?? 'Track'} · {moduleLabel(module)}</option>
          ))}
        </NativeSelect>
      </label>
      {teachers && (
        <label className={labelClass}>Session teacher
          <NativeSelect name="teacher" defaultValue={filters.teacherId ?? ''} className={selectClass}>
            <option value="">All teachers</option>
            {teachers.map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
          </NativeSelect>
        </label>
      )}
      {showStatus && (
        <label className={labelClass}>Session status
          <NativeSelect name="status" defaultValue={filters.status ?? ''} className={selectClass}>
            <option value="">Any status</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </NativeSelect>
        </label>
      )}
      </div>
      <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-5">
        <a href={action} className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800">Reset</a>
        <button type="submit" className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Apply filters</button>
      </div>
    </form>
  )
}
