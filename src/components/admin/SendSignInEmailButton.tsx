'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { sendSignInEmail } from '@/lib/actions/auth.actions'

export function SendSignInEmailButton({ userId, userName }: { userId: string; userName: string }) {
  const [isPending, startTransition] = useTransition()
  return (
    <Button variant="ghost" size="icon" disabled={isPending} aria-label={`Send sign-in email to ${userName}`} title="Send sign-in email"
      onClick={() => startTransition(async () => {
        const result = await sendSignInEmail(userId)
        if (result.success) toast.success(`Sign-in email sent to ${userName}.`)
        else toast.error(result.error)
      })}>
      <Mail className="w-4 h-4" aria-hidden="true" />
    </Button>
  )
}
