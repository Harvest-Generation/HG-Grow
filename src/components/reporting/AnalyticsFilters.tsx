'use client'

import { useState } from 'react'
import type { AnalyticsPeriod, AnalyticsSelection } from '@/lib/reporting/analytics'
import { NativeSelect } from '@/components/ui/native-select'

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const fieldClass = 'min-h-11 rounded-lg border border-border bg-card pl-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'

export function AnalyticsFilters({ selection, availableYears, currentYear, currentMonth }: {
  selection: AnalyticsSelection; availableYears: number[]; currentYear: number; currentMonth: number
}) {
  const [period, setPeriod] = useState<AnalyticsPeriod>(selection.period)
  const [year, setYear] = useState(selection.year)
  const [month, setMonth] = useState(selection.month)
  const years = [...new Set([currentYear, selection.year, ...availableYears])]
    .filter(option => option >= 2000 && option <= currentYear).sort((a, b) => b - a)
  const lastMonth = year === currentYear ? currentMonth : 12

  return (
    <form action="/admin/analytics" method="get" aria-label="Analytics filters" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-end sm:p-5">
      <label className="min-w-44 flex-1 space-y-1.5 text-sm font-medium text-foreground sm:flex-none">
        <span className="block">View</span>
        <NativeSelect name="period" value={period} onChange={event => setPeriod(event.target.value as AnalyticsPeriod)} className={fieldClass}>
          <option value="year">Yearly View</option>
          <option value="month">Monthly</option>
          <option value="7d">Last 7 Days</option>
        </NativeSelect>
      </label>
      {period !== '7d' && (
        <label className="min-w-32 flex-1 space-y-1.5 text-sm font-medium text-foreground sm:flex-none">
          <span className="block">Year</span>
          <NativeSelect name="year" value={year} onChange={event => {
            const nextYear = Number(event.target.value)
            setYear(nextYear)
            if (nextYear === currentYear && month > currentMonth) setMonth(currentMonth)
          }} className={fieldClass}>
            {years.map(option => <option key={option} value={option}>{option}</option>)}
          </NativeSelect>
        </label>
      )}
      {period === 'month' && (
        <label className="min-w-40 flex-1 space-y-1.5 text-sm font-medium text-foreground sm:flex-none">
          <span className="block">Month</span>
          <NativeSelect name="month" value={month} onChange={event => setMonth(Number(event.target.value))} className={fieldClass}>
            {months.slice(0, lastMonth).map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </NativeSelect>
        </label>
      )}
      <button type="submit" className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">Apply filters</button>
    </form>
  )
}
