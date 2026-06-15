import React from 'react'
import { getTeacherDashboardData } from '@/lib/actions/teacher.actions'
import { TeacherLearnersTable } from '@/components/teacher/TeacherLearnersTable'

export default async function TeacherLearnersPage() {
  const result = await getTeacherDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-8 text-center border border-dashed border-slate-200">
        <p className="text-slate-500">Failed to load learners: {result.error}</p>
      </div>
    )
  }

  const { learners } = result.data

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-20 px-4 sm:px-6 md:px-8 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b pb-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight">My Learners</h2>
          <p className="text-muted-foreground text-lg">A complete list of your assigned learners and their current progress.</p>
        </div>
      </div>

      <TeacherLearnersTable initialLearners={learners as any[]} />
    </div>
  )
}
