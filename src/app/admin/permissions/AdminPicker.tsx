'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function AdminPicker({ admins, selectedId }: {
  admins: { id: string; full_name: string | null; email: string }[]
  selectedId: string | null
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const visible = admins.filter(admin =>
    !needle || (admin.full_name || '').toLowerCase().includes(needle) || admin.email.toLowerCase().includes(needle))

  return (
    <nav aria-label="Admins" className="rounded-2xl border bg-white p-3 shadow-sm lg:sticky lg:top-20">
      <div className="relative mb-2">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
        <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search Admins" className="pl-9" aria-label="Search Admins" />
      </div>
      <ul className="max-h-[60vh] overflow-y-auto space-y-1">
        {visible.map(admin => (
          <li key={admin.id}>
            <Link href={`/admin/permissions?admin=${admin.id}`} aria-current={admin.id === selectedId ? 'page' : undefined}
              className={cn('block rounded-lg px-3 py-2 text-sm hover:bg-slate-50',
                admin.id === selectedId && 'bg-indigo-50 text-indigo-900 font-semibold')}>
              <span className="block truncate">{admin.full_name || 'Unnamed Admin'}</span>
              <span className="block truncate text-xs text-slate-500">{admin.email}</span>
            </Link>
          </li>
        ))}
        {visible.length === 0 && <li className="px-3 py-4 text-sm text-slate-500">No Admins match.</li>}
      </ul>
    </nav>
  )
}
