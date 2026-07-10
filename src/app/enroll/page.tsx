'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { enrollInEvent } from '@/lib/actions/events.actions'
import { AlertCircle, Loader2 } from 'lucide-react'

function EnrollContent() {
  const searchParams = useSearchParams()
  const eventId = searchParams.get('eventId')
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!eventId) {
      setError('This event link is missing or invalid. Please scan the QR code again.')
      return
    }

    enrollInEvent(eventId).then((result) => {
      if (!result.success) {
        if (result.error.includes('Unauthenticated')) {
          router.push(`/login?returnTo=${encodeURIComponent(`/enroll?eventId=${eventId}`)}`)
        } else {
          setError(result.error)
        }
      } else {
        router.replace(`/learner/modules/${result.data?.moduleId}`)
      }
    })
  }, [eventId, router])

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-md text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Enrollment Failed</h1>
          <p className="text-slate-500">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="font-medium">Enrolling you in the session...</p>
      </div>
    </div>
  )
}

export default function EnrollPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="font-medium">Loading...</p>
        </div>
      </div>
    }>
      <EnrollContent />
    </Suspense>
  )
}
