'use client'

import React, { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { updateProfileName } from '@/lib/actions/auth.actions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

export function WelcomeDialog() {
  const [name, setName] = useState('')
  const [isPending, startTransition] = useTransition()
  const [isOpen, setIsOpen] = useState(true)

  if (!isOpen) return null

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
      setIsOpen(false)
    })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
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
                className="h-12 bg-slate-50 border-slate-200"
              />
            </div>
            
            <Button 
              type="submit" 
              disabled={isPending || name.trim().length < 2}
              className="w-full h-12 text-base font-semibold bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl"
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
