'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { MoreHorizontal, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { deactivateUser, reactivateUser, deleteAccountRecord } from '@/lib/actions/auth.actions'

type Action = 'deactivate' | 'reactivate' | 'delete'

export function AccountActionsButton({ userId, userName, isActive, hasSignedIn }: {
  userId: string
  userName: string
  isActive: boolean
  hasSignedIn: boolean
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState<Action | null>(null)
  const [isPending, startTransition] = useTransition()

  function run(action: Action) {
    startTransition(async () => {
      const result = action === 'deactivate' ? await deactivateUser(userId)
        : action === 'reactivate' ? await reactivateUser(userId)
        : await deleteAccountRecord(userId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(action === 'deactivate' ? 'Account deactivated.'
        : action === 'reactivate' ? 'Account reactivated.' : 'Account record removed.')
      setConfirming(null)
      setOpen(false)
    })
  }

  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)}
        aria-label={`Account actions for ${userName}`} title="Account actions">
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) setConfirming(null) }}>
        <DialogContent className="sm:max-w-md rounded-2xl shadow-overlay">
          <DialogHeader>
            <DialogTitle>Account actions</DialogTitle>
            <DialogDescription>{userName}</DialogDescription>
          </DialogHeader>
          {confirming ? (
            <div className="space-y-4 text-sm">
              <p>{confirming === 'delete'
                ? hasSignedIn ? 'Remove this Non-Active account from member management? They will remain unable to access the app. Past attendance and progress stay in reports.' : 'Delete this account record? Unused accounts without history are permanently deleted. Accounts with history keep their reporting records.'
                : confirming === 'deactivate'
                  ? 'Deactivate this account? They will lose access until reactivated from Non-Active.'
                  : 'Reactivate this account and restore their access?'}</p>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setConfirming(null)} disabled={isPending}>Back</Button>
                <Button variant={confirming === 'delete' ? 'destructive' : 'default'}
                  onClick={() => run(confirming)} disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                  {confirming === 'delete' ? 'Delete record' : confirming === 'deactivate' ? 'Deactivate' : 'Reactivate'}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-3">
              <Button variant="outline" className="w-full justify-start" onClick={() => setConfirming(isActive ? 'deactivate' : 'reactivate')}>
                {isActive ? 'Deactivate account' : 'Reactivate account'}
              </Button>
              <Button variant="outline" className="w-full justify-start text-destructive hover:text-destructive"
                disabled={hasSignedIn && isActive} onClick={() => setConfirming('delete')}>
                Delete record
              </Button>
              <p className="text-xs text-muted-foreground">
                {hasSignedIn && isActive ? 'Deactivate this member before deleting their record.'
                  : hasSignedIn ? 'Past attendance and progress will remain in reports.'
                    : 'Unused accounts without history are permanently deleted.'}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
