'use client'

import { ROLE_LABELS } from '@/lib/auth/roles'
import { useState } from 'react'
import { formatInAppZone } from '@/lib/datetime'
import { Search, Users } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { RoleSelector } from '@/components/admin/RoleSelector'
import { DeleteUserButton } from '@/components/admin/DeleteUserButton'
import { SendSignInEmailButton } from '@/components/admin/SendSignInEmailButton'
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
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="group relative w-full min-w-0 flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Search by Name or Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-lg pl-11 text-base border-border focus-visible:ring-primary/30 transition-colors"
          />
        </div>
        <div className="w-full md:w-[220px]">
          <Select value={roleFilter} onValueChange={(val) => setRoleFilter(val || 'all')}>
            <SelectTrigger className="h-11 px-4 rounded-lg border-border bg-white text-base font-medium transition-colors focus:ring-primary/30 w-full">
              <SelectValue>{(value: string | null) => value === 'all' ? 'All Roles' : ROLE_LABELS[value as UserRole] ?? 'Filter by Role'}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-border shadow-overlay p-1.5">
              <SelectItem value="all" className="cursor-pointer">All Roles</SelectItem>
              <SelectItem value="super_admin" className="cursor-pointer">Super Admin</SelectItem>
              <SelectItem value="admin" className="cursor-pointer">Admin</SelectItem>
              <SelectItem value="user" className="cursor-pointer">Learner</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!filteredUsers || filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-white border rounded-xl">
          <div className="hidden">
            <Users className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-semibold text-slate-700">No users found</p>
          <p className="text-sm text-slate-500 mt-1">Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[1020px] w-full text-left text-sm leading-6">
              <thead className="bg-muted/30 border-b">
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Name</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Email</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Role</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Status</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Joined</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user: any) => {

                  return (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="min-w-[12rem] px-4 py-3">
                        {canManageAdmins ? <Link
                          href={`/admin/users/${user.id}`}
                          className="font-semibold text-slate-900 text-sm hover:text-primary hover:underline transition-colors block text-left"
                        >
                          {user.full_name || '—'}
                        </Link> : <span className="font-semibold text-sm">{user.full_name || '—'}</span>}
                      </td>
                      <td className="min-w-[14rem] px-4 py-3 text-sm text-slate-600">{user.email}</td>
                      <td className="min-w-[9rem] px-4 py-3">
                        {canManageAdmins ? <RoleSelector userId={user.id} currentRole={user.role as UserRole} /> : ROLE_LABELS[user.role as UserRole]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 ${user.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-muted text-muted-foreground'}`}>
                          <span className={`w-2 h-2 rounded-full ${user.is_active ? 'bg-emerald-600' : 'bg-slate-500'}`} />
                          <span className="text-xs font-medium">{user.is_active ? 'Active' : 'Inactive'}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                        {formatInAppZone(user.created_at, 'd MMM yyyy')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {(canManageAdmins || user.role === 'user') && user.is_active && <SendSignInEmailButton userId={user.id} userName={user.full_name || user.email} />}
                          {(canManageAdmins || user.role === 'user') && <DeleteUserButton userId={user.id} userName={user.full_name || user.email} />}
                        </div>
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
