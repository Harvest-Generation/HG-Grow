'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { Search, Users } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { RoleSelector } from '@/components/admin/RoleSelector'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { UserRole } from '@/lib/types/app.types'
import Link from 'next/link'

interface User {
  id: string
  email: string
  full_name: string | null
  role: string
  is_active: boolean
  created_at: string
  teacher_assignments: any[]
}

interface UserManagementTableProps {
  initialUsers: User[]
}

export function UserManagementTable({ initialUsers }: UserManagementTableProps) {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')

  const filteredUsers = initialUsers.filter(user => {
    const matchesSearch = 
      (user.full_name?.toLowerCase().includes(search.toLowerCase())) ||
      (user.email.toLowerCase().includes(search.toLowerCase()))
    
    const matchesRole = roleFilter === 'all' || user.role === roleFilter

    return matchesSearch && matchesRole
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-blue-600 transition-colors" />
          <Input 
            placeholder="Search by Name or Email..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 h-12 w-full lg:w-[450px] rounded-md text-base shadow-sm border-slate-200 focus-visible:ring-blue-500 transition-all" 
          />
        </div>
        <div className="w-full md:w-[220px]">
          <Select value={roleFilter} onValueChange={(val) => setRoleFilter(val || 'all')}>
            <SelectTrigger className="h-12 px-4 rounded-md text-base font-medium shadow-sm border-slate-200 bg-white hover:bg-slate-50 transition-colors focus:ring-blue-500 capitalize">
              <SelectValue placeholder="Filter by Role" />
            </SelectTrigger>
            <SelectContent className="rounded-md border-slate-200 shadow-lg">
              <SelectItem value="all" className="py-2.5 cursor-pointer hover:bg-slate-50">All Roles</SelectItem>
              <SelectItem value="admin" className="py-2.5 cursor-pointer hover:bg-slate-50">Admin</SelectItem>
              <SelectItem value="teacher" className="py-2.5 cursor-pointer hover:bg-slate-50">Teacher</SelectItem>
              <SelectItem value="learner" className="py-2.5 cursor-pointer hover:bg-slate-50">Learner</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!filteredUsers || filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border rounded-xl shadow-sm">
          <div className="p-4 bg-slate-50 rounded-full mb-4">
            <Users className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-medium text-slate-700">No users found</p>
          <p className="text-sm text-slate-500 mt-1">Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Name</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Email</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Role</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Teacher</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Status</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user: any) => {
                  const activeAssignment = user.teacher_assignments?.find((a: any) => a.is_active)
                  const teacherName = activeAssignment?.teacher?.full_name

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <Link href={`/admin/users/${user.id}`} className="font-medium text-slate-900 hover:text-blue-600 transition-colors">
                          {user.full_name || '—'}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">{user.email}</td>
                      <td className="px-6 py-4">
                        <RoleSelector userId={user.id} currentRole={user.role as UserRole} />
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {user.role === 'learner' ? (teacherName || 'None') : '—'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border bg-white">
                          <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          <span className="text-[11px] font-medium text-slate-600">{user.is_active ? 'Active' : 'Inactive'}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {format(new Date(user.created_at), 'd MMM yyyy')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
