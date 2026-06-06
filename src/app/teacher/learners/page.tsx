import React from 'react'
import { getTeacherDashboardData } from '@/lib/actions/teacher.actions'
import { Users, Search, Filter, ChevronRight, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'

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
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-6">
        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white">My Learners</h2>
          <p className="text-slate-400 text-lg">A complete list of your assigned learners and their current progress.</p>
        </div>
      </div>

      <div className="bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-6 md:p-8 border-b border-white/5 bg-black/20">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Search by name or email..." 
                className="pl-9 bg-white/5 border-white/10 h-11 rounded-xl text-white focus:ring-indigo-500" 
              />
            </div>
            <Button variant="outline" className="border-white/10 text-slate-300 hover:bg-white/5 h-11 rounded-xl">
              <Filter className="w-4 h-4 mr-2" /> Filter Status
            </Button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-black/20">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-slate-400 font-semibold py-4">Learner Name</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Current Module</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Overall Progress</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Status</TableHead>
                <TableHead className="text-slate-400 font-semibold py-4">Last Active</TableHead>
                <TableHead className="text-right text-slate-400 font-semibold py-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-20 text-center text-slate-500 italic">
                    No learners assigned to you yet.
                  </TableCell>
                </TableRow>
              ) : (
                learners.map((learner) => (
                  <TableRow key={learner.id} className="border-white/5 hover:bg-white/5 transition-colors">
                    <TableCell className="py-5">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center text-white text-sm font-bold shadow-lg ring-2 ring-white/10">
                          {learner.fullName?.[0] ?? '?'}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-white">{learner.fullName}</span>
                          <span className="text-xs text-slate-500">ID: {learner.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-300 font-medium py-5">
                      {learner.currentModule}
                    </TableCell>
                    <TableCell className="py-5">
                      <div className="flex items-center gap-3 w-32">
                        <div className="h-1.5 bg-white/5 flex-1 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-indigo-500 rounded-full" 
                            style={{ width: `${learner.progress}%` }} 
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-400">{learner.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-5">
                      <Badge 
                        variant="secondary" 
                        className={cn(
                          "font-bold uppercase tracking-widest text-[10px] px-3 py-1 rounded-full",
                          learner.status === 'active' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                          "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        )}
                      >
                        {learner.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-400 font-medium py-5">
                      {learner.lastActive ? formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true }) : 'Never'}
                    </TableCell>
                    <TableCell className="text-right py-5">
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
    </div>
  )
}
