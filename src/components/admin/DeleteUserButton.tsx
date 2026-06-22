'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Trash2, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { deleteUser } from '@/lib/actions/auth.actions'

interface DeleteUserButtonProps {
  userId: string
  userName: string
}

export function DeleteUserButton({ userId, userName }: DeleteUserButtonProps) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteUser(userId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      
      toast.success('User deleted successfully')
      setOpen(false)
    })
  }

  return (
    <>
      <Button 
        variant="ghost" 
        size="icon" 
        onClick={() => setOpen(true)}
        className="text-slate-400 hover:text-red-600 hover:bg-red-50"
        title="Delete User"
      >
        <Trash2 className="w-4 h-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-white p-0 overflow-hidden rounded-2xl shadow-xl border-slate-100">
          <div className="p-6 bg-red-50/50 border-b border-red-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900">Delete User</DialogTitle>
              <DialogDescription className="text-slate-600 mt-1">
                Are you sure you want to remove this user?
              </DialogDescription>
            </div>
          </div>
          
          <div className="p-6">
            <p className="text-slate-700">
              This action will mark <span className="font-semibold text-slate-900">{userName}</span> as deleted and deactivate their account. They will no longer be able to log in or access the system.
            </p>
          </div>

          <DialogFooter className="p-6 pt-0 sm:justify-end gap-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setOpen(false)}
              disabled={isPending}
              className="rounded-full font-medium"
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              variant="destructive" 
              onClick={handleDelete}
              disabled={isPending}
              className="rounded-full font-bold bg-red-600 hover:bg-red-700 text-white"
            >
              {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
