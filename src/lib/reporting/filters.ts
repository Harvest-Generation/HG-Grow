import { monthRange, yearRange, zonedMidnight, zonedParts, type ReportFilters } from './metrics'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const STATUSES = new Set(['scheduled', 'active', 'completed', 'cancelled'])

export type ParsedReportFilters = ReportFilters & { year: number; month: number | null }

type Params = Record<string, string | string[] | undefined>
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined

/**
 * Untrusted query parameters -> validated filters. Invalid values are dropped.
 * Period precedence: explicit from/to dates, else month of year, else the year.
 */
export function parseReportFilters(params: Params, now = new Date(), timeZone = 'UTC'): ParsedReportFilters {
  const yearValue = Number(one(params.year))
  const year = Number.isInteger(yearValue) && yearValue >= 2000 && yearValue <= 2100 ? yearValue : zonedParts(now, timeZone).year
  const monthValue = Number(one(params.month))
  const month = Number.isInteger(monthValue) && monthValue >= 1 && monthValue <= 12 ? monthValue : null
  const id = (key: string) => { const value = one(params[key]); return value && UUID.test(value) ? value : undefined }
  const date = (key: string) => { const value = one(params[key]); return value && DATE.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined }

  const fromDate = date('from')
  const toDate = date('to')
  let range: { from?: string; to?: string }
  if (fromDate || toDate) {
    // 'to' is inclusive for users: include the whole day.
    // Local calendar days in the reporting time zone; 'to' includes that whole day.
    const [fy, fm, fd] = (fromDate ?? '').split('-').map(Number)
    const [ty, tm, td] = (toDate ?? '').split('-').map(Number)
    range = {
      from: fromDate ? zonedMidnight(fy, fm, fd, timeZone) : undefined,
      to: toDate ? zonedMidnight(ty, tm, td + 1, timeZone) : undefined,
    }
  } else {
    range = month ? monthRange(year, month, timeZone) : yearRange(year, timeZone)
  }
  const status = one(params.status)
  return {
    year, month, ...range,
    trackId: id('track'), moduleId: id('module'), teacherId: id('teacher'),
    status: status && STATUSES.has(status) ? status : undefined,
  }
}
