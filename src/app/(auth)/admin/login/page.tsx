'use client'

import { roleHome } from '@/lib/auth/roles'

import React, { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Loader2, ArrowRight, ShieldCheck } from 'lucide-react'
import { signInWithPassword } from '@/lib/actions/auth.actions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export default function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    
    if (!email || !password) {
      setError('Please enter both email and password.')
      return
    }
    
    startTransition(async () => {
      const result = await signInWithPassword(email, password)
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      
      toast.success('Admin signed in successfully')
      window.location.href = roleHome(result.data?.role ?? 'user')
    })
  }

  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 items-center justify-center p-4">
      <div className="w-full max-w-[400px]">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl shadow-inner">
              <ShieldCheck className="w-8 h-8 text-zinc-300" />
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Superadmin Access
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Restricted access portal for system administrators.
          </p>
        </div>

        {/* Card */}
        <div className="bg-zinc-900 border border-zinc-800 shadow-2xl rounded-xl p-6 md:p-8">
          {error && (
            <div className="mb-5 p-3 rounded-md bg-red-950/50 border border-red-900/50 text-sm text-red-400 font-medium text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-300" htmlFor="email">
                Admin Email
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@harvestgen.org"
                autoComplete="email"
                autoFocus
                disabled={isPending}
                className="h-11 rounded-lg border-zinc-800 bg-zinc-950 text-white placeholder:text-zinc-600 focus-visible:ring-zinc-700"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-300" htmlFor="password">
                Password
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                disabled={isPending}
                className="h-11 rounded-lg border-zinc-800 bg-zinc-950 text-white placeholder:text-zinc-600 focus-visible:ring-zinc-700"
              />
            </div>

            <Button
              type="submit"
              disabled={isPending || !email || !password}
              className="w-full h-11 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold shadow-sm mt-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {isPending ? 'Authenticating...' : 'Secure Login'} 
              {!isPending && <ArrowRight className="w-4 h-4 ml-2 opacity-70" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
