'use client'

import { useState, useTransition } from 'react'
import { format } from 'date-fns'
import { Trash2, Users, Calendar, QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { deleteEvent } from '@/lib/actions/events.actions'
import { toast } from 'sonner'
import Link from 'next/link'
import { ViewEventQrDialog } from '@/components/admin/ViewEventQrDialog'
import { HostEventDialog } from '@/components/admin/HostEventDialog'
import { EditEventDialog } from '@/components/admin/EditEventDialog'
import { Plus, Edit2 } from 'lucide-react'

interface EventsTableClientProps {
  initialEvents: any[]
  basePath: string // e.g. '/admin' or '/teacher'
  allModules?: any[]
}

export function EventsTableClient({ initialEvents, basePath, allModules = [] }: EventsTableClientProps) {
  const [events, setEvents] = useState(initialEvents)
  const [isPending, startTransition] = useTransition()
  const [selectedQrEvent, setSelectedQrEvent] = useState<any>(null)
  const [isHostDialogOpen, setIsHostDialogOpen] = useState(false)

  const [selectedEditEvent, setSelectedEditEvent] = useState<any>(null)

  function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this event history?')) return
    
    startTransition(async () => {
      const result = await deleteEvent(id)
      if (result.success) {
        toast.success('Event deleted')
        setEvents(events.filter(e => e.id !== id))
      } else {
        toast.error(result.error)
      }
    })
  }

  if (events.length === 0) {
    return (
      <>
        <div className="flex flex-col items-center justify-center py-20 bg-white border rounded-xl shadow-sm">
          <div className="p-4 bg-slate-50 rounded-full mb-4">
            <Calendar className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-medium text-slate-700">No events hosted yet</p>
          <p className="text-sm text-slate-500 mt-1 mb-6">Host an event to start tracking attendance.</p>
          {allModules.length > 0 && (
            <Button onClick={() => setIsHostDialogOpen(true)} className="rounded-full bg-indigo-600 hover:bg-indigo-700">
              <Plus className="w-4 h-4 mr-2" />
              Host Event
            </Button>
          )}
        </div>

        <HostEventDialog 
          allModules={allModules}
          open={isHostDialogOpen}
          onOpenChange={setIsHostDialogOpen}
        />
      </>
    )
  }

  return (
    <div className="space-y-4">
      {allModules.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={() => setIsHostDialogOpen(true)} className="rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-sm">
            <Plus className="w-4 h-4 mr-2" />
            Host Event
          </Button>
        </div>
      )}

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Event Name</th>
              <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Module</th>
              <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Created</th>
              <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Host</th>
              <th className="px-6 py-5 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {events.map((event) => (
              <tr key={event.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-5">
                  <button 
                    onClick={() => setSelectedQrEvent(event)}
                    className="flex items-center gap-3 text-left group"
                  >
                    <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <span className="font-semibold text-slate-900 text-sm group-hover:text-indigo-600 group-hover:underline transition-colors">
                      {event.name}
                    </span>
                  </button>
                </td>
                <td className="px-6 py-5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                    {event.modules?.title || 'Unknown Module'}
                  </span>
                </td>
                <td className="px-6 py-5 text-sm text-slate-600">
                  {format(new Date(event.created_at), 'd MMM yyyy')}
                </td>
                <td className="px-6 py-5 text-sm text-slate-600">
                  {event.teacher?.full_name || event.creator?.full_name || 'Unknown'}
                </td>
                <td className="px-6 py-5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      render={<Link href={`${basePath}/events/${event.id}`} />}
                    >
                      <Users className="w-4 h-4 mr-2" />
                      View Attendees
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => setSelectedEditEvent(event)}
                      className="text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => handleDelete(event.id)}
                      disabled={isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>

      <ViewEventQrDialog 
        eventId={selectedQrEvent?.id || null}
        eventName={selectedQrEvent?.name || ''}
        moduleTitle={selectedQrEvent?.modules?.title || 'Unknown Module'}
        endDate={selectedQrEvent?.end_date}
        open={!!selectedQrEvent}
        onOpenChange={(open) => !open && setSelectedQrEvent(null)}
      />

      <HostEventDialog 
        allModules={allModules}
        open={isHostDialogOpen}
        onOpenChange={setIsHostDialogOpen}
      />

      <EditEventDialog
        event={selectedEditEvent}
        open={!!selectedEditEvent}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedEditEvent(null)
            // Reload page to reflect changes instantly as server actions don't update client state in this setup perfectly
            window.location.reload()
          }
        }}
      />
    </div>
  )
}
