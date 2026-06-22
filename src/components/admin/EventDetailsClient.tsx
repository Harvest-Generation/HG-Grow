'use client'

import { format } from 'date-fns'
import { ArrowLeft, Calendar, Users, QrCode } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

export function EventDetailsClient({ event, basePath }: { event: any, basePath: string }) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const attendances = event.attendances || []

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link href={`${basePath}/events`} className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Events
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
                {event.name}
              </h1>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
                <span className="flex items-center gap-1.5 font-medium text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  {event.modules?.title}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  Created {format(new Date(event.created_at), 'MMM d, yyyy')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Attendees Table */}
      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            Attendees ({attendances.length})
          </h2>
        </div>

        {attendances.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            No learners have joined this event yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Learner</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Joined At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendances.map((att: any, i: number) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      {basePath === '/admin' ? (
                        <Link 
                          href={`/admin/users/${att.users.id}`}
                          className="font-semibold text-slate-900 text-sm hover:text-indigo-600 hover:underline transition-colors block"
                        >
                          {att.users.full_name || 'Unknown'}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-900 text-sm">
                          {att.users.full_name || 'Unknown'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">
                      {att.users.email}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 font-medium">
                      {format(new Date(att.joined_at), 'MMM d, yyyy • h:mm a')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
