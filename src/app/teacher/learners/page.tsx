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
    <div className="space-y-8 md:space-y-12 pb-10 animate-in fade-in duration-700 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/40 pb-10">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">My Learners</h2>
          <p className="text-slate-500 text-lg">A complete list of your assigned learners and their current progress.</p>
        </div>
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
        <div className="p-6 md:p-8 border-b border-white/50 bg-white/40">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Search by name or email..." 
                className="pl-9 bg-white/50 border-white/60 h-11 rounded-xl text-slate-800 focus:ring-blue-500 shadow-sm" 
              />
            </div>
            <Button variant="outline" className="border-slate-200 text-slate-600 bg-white hover:bg-slate-50 h-11 rounded-xl shadow-sm">
              <Filter className="w-4 h-4 mr-2" /> Filter Status
            </Button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-white/40">
              <TableRow className="border-white/50 hover:bg-transparent">
                <TableHead className="text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4 px-8">Learner Name</TableHead>
                <TableHead className="text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4">Current Module</TableHead>
                <TableHead className="text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4">Overall Progress</TableHead>
                <TableHead className="text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4">Status</TableHead>
                <TableHead className="text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4">Last Active</TableHead>
                <TableHead className="text-right text-slate-400 font-bold uppercase tracking-widest text-[10px] py-4 px-8">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-white/50">
              {learners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-20 text-center text-slate-500 italic">
                    <div className="flex flex-col items-center justify-center space-y-4">
                      <div className="p-4 bg-blue-50 rounded-full">
                        <Users className="w-8 h-8 text-blue-400" />
                      </div>
                      <p>No learners assigned to you yet.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                learners.map((learner) => (
                  <TableRow key={learner.id} className="border-white/50 hover:bg-white/50 transition-colors">
                    <TableCell className="py-6 px-8">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-sm font-bold shadow-sm border border-white">
                          {learner.fullName?.[0] ?? '?'}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800">{learner.fullName}</span>
                          <span className="text-xs font-mono text-slate-400">{learner.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600 font-medium py-6">
                      {learner.currentModule}
                    </TableCell>
                    <TableCell className="py-6">
                      <div className="flex items-center gap-3 w-32">
                        <div className="h-1.5 bg-slate-100 flex-1 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-blue-500 rounded-full" 
                            style={{ width: `${learner.progress}%` }} 
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-500">{learner.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-6">
                      <Badge 
                        variant="secondary" 
                        className={cn(
                          "font-bold uppercase tracking-widest text-[9px] px-3 py-1 rounded-full",
                          learner.status === 'active' ? "bg-emerald-50 text-emerald-600 border border-emerald-200" :
                          "bg-amber-50 text-amber-600 border border-amber-200"
                        )}
                      >
                        {learner.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-500 font-medium py-6 text-sm">
                      {learner.lastActive ? formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true }) : 'Never'}
                    </TableCell>
                    <TableCell className="text-right py-6 px-8">
                      <Link href={`/teacher/learners/${learner.id}`}>
                        <Button variant="ghost" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 font-bold rounded-xl transition-colors">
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
