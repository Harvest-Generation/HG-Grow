import Link from 'next/link'
import { ArrowRight, Sprout } from 'lucide-react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { InAppQrScanner } from '@/components/learners/InAppQrScanner'
import { CompletedModuleCard } from '@/components/learners/CompletedModuleCard'

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full bg-blue-600 transition-all duration-700" style={{ width: `${percent}%` }} />
    </div>
  )
}

export default async function LearnerHome() {
  const result = await getLearnerDashboardData()
  if (!result.success) {
    return <div className="p-20 text-center border bg-white rounded-xl text-slate-500 font-medium">{result.error}</div>
  }
  const { journey, completed, completedModules, totalModules, progress, tracks } = result.data
  const next = tracks.flatMap(track => track.modules).find(module => module.status !== 'completed' && module.notesAccess === 'locked')

  return (
    <div className="space-y-12 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b pb-8">
        <div className="space-y-2">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">Welcome Back</h1>
          <p className="text-slate-500 text-lg">Check in at your next session to complete a Module and unlock its study notes.</p>
        </div>
        <InAppQrScanner />
      </div>

      <section aria-labelledby="journey-heading" className="rounded-3xl border bg-white p-6 md:p-8 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="journey-heading" className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Sprout className="w-6 h-6 text-emerald-600" aria-hidden="true" />My Growth Journey
            </h2>
            <p className="text-sm text-slate-500 mt-1">Modules completed in each Track.</p>
          </div>
          <p className="text-sm font-semibold text-slate-600 tabular-nums">{completedModules} / {totalModules} Modules overall · {progress}%</p>
        </div>
        {journey.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No Tracks have been published yet.</p>
        ) : (
          <ul className="mt-6 space-y-5">
            {journey.map(track => (
              <li key={track.trackId}>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <span className="font-semibold text-slate-800">{track.title}</span>
                  <span className="text-sm text-slate-500 tabular-nums">{track.completed} / {track.total} completed · {track.percent}%</span>
                </div>
                <ProgressBar percent={track.percent} label={`${track.title} progress`} />
              </li>
            ))}
          </ul>
        )}
        {next && (
          <Link href={`/learner/modules/${next.id}`} className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700 whitespace-nowrap">
            Next up: {next.module_code ? `${next.module_code} ` : ''}{next.title}<ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
      </section>

      <section aria-labelledby="completed-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="completed-heading" className="text-2xl font-bold text-slate-800">Completed Curriculum</h2>
          <Link href="/learner/modules" className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-widest">All Tracks</Link>
        </div>
        {completed.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">
            Completed Modules appear here after you check in to a session.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.slice(0, 9).map(module => <CompletedModuleCard key={module.id} module={module} />)}
          </div>
        )}
      </section>
    </div>
  )
}
