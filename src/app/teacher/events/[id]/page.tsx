import { getEventDetails } from '@/lib/actions/events.actions'
import { EventDetailsClient } from '@/components/admin/EventDetailsClient'
import { notFound } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function TeacherEventDetailsPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const event = await getEventDetails(id)

  if (!event) {
    notFound()
  }

  const supabase = await createServerClient()
  const { data: allLearners } = await supabase
    .from('users')
    .select('id, full_name, email')
    .eq('role', 'learner')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('full_name', { ascending: true })

  const attendeeIds = new Set(event.attendances?.map((a: any) => a.users?.id))
  const availableLearners = (allLearners || []).filter(l => !attendeeIds.has(l.id))

  return <EventDetailsClient event={event} availableLearners={availableLearners} basePath="/teacher" />
}
