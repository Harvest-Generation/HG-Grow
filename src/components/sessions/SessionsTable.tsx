'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatInAppZone } from '@/lib/datetime'
import { Calendar, Plus, Users, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { sessionPhase } from '@/lib/sessions/status'
import type { SessionSummary } from '@/lib/actions/sessions.actions'
import { SessionFormDialog } from './SessionFormDialog'
import { SessionPhaseBadge } from './SessionPhaseBadge'

const FILTERS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
] as const
type Filter = typeof FILTERS[number]['key']

export function SessionsTable({ sessions, currentUserId, canCreate }: { sessions: SessionSummary[]; currentUserId: string; canCreate: boolean }) {
  const [filter, setFilter] = useState<Filter>('upcoming')
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const visible = useMemo(() => {
    const now = new Date()
    const rows = sessions.filter(session => {
      const phase = sessionPhase(session, now)
      if (filter === 'upcoming') return phase === 'upcoming' || phase === 'in_progress'
      return phase === filter
    })
    // Soonest first for upcoming; most recent first otherwise.
    return filter === 'upcoming' ? [...rows].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) : rows
  }, [sessions, filter])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex rounded-full bg-slate-100 p-1">
          {FILTERS.map(option => (
            <button
              key={option.key}
              onClick={() => setFilter(option.key)}
              className={cn('px-4 py-1.5 text-sm font-semibold rounded-full transition-colors',
                filter === option.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
            >
              {option.label}
            </button>
          ))}
        </div>
        {canCreate && (
          <Button onClick={() => setIsCreateOpen(true)} className="rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-sm">
            <Plus className="w-4 h-4 mr-2" />
            Create Session
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border rounded-xl shadow-sm">
          <div className="p-4 bg-slate-50 rounded-full mb-4">
            <Calendar className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-medium text-slate-700">No {FILTERS.find(option => option.key === filter)?.label.toLowerCase()} sessions</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Session</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Module</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">When</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Session teachers</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Attendance</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map(session => (
                  <tr key={session.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <Link href={`/admin/sessions/${session.id}`} className="font-semibold text-slate-900 text-sm hover:text-indigo-600 hover:underline">
                        {session.title}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-700">
                      {session.moduleCode && <span className="font-mono text-xs text-slate-500 mr-2">{session.moduleCode}</span>}
                      {session.moduleTitle}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 whitespace-nowrap">
                      {formatInAppZone(session.startsAt, 'd MMM yyyy, HH:mm')}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {session.teachers.map(teacher => teacher.fullName || 'Admin').join(', ')}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 mr-3"><Users className="w-4 h-4" />{session.attendeeCount}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="w-4 h-4" />{session.completionCount}</span>
                    </td>
                    <td className="px-6 py-4"><SessionPhaseBadge phase={sessionPhase(session)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canCreate && <SessionFormDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} currentUserId={currentUserId} />}
    </div>
  )
}
