import React from 'react'
import { 
  Users, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  ChevronRight,
  MessageSquare,
  BookOpen
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getTeacherDashboardData } from '@/lib/actions/teacher.actions'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'

export default async function TeacherDashboard() {
  const result = await getTeacherDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-8 text-center border border-dashed border-slate-200">
        <p className="text-slate-500">Failed to load dashboard: {result.error}</p>
      </div>
    )
  }

  const { stats, learners, recentActivity } = result.data

  const statCards = [
    { name: 'Assigned Learners', value: stats.assignedLearners, icon: Users },
    { name: 'Completed Today', value: stats.completedToday, icon: CheckCircle },
    { name: 'Inactive (>7d)', value: stats.inactiveLearners, icon: AlertCircle },
  ]

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white">Teacher Dashboard</h2>
          <p className="text-slate-400 text-lg">Manage your assigned learners and monitor their spiritual growth journey.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {statCards.map((stat) => (
          <div key={stat.name} className="bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-xl hover:bg-white/5 transition-all duration-300 group hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400">
                {stat.name}
              </h3>
              <div className={cn("p-2.5 rounded-xl border", 
                stat.name === 'Assigned Learners' ? "bg-blue-500/20 text-blue-400 border-blue-500/20" :
                stat.name === 'Completed Today' ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/20" :
                "bg-amber-500/20 text-amber-400 border-amber-500/20"
              )}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
            <div className="text-4xl font-black text-white tracking-tight">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5">
          <div>
            <h3 className="text-2xl font-bold text-white mb-1">My Learners</h3>
            <p className="text-slate-400">Real-time progress of learners assigned to you.</p>
          </div>
          <Link href="/teacher/learners">
            <Button className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold h-12 px-6 rounded-xl shadow-lg shadow-indigo-600/20 transition-all active:scale-95">
              View All Learners
            </Button>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-black/20">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-slate-400 font-semibold py-4">Learner Name</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Current Module</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Status</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Last Active</TableHead>
                <TableHead className="text-right text-slate-400 font-semibold py-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-slate-500 italic">
                    No learners assigned yet.
                  </TableCell>
                </TableRow>
              ) : (
                learners.map((learner) => (
                  <TableRow key={learner.id} className="border-white/5 hover:bg-white/5 transition-colors">
                    <TableCell className="py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center text-white text-sm font-bold shadow-lg ring-2 ring-white/10">
                          {learner.fullName?.[0] ?? '?'}
                        </div>
                        <span className="font-bold text-white">{learner.fullName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-300 font-medium py-4">
                      {learner.currentModule}
                    </TableCell>
                    <TableCell className="py-4">
                      <Badge 
                        variant="secondary" 
                        className={cn(
                          "font-bold uppercase tracking-widest text-[11px] px-3 py-1 rounded-full",
                          learner.status === 'active' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                          "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        )}
                      >
                        {learner.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-400 font-medium py-4">
                      {learner.lastActive ? formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true }) : 'Never'}
                    </TableCell>
                    <TableCell className="text-right py-4">
                      <Link href={`/teacher/learners/${learner.id}`}>
                        <Button variant="ghost" className="text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 font-bold rounded-lg transition-colors">
                          Manage <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-xl">
          <div className="mb-6">
            <h3 className="text-2xl font-bold text-white">Recent Activity</h3>
          </div>
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-700 before:to-transparent">
            {recentActivity.length === 0 ? (
              <p className="text-slate-500 italic text-center py-4">No recent activity.</p>
            ) : (
              recentActivity.map((activity, i) => (
                <div key={activity.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-900 ${activity.color} shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2`}>
                    <div className="w-2 h-2 bg-white rounded-full"></div>
                  </div>
                  <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-2xl border border-white/5 bg-white/5 group-hover:bg-white/10 transition-colors shadow-sm">
                    <div className="flex items-center justify-between space-x-2 mb-1">
                      <div className="font-bold text-white">{activity.userName}</div>
                      <time className="text-xs font-medium text-indigo-400">{formatDistanceToNow(new Date(activity.time), { addSuffix: true })}</time>
                    </div>
                    <div className="text-sm text-slate-300">{activity.action}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-600 to-fuchsia-700 rounded-3xl p-8 shadow-2xl text-white relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-[80px] -z-10 group-hover:scale-150 transition-transform duration-1000 ease-out" />
          
          <div className="mb-8 relative z-10">
            <h3 className="text-2xl font-bold text-white mb-2">Quick Actions</h3>
            <p className="text-indigo-100/80">Common tasks to support your learners.</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4 relative z-10">
            <Button className="bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold h-16 justify-start rounded-xl backdrop-blur-md transition-all hover:scale-105 active:scale-95">
              <MessageSquare className="w-5 h-5 mr-3 text-indigo-200" /> WhatsApp All
            </Button>
            <Button className="bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold h-16 justify-start rounded-xl backdrop-blur-md transition-all hover:scale-105 active:scale-95">
              <CheckCircle className="w-5 h-5 mr-3 text-emerald-300" /> Mark Complete
            </Button>
            <Button className="bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold h-16 justify-start rounded-xl backdrop-blur-md transition-all hover:scale-105 active:scale-95">
              <Users className="w-5 h-5 mr-3 text-blue-300" /> Assign Learner
            </Button>
            <Button className="bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold h-16 justify-start rounded-xl backdrop-blur-md transition-all hover:scale-105 active:scale-95">
              <BookOpen className="w-5 h-5 mr-3 text-fuchsia-300" /> Resources
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
