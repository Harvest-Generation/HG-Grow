'use client'

import { ROLE_LABELS } from '@/lib/auth/roles'
import { useState } from 'react'
import { format } from 'date-fns'
import { Search, Users } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { RoleSelector } from '@/components/admin/RoleSelector'
import { DeleteUserButton } from '@/components/admin/DeleteUserButton'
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
  canManageAdmins?: boolean
  initialUsers: User[]
}

export function UserManagementTable({ initialUsers, canManageAdmins = false }: UserManagementTableProps) {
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
            <SelectTrigger className="glass-panel h-12 px-4 rounded-xl text-base font-medium shadow-sm border-slate-200 hover:shadow-md transition-all focus:ring-blue-500 capitalize w-full">
              <SelectValue placeholder="Filter by Role" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-200 shadow-premium p-1.5">
              <SelectItem value="all" className="cursor-pointer">All Roles</SelectItem>
              <SelectItem value="super_admin" className="cursor-pointer">Super Admin</SelectItem>
              <SelectItem value="admin" className="cursor-pointer">Admin</SelectItem>
              <SelectItem value="user" className="cursor-pointer">Learner</SelectItem>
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
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Teacher</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-5 text-xs font-semibold text-slate-600 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user: any) => {
                  const activeAssignment = user.teacher_assignments?.find((a: any) => a.is_active)
                  const teacherName = activeAssignment?.teacher?.full_name

                  return (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-5">
                        {canManageAdmins ? <Link
                          href={`/admin/users/${user.id}`} 
                          className="font-semibold text-slate-900 text-sm hover:text-blue-600 hover:underline transition-colors block text-left"
                        >
                          {user.full_name || '—'}
                        </Link> : <span className="font-semibold text-sm">{user.full_name || '—'}</span>}
                      </td>
                      <td className="px-6 py-5 text-sm text-slate-500">{user.email}</td>
                      <td className="px-6 py-5">
                        {canManageAdmins ? <RoleSelector userId={user.id} currentRole={user.role as UserRole} /> : ROLE_LABELS[user.role as UserRole]}
                      </td>
                      <td className="px-6 py-5 text-sm font-medium text-slate-700">
                        {(user.role === 'user' || user.role === 'admin') ? (teacherName || <span className="text-slate-400 italic font-normal">None</span>) : '—'}
                      </td>
                      <td className="px-6 py-5">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border bg-white shadow-sm">
                          <span className={`w-2 h-2 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          <span className="text-xs font-semibold text-slate-700">{user.is_active ? 'Active' : 'Inactive'}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-sm font-medium text-slate-600">
                        {format(new Date(user.created_at), 'd MMM yyyy')}
                      </td>
                      <td className="px-6 py-5 text-right">
                        {(canManageAdmins || user.role === 'user') && <DeleteUserButton userId={user.id} userName={user.full_name || user.email} />}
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
