import Link from 'next/link'
import { InAppQrScanner } from '@/components/learners/InAppQrScanner'
import { formatInAppZone } from '@/lib/datetime'
import { CheckCircle2, Circle, Lock, BookOpen, GraduationCap } from 'lucide-react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

export default async function LearnerCurriculumPage() {
  const result = await getLearnerDashboardData()
  if (!result.success) {
    return <div className="p-12 text-center border bg-white rounded-xl text-slate-500 font-medium">{result.error}</div>
  }
  const { tracks, journey } = result.data
  const progressByTrack = new Map(journey.map(track => [track.trackId, track]))

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      <div className="border-b pb-8">
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-800">Curriculum</h1>
        <p className="text-slate-500 text-lg mt-2">Each Track contains Modules. Attend a Module&apos;s session to complete it and unlock its study notes.</p>
      </div>

      {tracks.length === 0 && <p className="text-slate-500">No Tracks have been published yet.</p>}
      <div className="bg-white border rounded-xl overflow-hidden">
        <Accordion className="w-full">
          {tracks.map(track => {
            const progress = progressByTrack.get(track.id)
            return (
              <AccordionItem value={track.id} key={track.id} className="border-b border-slate-100 last:border-0 px-4 sm:px-6 md:px-8">
                <AccordionTrigger className="hover:no-underline py-6 group">
                  <div className="flex flex-col text-left gap-1.5">
                    <span className="text-xs font-semibold text-primary">Track</span>
                    <h2 className="text-2xl font-bold text-slate-800 tracking-tight group-hover:text-primary">{track.title}</h2>
                    {track.description && <p className="text-slate-500 text-sm line-clamp-2">{track.description}</p>}
                    <p className="text-xs font-semibold text-slate-500 tabular-nums">
                      {progress ? `${progress.completed} / ${progress.total} Modules completed` : 'No Modules yet'}
                    </p>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-6">
                  {track.modules.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500 border border-dashed rounded-xl">No Modules published in this Track yet.</p>
                  ) : (
                    <ul className="grid gap-4 md:grid-cols-2 pt-2">
                      {track.modules.map(module => {
                        const done = module.status === 'completed'
                        const teaching = module.notesAccess === 'teaching'
                        return (
                          <li key={module.id} className="flex min-w-0 flex-col justify-between rounded-lg bg-muted/50 p-4 sm:p-5">
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-3">
                                <h3 className="min-w-0 break-words font-bold text-slate-800 leading-tight">
                                  {module.module_code && <span className="mr-2 font-mono text-xs text-slate-500">{module.module_code}</span>}
                                  {module.title}
                                </h3>
                                <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${done ? 'bg-emerald-50 text-emerald-700' : teaching ? 'bg-primary/10 text-primary' : 'bg-white text-slate-600'}`}>
                                  {done ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : teaching ? <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3.5 w-3.5" aria-hidden="true" />}
                                  {done ? 'Completed' : teaching ? 'Teaching' : 'Not Completed'}
                                </span>
                              </div>
                              {module.description && <p className="text-sm text-slate-500 line-clamp-2">{module.description}</p>}
                              {done && (
                                <dl className="text-xs text-slate-600 space-y-0.5">
                                  {module.completed_at && <div><dt className="inline font-semibold">Completed </dt><dd className="inline">{formatInAppZone(module.completed_at, 'd MMM yyyy')}</dd></div>}
                                  {module.provenance?.sessionTitle && <div><dt className="inline font-semibold">Session </dt><dd className="inline">{module.provenance.sessionTitle}</dd></div>}
                                  {module.provenance && module.provenance.teachers.length > 0 && <div><dt className="inline font-semibold">Taught by </dt><dd className="inline">{module.provenance.teachers.join(', ')}</dd></div>}
                                </dl>
                              )}
                            </div>
                            {done || teaching ? (
                              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
                                <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600">
                                  <BookOpen className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                  <span className="truncate">{done ? 'Study notes unlocked' : 'Notes open for teaching'}</span>
                                </span>
                                <Link href={`/learner/modules/${module.id}`}
                                  className="inline-flex h-11 sm:h-9 shrink-0 items-center whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
                                  View Notes
                                </Link>
                              </div>
                            ) : (
                              <div className="mt-4 space-y-3 border-t pt-3">
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  Study notes unlock after you check in
                                </p>
                                <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                                  <InAppQrScanner variant="compact" label="Scan QR" className="h-11 w-full sm:h-9 sm:w-auto"
                                    description={`Scan the QR code shown in your ${module.title} class to check in and unlock its study notes.`} />
                                  <Link href={`/learner/modules/${module.id}`}
                                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg border bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 sm:h-9">
                                    View Module
                                  </Link>
                                </div>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      </div>
    </div>
  )
}
