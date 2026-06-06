import { createServerClient as createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'

export default async function LearnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: learner } = await supabase
    .from('users')
    .select('*, learner_profiles(*)')
    .eq('id', id)
    .single()

  if (!learner) return notFound()

  const { data: progress } = await supabase
    .from('learner_progress')
    .select('*, modules(title)')
    .eq('learner_id', id)

  return (
    <div className="max-w-4xl mx-auto py-8 px-6">
      <h1 className="text-3xl font-bold mb-4">{learner.full_name}</h1>
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
        <p><strong>Email:</strong> {learner.email}</p>
        <p><strong>Cohort:</strong> {learner.learner_profiles?.cohort_label || 'None'}</p>
      </div>

      <h2 className="text-2xl font-bold mb-4">Module Progress</h2>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-4 font-semibold text-slate-700">Module</th>
              <th className="p-4 font-semibold text-slate-700">Status</th>
              <th className="p-4 font-semibold text-slate-700">Action</th>
            </tr>
          </thead>
          <tbody>
            {progress?.map((p: any) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="p-4">{p.modules?.title}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    p.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                    p.status === 'in_progress' ? 'bg-amber-100 text-amber-800' :
                    'bg-slate-100 text-slate-800'
                  }`}>
                    {p.status.replace('_', ' ').toUpperCase()}
                  </span>
                </td>
                <td className="p-4">
                  <MarkCompleteButton learnerId={learner.id} moduleId={p.module_id} currentStatus={p.status} />
                </td>
              </tr>
            ))}
            {(!progress || progress.length === 0) && (
              <tr><td colSpan={3} className="p-4 text-slate-500 text-center">No progress recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
