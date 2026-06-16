'use client'

import { useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Clock, CheckCircle, Bell } from 'lucide-react'

export function TrackingTableClient({ entries }: { entries: any[] }) {
  const [cohortFilter, setCohortFilter] = useState('all')

  const uniqueCohorts = Array.from(new Set(entries.map(e => e.cohortLabel).filter(Boolean)))

  const filteredEntries = entries.filter(e => {
    if (cohortFilter === 'all') return true
    if (cohortFilter === 'none') return !e.cohortLabel
    return e.cohortLabel === cohortFilter
  })

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Select value={cohortFilter} onValueChange={(val) => setCohortFilter(val || 'all')}>
          <SelectTrigger className="w-[200px] h-10 rounded-md bg-white border-slate-200 capitalize">
            <SelectValue placeholder="Filter by Event Cohort" />
          </SelectTrigger>
          <SelectContent className="rounded-md">
            <SelectItem value="all">All Events</SelectItem>
            <SelectItem value="none">No Event Assigned</SelectItem>
            {uniqueCohorts.map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Learner</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Event Cohort</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Assigned Teacher</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Current Module</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Time Elapsed</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-12 text-center text-slate-500 font-medium">No tracking data matches filter.</td>
                </tr>
              ) : filteredEntries.map((entry) => (
                <tr key={entry.learnerId} className="hover:bg-slate-50 transition-colors">
                  <td className="px-8 py-5">
                    <span className="font-bold text-slate-800 block">{entry.learnerName}</span>
                    <span className="text-xs text-slate-500">{entry.learnerEmail}</span>
                  </td>
                  <td className="px-8 py-5">
                    {entry.cohortLabel ? (
                      <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-full">{entry.cohortLabel}</span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn(
                      "font-bold text-sm",
                      entry.teacherName === 'Unassigned' ? "text-slate-500" : "text-slate-800"
                    )}>{entry.teacherName}</span>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-sm font-medium text-slate-600 block">{entry.latestModuleTitle || 'Not started'}</span>
                    {entry.reminderDays && entry.status === 'in_progress' && (
                       <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Reminder set: {entry.reminderDays}d</span>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <span className="font-bold text-slate-800 text-sm">{entry.daysSinceActivity} Days</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    {entry.status === 'overdue' && (
                      <div className="inline-flex items-center gap-2 bg-rose-50 px-3 py-1 rounded-full border border-rose-100 text-rose-700">
                        <Bell className="w-3.5 h-3.5" />
                        <span className="text-xs font-bold uppercase tracking-widest">Overdue</span>
                      </div>
                    )}
                    {entry.status === 'in_progress' && (
                      <div className="inline-flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 text-blue-600">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-xs font-bold uppercase tracking-widest">In Progress</span>
                      </div>
                    )}
                    {entry.status === 'completed' && (
                      <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 text-emerald-700">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span className="text-xs font-bold uppercase tracking-widest">Completed</span>
                      </div>
                    )}
                    {entry.status === 'not_started' && (
                      <div className="inline-flex items-center gap-2 bg-slate-50 px-3 py-1 rounded-full border border-slate-200 text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="text-xs font-bold uppercase tracking-widest">Pending</span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
