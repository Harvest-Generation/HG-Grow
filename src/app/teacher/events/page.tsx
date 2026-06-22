import { getEvents } from '@/lib/actions/events.actions'
import { getAllActiveModules } from '@/lib/actions/modules'
import { EventsTableClient } from '@/components/admin/EventsTableClient'

export const dynamic = 'force-dynamic'

export default async function TeacherEventsPage() {
  const events = await getEvents()
  const allModules = await getAllActiveModules()
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Hosted Events</h1>
          <p className="text-slate-500 mt-1">Track attendance for the sessions you have hosted.</p>
        </div>
      </div>
      <EventsTableClient 
        initialEvents={events} 
        basePath="/teacher" 
        allModules={allModules}
      />
    </div>
  )
}
