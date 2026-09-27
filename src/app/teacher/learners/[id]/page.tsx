import { createServerClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { ArrowLeft, BookOpen, Sparkles, Mail, Users } from 'lucide-react'
import Link from 'next/link'
import { requireAssignedTeacherOrAdmin } from '@/lib/auth/authorization'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export default async function LearnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    if (!uuidPattern.test(id)) return notFound()

    const { adminClient } = await requireAssignedTeacherOrAdmin(id)
    
    const { data: learner, error } = await adminClient
      .from('users')
      .select('*, learner_profiles(id,user_id,baptism_date,cohort_label,whatsapp_opt_in,assigned_teacher_name,created_at,updated_at)')
      .eq('id', id)
      .eq('is_active', true)
      .is('deleted_at', null)
      .single()

    if (error) {
      console.error('[LearnerDetailPage] Error fetching learner:', error)
    }

    if (!learner) return notFound()

    // Get joined events to derive cohort
    const { data: attendances } = await adminClient
      .from('event_attendances')
      .select('events(name)')
      .eq('learner_id', id)
      
    const joinedEvents = Array.from(new Set(
      (attendances || [])
        .map((a: any) => a.events?.name)
        .filter(Boolean)
    ))
    const cohortText = joinedEvents.length > 0 ? joinedEvents.join(', ') : 'No Cohort'

    // Progress visibility is module-scoped by RLS even for globally assigned learners.
    const supabase = await createServerClient()
    const { data: progress } = await supabase
      .from('learner_progress')
      .select('*, modules(title)')
      .eq('learner_id', id)

    return (
      <div className="max-w-7xl mx-auto space-y-12 pb-24 px-4 sm:px-6 md:px-8 animate-in fade-in duration-700">
        <Link href="/teacher/learners" className="inline-flex items-center text-sm font-bold text-slate-500 hover:text-slate-800 transition-colors uppercase tracking-widest mt-8">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Learners
        </Link>
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-6">
            <div className="w-20 h-20 rounded-[1.5rem] bg-blue-100 flex items-center justify-center text-blue-600 text-3xl font-bold shadow-sm border-4 border-white rotate-3 hover:rotate-0 transition-transform duration-300">
              {learner.full_name?.[0] || '?'}
            </div>
            <div className="space-y-1 max-w-2xl">
              <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
                {learner.full_name}
              </h2>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm font-medium text-slate-500">
                <span className="flex items-center gap-1"><Mail className="w-4 h-4" /> <span className="break-all">{learner.email}</span></span>
                <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {cohortText}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-2">
             <BookOpen className="w-5 h-5 text-blue-600" />
             <h2 className="text-2xl font-bold tracking-tight text-slate-800">Module Progress</h2>
          </div>
          
          <div className="flex flex-col">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left min-w-[500px]">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Module</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {progress?.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-8 py-6 font-bold text-slate-800">{p.modules?.title}</td>
                      <td className="px-8 py-6">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border ${
                          p.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          p.status === 'in_progress' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-slate-50 text-slate-600 border-slate-200'
                        }`}>
                          {(p.status || 'not_started').replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <MarkCompleteButton learnerId={learner.id} moduleId={p.module_id} currentStatus={p.status} allowUncomplete={true} />
                      </td>
                    </tr>
                  ))}
                  {(!progress || progress.length === 0) && (
                    <tr>
                      <td colSpan={3} className="px-8 py-20 text-slate-500 text-center italic">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <Sparkles className="w-6 h-6 text-slate-300" />
                          <span>No module progress recorded yet.</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    )
  } catch (err: any) {
    if (err.message && err.message.includes('NEXT_NOT_FOUND')) {
      throw err;
    }
    return (
      <div className="p-10 m-10 bg-red-50 text-red-600 border border-red-200 rounded-xl">
        <h2 className="text-xl font-bold mb-2">Error Rendering Learner Page</h2>
        <pre className="text-sm whitespace-pre-wrap">{err.message || String(err)}</pre>
      </div>
    )
  }
}
