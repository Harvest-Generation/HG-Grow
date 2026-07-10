'use client'

import { useState, useEffect } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Clock, CheckCircle, Bell } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function TrackingTableClient({ entries }: { entries: any[] }) {
  const [cohortFilter, setCohortFilter] = useState('all')
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase.channel('realtime-tracking')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'learner_progress' }, () => {
        router.refresh()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [router])

  const uniqueCohorts = Array.from(new Set(entries.map(e => e.cohortLabel).filter(Boolean)))

  const filteredEntries = entries.filter(e => {
    if (cohortFilter === 'All') return true
    if (cohortFilter === 'None') return !e.cohortLabel
    return e.cohortLabel === cohortFilter
  })

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Select value={cohortFilter} onValueChange={(val) => setCohortFilter(val || 'all')}>
          <SelectTrigger className="glass-panel w-[220px] h-12 rounded-xl border-slate-200 capitalize font-medium hover:shadow-md transition-all">
            <SelectValue placeholder="Filter by Event Cohort" />
          </SelectTrigger>
          <SelectContent className="rounded-xl border-slate-200 shadow-premium p-1.5">
            <SelectItem value="All">All Events</SelectItem>
            <SelectItem value="None" className="cursor-pointer">No Event Assigned</SelectItem>
            {uniqueCohorts.map(c => (
              <SelectItem key={c} value={c} className="cursor-pointer">{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Learner</th>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Event Cohort</th>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Assigned Teacher</th>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Current Module</th>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Time Elapsed</th>
                <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-12 text-center text-slate-500 font-medium">No tracking data matches filter.</td>
                </tr>
              ) : filteredEntries.map((entry) => (
                <tr key={entry.learnerId} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-5">
                    <Link 
                      href={`/admin/users/${entry.learnerId}`} 
                      className="font-semibold text-slate-900 block text-sm hover:text-blue-600 hover:underline transition-colors text-left"
                    >
                      {entry.learnerName}
                    </Link>
                    <span className="text-sm text-slate-500">{entry.learnerEmail}</span>
                  </td>
                  <td className="px-6 py-5">
                    {entry.cohortLabel ? (
                      <span className="text-xs font-medium text-slate-700 bg-slate-100 px-3 py-1.5 rounded-full">{entry.cohortLabel}</span>
                    ) : (
                      <span className="text-sm text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <span className={cn(
                      "font-medium text-sm",
                      entry.teacherName === 'Unassigned' ? "text-slate-400 italic" : "text-slate-800"
                    )}>{entry.teacherName}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm font-medium text-slate-800 block">{entry.latestModuleTitle || 'Not started'}</span>
                    {entry.reminderDays && entry.status === 'in_progress' && (
                       <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1 block">Reminder set: {entry.reminderDays}d</span>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-slate-800 text-sm">{entry.daysSinceActivity} Days</span>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    {entry.status === 'overdue' && (
                      <div className="inline-flex items-center gap-2 bg-rose-50 px-3 py-1.5 rounded-full border border-rose-200 text-rose-700">
                        <Bell className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">Overdue</span>
                      </div>
                    )}
                    {entry.status === 'in_progress' && (
                      <div className="inline-flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-full border border-blue-200 text-blue-700">
                        <Clock className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">In Progress</span>
                      </div>
                    )}
                    {entry.status === 'completed' && (
                      <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 text-emerald-700">
                        <CheckCircle className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">Completed</span>
                      </div>
                    )}
                    {entry.status === 'not_started' && (
                      <div className="inline-flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200 text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-slate-400" />
                        <span className="text-xs font-bold uppercase tracking-wider">Pending</span>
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
