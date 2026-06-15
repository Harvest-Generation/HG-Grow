import React from 'react'
import { getTrackingData } from '@/lib/actions/tracking.actions'
import { AlertCircle, Clock, CheckCircle, Bell } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MentorInsightButton } from '@/components/admin/MentorInsightButton'

export default async function TrackingPage() {
  const result = await getTrackingData()
  
  if (!result.success) {
    return (
      <div className="p-12 text-center border bg-white rounded-xl">
        <p className="text-slate-500 font-medium">Failed to retrieve tracking data: {result.error}</p>
      </div>
    )
  }

  const entries = result.data
  const overdueCount = entries.filter(e => e.status === 'overdue').length
  const activeCount = entries.filter(e => e.status === 'in_progress').length

  return (
    <div className="space-y-12 md:space-y-20 max-w-6xl mx-auto pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b pb-10">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
            Cohort Tracking
          </h2>
          <p className="text-slate-500 text-lg">
            Monitor teacher assignments and identify learners who are falling behind.
          </p>
        </div>
        
        <div className="flex gap-4">
          <div className="bg-white border p-4 px-6 rounded-xl shadow-sm flex items-center gap-4">
             <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <Clock className="w-5 h-5" />
             </div>
             <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Active</p>
                <p className="text-2xl font-extrabold text-slate-800 leading-none">{activeCount}</p>
             </div>
          </div>
          <div className="bg-white border p-4 px-6 rounded-xl shadow-sm flex items-center gap-4">
             <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                <AlertCircle className="w-5 h-5" />
             </div>
             <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Overdue</p>
                <p className="text-2xl font-extrabold text-slate-800 leading-none">{overdueCount}</p>
             </div>
          </div>
        </div>
      </div>

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Learner</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Assigned Teacher</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Module</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Time Elapsed</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Insight</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-12 text-center text-slate-500 font-medium">No tracking data available.</td>
                </tr>
              ) : entries.map((entry) => (
                <tr key={entry.learnerId} className="hover:bg-slate-50 transition-colors">
                  <td className="px-8 py-5">
                    <span className="font-bold text-slate-800 block">{entry.learnerName}</span>
                    <span className="text-xs text-slate-500">{entry.learnerEmail}</span>
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn(
                      "font-bold text-sm",
                      entry.teacherName === 'Unassigned' ? "text-slate-400" : "text-slate-800"
                    )}>{entry.teacherName}</span>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-sm font-medium text-slate-600 block">{entry.latestModuleTitle || 'Not started'}</span>
                    {entry.reminderDays && entry.status === 'in_progress' && (
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Reminder set: {entry.reminderDays}d</span>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span className="font-bold text-slate-800 text-sm">{entry.daysSinceActivity} Days</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    {entry.status === 'overdue' && (
                      <div className="inline-flex items-center gap-2 bg-rose-50 px-3 py-1 rounded-full border border-rose-100 text-rose-600">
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
                      <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 text-emerald-600">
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
                  <td className="px-8 py-5">
                    <MentorInsightButton 
                      learnerName={entry.learnerName}
                      daysSinceActivity={entry.daysSinceActivity}
                      currentModule={entry.latestModuleTitle || 'None'}
                      status={entry.status}
                    />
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
