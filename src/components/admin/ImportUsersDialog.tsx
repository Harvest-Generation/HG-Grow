'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { FileUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { importUsersFromCsv, type ImportRowResult } from '@/lib/actions/auth.actions'

const STATUS_STYLES: Record<ImportRowResult['status'], string> = {
  created: 'text-emerald-700', exists: 'text-slate-500', duplicate: 'text-slate-500',
  invalid: 'text-rose-700', forbidden: 'text-rose-700', failed: 'text-rose-700',
}

export function ImportUsersDialog({ canManageAdmins }: { canManageAdmins: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [csv, setCsv] = useState('')
  const [sendInvite, setSendInvite] = useState(true)
  const [summary, setSummary] = useState<{ created: number; rows: ImportRowResult[] } | null>(null)
  const [isPending, startTransition] = useTransition()

  async function loadFile(file: File | undefined) {
    if (!file) return
    if (file.size > 200_000) return void toast.error('CSV is too large (200 KB maximum).')
    setCsv(await file.text())
    setSummary(null)
  }

  function submit() {
    startTransition(async () => {
      const result = await importUsersFromCsv(csv, sendInvite)
      if (!result.success) return void toast.error(result.error)
      setSummary(result.data)
      toast.success(`${result.data.created} account(s) created.`)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) { setSummary(null); setCsv('') } }}>
      <DialogTrigger render={<Button variant="outline" className="flex items-center gap-2 h-11 px-4"><FileUp className="w-4 h-4" />Import CSV</Button>} />
      <DialogContent className="sm:max-w-2xl rounded-2xl shadow-overlay">
        <DialogHeader>
          <DialogTitle>Import accounts from CSV</DialogTitle>
          <DialogDescription>
            Columns: <code>email</code>, <code>full_name</code>{canManageAdmins ? <>, optional <code>role</code> (learner, admin, super_admin)</> : <> (Learner accounts only)</>}.
            Up to 200 rows. No passwords are created or sent; people sign in with an emailed code.
          </DialogDescription>
        </DialogHeader>

        {!summary ? (
          <div className="space-y-4">
            <input type="file" accept=".csv,text/csv" onChange={event => loadFile(event.target.files?.[0])}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-white file:px-3 file:py-1.5" aria-label="CSV file" />
            <textarea value={csv} onChange={event => { setCsv(event.target.value); setSummary(null) }} rows={8}
              placeholder={'email,full_name,role\njohn@example.com,John Tan,learner'} aria-label="CSV contents"
              className="w-full rounded-lg border p-3 font-mono text-xs" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4" checked={sendInvite} onChange={event => setSendInvite(event.target.checked)} />
              Email each new account a sign-in invitation
            </label>
            <div className="flex justify-end">
              <Button onClick={submit} disabled={isPending || !csv.trim()}>
                {isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Validate and import
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-semibold">{summary.created} created · {summary.rows.length - summary.created} not created</p>
            <div className="max-h-80 overflow-x-auto overflow-y-auto rounded-lg border">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Result</th></tr></thead>
                <tbody className="divide-y">
                  {summary.rows.map(row => (
                    <tr key={`${row.line}-${row.email}`}>
                      <td className="px-3 py-2 tabular-nums">{row.line}</td>
                      <td className="px-3 py-2">{row.email || '—'}</td>
                      <td className={`px-3 py-2 font-medium ${STATUS_STYLES[row.status]}`}>{row.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSummary(null)}>Import more</Button>
              <Button onClick={() => setOpen(false)}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
