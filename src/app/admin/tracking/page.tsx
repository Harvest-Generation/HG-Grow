import { requirePermission } from '@/lib/auth/authorization'
import React from 'react'
import { getTrackingData } from '@/lib/actions/tracking.actions'
import { AlertCircle, Clock } from 'lucide-react'
import { TrackingTableClient } from '@/components/admin/TrackingTableClient'

export default async function TrackingPage() {
  await requirePermission('view_session_tracking')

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
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1">Active</p>
                <p className="text-2xl font-extrabold text-slate-800 leading-none">{activeCount}</p>
             </div>
          </div>
          <div className="bg-white border p-4 px-6 rounded-xl shadow-sm flex items-center gap-4">
             <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-700">
                <AlertCircle className="w-5 h-5" />
             </div>
             <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1">Overdue</p>
                <p className="text-2xl font-extrabold text-slate-800 leading-none">{overdueCount}</p>
             </div>
          </div>
        </div>
      </div>

      <TrackingTableClient entries={entries} />
    </div>
  )
}
