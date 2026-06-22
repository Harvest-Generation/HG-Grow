import { getEventDetails } from '@/lib/actions/events.actions'
import { EventDetailsClient } from '@/components/admin/EventDetailsClient'
import { notFound } from 'next/navigation'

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

  return <EventDetailsClient event={event} basePath="/teacher" />
}
