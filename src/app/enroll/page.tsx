import { AlertCircle } from 'lucide-react'
import Link from 'next/link'

// Legacy /enroll?eventId=<uuid> links used the raw session ID as a credential.
// Check-in now requires a short-lived QR token, so these links no longer enrol.
export default function LegacyEnrollPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-md text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">This QR code is no longer used</h1>
        <p className="text-slate-500">Please scan the check-in QR code shown by your teacher during the session.</p>
        <Link href="/learner" className="inline-block text-sm font-semibold text-indigo-600 hover:underline">Go to my learning</Link>
      </div>
    </div>
  )
}
