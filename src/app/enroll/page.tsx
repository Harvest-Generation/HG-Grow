import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { enrollInEvent } from '@/lib/actions/events.actions'
import { AlertCircle, Loader2 } from 'lucide-react'

export default async function EnrollPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>
}) {
  const { eventId } = await searchParams

  if (!eventId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-md text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Invalid Link</h1>
          <p className="text-slate-500">This event link is missing or invalid. Please scan the QR code again.</p>
        </div>
      </div>
    )
  }

  // Check auth status
  const supabase = await createServerClient()
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) {
    // If not logged in, redirect to login and preserve the returnTo path
    redirect(`/login?returnTo=/enroll?eventId=${eventId}`)
  }

  // Attempt enrollment
  const result = await enrollInEvent(eventId)

  if (!result.success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-md text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Enrollment Failed</h1>
          <p className="text-slate-500">{result.error}</p>
        </div>
      </div>
    )
  }

  // Successfully enrolled! Redirect to the module.
  redirect(`/learner/modules/${result.data?.moduleId}`)

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="font-medium">Enrolling you in the session...</p>
      </div>
    </div>
  )
}
