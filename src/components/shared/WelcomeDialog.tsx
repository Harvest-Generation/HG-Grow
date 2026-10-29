'use client'

import React, { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { updateProfileName } from '@/lib/actions/auth.actions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

export function WelcomeDialog() {
  const [name, setName] = useState('')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    
    if (name.trim().length < 2) {
      toast.error('Please enter your full name')
      return
    }

    startTransition(async () => {
      const result = await updateProfileName(name)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      
      toast.success('Welcome to Harvest Generation!')
      router.refresh()
    })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-foreground/40 backdrop-blur-sm">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-overlay overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Welcome to Harvest Generation!</h2>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              We&apos;re so glad you&apos;re here. To journey with us, please enter your full name before continuing.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-semibold text-slate-700">
                Full Name
              </label>
              <Input
                id="name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Ryan Foo"
                autoComplete="name"
                autoFocus
                disabled={isPending}
                className="h-11 rounded-lg bg-slate-50 border-border"
              />
            </div>
            
            <Button 
              type="submit" 
              disabled={isPending || name.trim().length < 2}
              className="w-full h-11 text-base font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {isPending ? 'Saving...' : 'Save & Continue'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
