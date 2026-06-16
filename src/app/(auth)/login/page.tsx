'use client'

import React, { useState, useTransition } from 'react'
import { toast } from 'sonner'
import Image from 'next/image'
import { Loader2, KeyRound, ArrowRight, ChevronLeft } from 'lucide-react'
import { sendAuthOTP, verifyAuthOTP } from '@/lib/actions/auth.actions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

type LoginStep = 'email' | 'verify'

export default function LoginPage() {
  const [step, setStep] = useState<LoginStep>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }
    
    startTransition(async () => {
      const result = await sendAuthOTP(email, 'otp')
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      
      setStep('verify')
    })
  }

  function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!code || code.length !== 6) {
      setError('Please enter a 6-digit code.')
      return
    }

    startTransition(async () => {
      const result = await verifyAuthOTP({ email, code })
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }

      toast.success('Signed in successfully!')
      window.location.href = `/${result.data?.role ?? ''}`
    })
  }

  return (
    <div className="w-full relative z-10 mx-auto">
      <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-cyan-500/20 blur-3xl -z-10 rounded-full" />
      <div className="glass-panel rounded-[2.5rem] overflow-hidden transition-all duration-500 hover:shadow-2xl hover:border-white/60 bg-white/80 backdrop-blur-xl border border-white/50 shadow-xl">
        <div className="h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-emerald-500 w-full" />

        <div className="p-8 pt-10">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-5">
              <div className="relative w-16 h-16 drop-shadow-md">
                <Image src="/hg-logo.png" alt="Harvest Generation" fill sizes="64px" className="object-cover rounded-2xl" />
              </div>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 bg-clip-text text-transparent bg-gradient-to-br from-slate-900 to-slate-600">
              Welcome to Harvest
            </h1>
            <p className="text-slate-500 font-medium text-sm mt-2">
              Sign in securely without a password.
            </p>
          </div>

          {/* Form Content */}
          <div className="space-y-5">
            {error && (
              <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-center font-medium animate-in fade-in zoom-in duration-300">
                {error}
              </p>
            )}

            {step === 'email' && (
              <form onSubmit={handleEmailSubmit} noValidate className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700 ml-1">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus
                    disabled={isPending}
                    className="h-12 px-5 rounded-full border-slate-200/60 bg-slate-50 text-base focus-visible:ring-blue-500/50 shadow-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="w-full h-12 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 font-bold shadow-md shadow-blue-500/20 disabled:opacity-60"
                >
                  {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {isPending ? 'Sending...' : 'Continue'} <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </form>
            )}

            {step === 'verify' && (
              <form onSubmit={handleVerifySubmit} className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="text-center space-y-2 mb-6">
                  <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <p className="text-sm text-slate-600 font-medium">
                    We sent a secure code to <br/>
                    <strong className="text-slate-900">{email}</strong>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={code}
                    onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    autoComplete="one-time-code"
                    autoFocus
                    disabled={isPending}
                    className="h-14 text-center text-2xl tracking-[0.5em] font-bold rounded-xl border-slate-200/60 bg-slate-50 focus-visible:ring-blue-500/50 shadow-inner"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isPending || code.length !== 6}
                  className="w-full h-12 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 font-bold shadow-md shadow-blue-500/20 disabled:opacity-60"
                >
                  {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {isPending ? 'Verifying...' : 'Verify Code'}
                </Button>
                
                <div className="text-center">
                  <button 
                    type="button" 
                    onClick={() => {
                      setStep('email')
                      setCode('')
                    }} 
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors inline-flex items-center"
                  >
                    <ChevronLeft className="w-3 h-3 mr-1" /> Use a different email
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
      
      {/* Admin Access Link */}
      <div className="mt-6 text-center">
        <a 
          href="/admin/login" 
          className="text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors uppercase tracking-widest"
        >
          System Administrator
        </a>
      </div>
    </div>
  )
}
