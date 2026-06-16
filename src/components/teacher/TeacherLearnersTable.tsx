'use client'

import { useState } from 'react'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { Users, Search, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

interface Learner {
  id: string
  fullName: string
  email: string
  status: string
  progress: number
  currentModule: string | null
  lastActive: string | null
}

export function TeacherLearnersTable({ initialLearners }: { initialLearners: Learner[] }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredLearners = initialLearners.filter(learner => {
    const matchesSearch = 
      learner.fullName?.toLowerCase().includes(search.toLowerCase()) || 
      learner.email?.toLowerCase().includes(search.toLowerCase())
    
    const matchesStatus = statusFilter === 'all' || learner.status === statusFilter
    
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-blue-600 transition-colors" />
          <Input 
            placeholder="Search by name or email..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 h-12 w-full lg:w-[450px] rounded-md text-base shadow-sm border-slate-200 focus-visible:ring-blue-500 transition-all" 
          />
        </div>
        <div className="w-full md:w-[220px]">
          <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val || 'all')}>
            <SelectTrigger className="h-12 px-4 rounded-md text-base font-medium shadow-sm border-slate-200 bg-white hover:bg-slate-50 transition-colors focus:ring-blue-500 capitalize">
              <SelectValue placeholder="Filter Status" />
            </SelectTrigger>
            <SelectContent className="rounded-md border-slate-200 shadow-lg">
              <SelectItem value="all" className="py-2.5 cursor-pointer hover:bg-slate-50">All Statuses</SelectItem>
              <SelectItem value="active" className="py-2.5 cursor-pointer hover:bg-slate-50">Active</SelectItem>
              <SelectItem value="inactive" className="py-2.5 cursor-pointer hover:bg-slate-50">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="text-xs font-semibold text-muted-foreground py-4 px-6">Learner Name</TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground py-4">Current Module</TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground py-4">Overall Progress</TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground py-4">Status</TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground py-4">Last Active</TableHead>
                <TableHead className="text-right text-xs font-semibold text-muted-foreground py-4 px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {filteredLearners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-20 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center space-y-4">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <Users className="w-8 h-8 text-slate-500" />
                      </div>
                      <p>No learners found.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredLearners.map((learner) => (
                  <TableRow key={learner.id} className="hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 text-xs font-semibold border">
                          {learner.fullName?.[0] ?? '?'}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-900">{learner.fullName}</span>
                          <span className="text-xs text-muted-foreground">{learner.email || learner.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600 py-4">
                      {learner.currentModule || '—'}
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="flex items-center gap-3 w-32">
                        <div className="h-1.5 bg-slate-100 flex-1 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary rounded-full transition-all" 
                            style={{ width: `${learner.progress}%` }} 
                          />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">{learner.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border bg-white">
                        <span className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          learner.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'
                        )} />
                        <span className="text-[11px] font-medium text-slate-600 capitalize">
                          {learner.status}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground py-4">
                      {learner.lastActive ? formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true }) : 'Never'}
                    </TableCell>
                    <TableCell className="text-right py-4 px-6 align-middle">
                      <div className="flex justify-end items-center">
                        <Link 
                          href={`/teacher/learners/${learner.id}`}
                          className={cn(
                            "inline-flex items-center justify-center whitespace-nowrap",
                            "h-7 px-2.5 rounded-[min(var(--radius-md),12px)] text-[0.8rem] font-medium",
                            "text-muted-foreground hover:bg-muted hover:text-primary transition-colors"
                          )}
                        >
                          Manage <ChevronRight className="w-4 h-4 ml-1" />
                        </Link>
                      </div>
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
