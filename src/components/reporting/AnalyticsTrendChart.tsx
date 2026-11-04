'use client'

import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AnalyticsPeriod, AnalyticsTrendPoint } from '@/lib/reporting/analytics'
import { NativeSelect } from '@/components/ui/native-select'

type Metric = 'sessions' | 'checkins' | 'modules'
const measures: { value: Metric; label: string }[] = [
  { value: 'sessions', label: 'Sessions Held' },
  { value: 'checkins', label: 'Check-ins' },
  { value: 'modules', label: 'Modules Completed' },
]

export function AnalyticsTrendChart({ points, period, label }: {
  points: AnalyticsTrendPoint[]; period: AnalyticsPeriod; label: string
}) {
  const [metric, setMetric] = useState<Metric>('checkins')
  const metricLabel = measures.find(option => option.value === metric)?.label ?? 'Check-ins'
  const interval = period === 'year' ? 'month' : period === 'month' ? 'day' : '24-hour interval'

  return (
    <figure className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-label={`${metricLabel} by ${interval} for ${label}`}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <figcaption>
          <h2 className="text-lg font-semibold text-foreground">Activity trend</h2>
          <p className="mt-1 text-sm text-muted-foreground">{metricLabel} by {interval} · {label}</p>
        </figcaption>
        <label className="text-sm font-medium text-foreground">
          <span className="mb-1.5 block">Measure</span>
          <NativeSelect value={metric} onChange={event => setMetric(event.target.value as Metric)}
            className="min-h-11 min-w-44 rounded-lg border border-border bg-card pl-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            {measures.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </NativeSelect>
        </label>
      </div>
      {points.some(point => point[metric] > 0) ? (
        <div className="mt-6 h-64 w-full" role="img" aria-label={`${metricLabel} chart for ${label}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} interval={period === 'month' ? 4 : 0} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={42} />
              <Tooltip cursor={{ fill: 'var(--muted)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12 }} />
              <Bar dataKey={metric} name={metricLabel} fill="var(--primary)" maxBarSize={36} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-6 flex h-64 items-center justify-center rounded-lg bg-muted/40 px-4 text-center text-sm text-muted-foreground">
          No {metricLabel.toLowerCase()} in this period.
        </div>
      )}
      <details className="mt-4 border-t border-border pt-3 text-sm">
        <summary className="cursor-pointer font-medium text-foreground">View chart data</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[500px] text-left">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">{period === 'year' ? 'Month' : period === 'month' ? 'Day' : 'Interval ending'}</th><th className="px-3 py-2 text-right">Sessions</th><th className="px-3 py-2 text-right">Check-ins</th><th className="px-3 py-2 text-right">Modules Completed</th></tr></thead>
            <tbody className="divide-y divide-border">{points.map((point, index) => <tr key={`${point.label}-${index}`}><th scope="row" className="py-2 pr-3 font-medium">{point.label}</th><td className="px-3 py-2 text-right tabular-nums">{point.sessions}</td><td className="px-3 py-2 text-right tabular-nums">{point.checkins}</td><td className="px-3 py-2 text-right tabular-nums">{point.modules}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
