'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { updateUserRole } from '@/lib/actions/auth.actions'
import type { UserRole } from '@/lib/types/app.types'

interface RoleSelectorProps {
  userId: string
  currentRole: UserRole
}

export function RoleSelector({ userId, currentRole }: RoleSelectorProps) {
  const [isPending, startTransition] = useTransition()
  const [optimisticRole, setOptimisticRole] = useState<UserRole>(currentRole)

  function onRoleChange(value: any) {
    if (!value) return;
    const newRole = value as UserRole;
    if (newRole === currentRole) return

    setOptimisticRole(newRole)
    startTransition(async () => {
      const result = await updateUserRole({ userId, role: newRole })
      if (!result.success) {
        toast.error(result.error)
        setOptimisticRole(currentRole) // Revert on failure
        return
      }
      toast.success('Role updated successfully')
    })
  }

  return (
    <Select value={optimisticRole} onValueChange={onRoleChange} disabled={isPending}>
      <SelectTrigger
        className="w-24 h-7 px-2 text-xs font-medium bg-transparent border-slate-200/60 focus:ring-1 focus:ring-slate-900 outline-none rounded-md border hover:bg-slate-50 capitalize"
      >
        <SelectValue placeholder="Select Role" />
      </SelectTrigger>
      <SelectContent className="bg-white border-slate-200 text-slate-900 rounded-2xl shadow-overlay font-medium text-sm">
        <SelectItem value="user" className="focus:bg-slate-50 focus:text-slate-900 rounded-md cursor-pointer">Learner</SelectItem>
        <SelectItem value="admin" className="focus:bg-slate-50 focus:text-slate-900 rounded-md cursor-pointer">Admin</SelectItem>
        <SelectItem value="super_admin" className="focus:bg-slate-50 focus:text-slate-900 rounded-md cursor-pointer">Super Admin</SelectItem>
      </SelectContent>
    </Select>
  )
}
