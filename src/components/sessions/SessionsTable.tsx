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
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {FILTERS.map(option => (
            <button
              key={option.key}
              onClick={() => setFilter(option.key)}
              className={cn('px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors',
                filter === option.key ? 'bg-white text-slate-900' : 'text-slate-500 hover:text-slate-800')}
            >
              {option.label}
            </button>
          ))}
        </div>
        {canCreate && (
          <Button onClick={() => setIsCreateOpen(true)} className="rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus className="w-4 h-4 mr-2" />
            Create Session
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-white border rounded-xl">
          <div className="hidden">
            <Calendar className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-semibold text-slate-700">No {FILTERS.find(option => option.key === filter)?.label.toLowerCase()} sessions</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[720px] w-full text-left text-sm">
              <thead className="bg-muted/30 border-b">
                <tr>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">Session</th>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">Module</th>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">When</th>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">Session teachers</th>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">Attendance</th>
                  <th className="px-2 py-2 text-xs font-semibold text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map(session => (
                  <tr key={session.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-2 py-2">
                      <Link href={`/admin/sessions/${session.id}`} className="font-semibold text-slate-900 text-sm hover:text-primary hover:underline">
                        {session.title}
                      </Link>
                    </td>
                    <td className="px-2 py-2 text-sm text-slate-700">
                      {session.moduleCode && <span className="font-mono text-xs text-slate-500 mr-2">{session.moduleCode}</span>}
                      {session.moduleTitle}
                    </td>
                    <td className="px-2 py-2 text-sm text-slate-600 whitespace-nowrap">
                      {formatInAppZone(session.startsAt, 'd MMM yyyy')}
                    </td>
                    <td className="px-2 py-2 text-sm text-slate-600">
                      {session.teachers.map(teacher => teacher.fullName || 'Admin').join(', ')}
                    </td>
                    <td className="px-2 py-2 text-sm text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 mr-3"><Users className="w-4 h-4" />{session.attendeeCount}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="w-4 h-4" />{session.completionCount}</span>
                    </td>
                    <td className="px-2 py-2"><SessionPhaseBadge phase={sessionPhase(session)} /></td>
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
