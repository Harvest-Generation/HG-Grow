'use client'

import { roleHome } from '@/lib/auth/roles'
import { safeReturnTo } from '@/lib/auth/return-to'

import React, { useState, useTransition, Suspense } from 'react'
import { toast } from 'sonner'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, KeyRound, ArrowRight, ChevronLeft, UserCircle } from 'lucide-react'
import { sendAuthOTP, verifyAuthOTP, updateProfileName } from '@/lib/actions/auth.actions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

type LoginStep = 'email' | 'verify' | 'name'

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnTo = safeReturnTo(searchParams.get('returnTo'))
  const viewParam = searchParams.get('view')
  
  const [step, setStep] = useState<LoginStep>(viewParam === 'name' ? 'name' : 'email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [userRole, setUserRole] = useState('user')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  
  const [lastEmailSent, setLastEmailSent] = useState('')
  const [countdown, setCountdown] = React.useState(0)

  React.useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }

    if (countdown > 0 && email === lastEmailSent) {
      setError(`Please wait ${countdown}s before requesting a new code.`)
      return
    }
    
    startTransition(async () => {
      const result = await sendAuthOTP(email, 'otp', returnTo || undefined)
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      
      if (result.data?.waitSeconds) {
        toast.info('Code already sent recently. Please check your email.')
        setCountdown(result.data.waitSeconds)
      } else {
        setCountdown(60)
      }
      
      setLastEmailSent(email)
      setStep('verify')
    })
  }

  function handleResend() {
    if (countdown > 0) return
    setError('')
    startTransition(async () => {
      const result = await sendAuthOTP(email, 'otp', returnTo || undefined)
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      
      if (result.data?.waitSeconds) {
        toast.info('Code already sent recently. Please check your email.')
        setCountdown(result.data.waitSeconds)
      } else {
        toast.success('New code sent!')
        setCountdown(60)
      }
      
      setLastEmailSent(email)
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
      setUserRole(result.data?.role ?? 'user')
      
      if (result.data?.needsName) {
        setStep('name')
      } else {
        router.push(returnTo || roleHome(result.data?.role ?? 'user'))
      }
    })
  }

  function handleNameSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name || name.trim().length < 2) {
      setError('Please enter a valid name.')
      return
    }

    startTransition(async () => {
      const result = await updateProfileName(name)
      if (!result.success) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      
      toast.success('Profile updated!')
      router.push(returnTo || roleHome(userRole))
    })
  }

  return (
    <div className="w-full relative z-10 mx-auto">
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden transition-all duration-500 p-10 relative">
        {/* Header */}
        <div className="text-center mb-8 relative z-10">
          <div className="flex justify-center mb-6">
            <div className="relative w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center p-1">
              <Image src="/hg-logo.png" alt="Harvest Generation" fill sizes="64px" className="object-cover rounded-xl grayscale opacity-90" />
            </div>
          </div>
          <h1 className="text-3xl font-bold tracking-tighter text-slate-900">
            {step === 'name' ? 'Welcome to Harvest' : 'Welcome back.'}
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-3 tracking-tight">
            {step === 'name' ? 'Please complete your profile to continue.' : 'Sign in securely without a password.'}
          </p>
        </div>

        {/* Form Content */}
        <div className="space-y-6 relative z-10">
          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-center font-bold tracking-wide animate-in fade-in zoom-in duration-300">
              {error}
            </p>
          )}

          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} noValidate className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="space-y-2">
                <label className="block text-sm font-bold tracking-tight text-slate-900 ml-1">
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
                  className="h-14 px-6 rounded-full border-slate-200 bg-slate-50 text-base font-medium focus-visible:ring-slate-900/10 focus-visible:border-slate-400 transition-colors shadow-none"
                />
              </div>
              <Button
                type="submit"
                disabled={isPending}
                className="w-full h-14 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-base transition-all duration-300 hover:scale-[1.02] disabled:hover:scale-100 disabled:opacity-50"
              >
                {isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
                {isPending ? 'Sending...' : 'Continue'} <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifySubmit} className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="text-center space-y-3 mb-6">
                <div className="w-14 h-14 bg-slate-50 text-slate-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
                  <KeyRound className="w-6 h-6" />
                </div>
                <p className="text-sm text-slate-500 font-medium tracking-tight">
                  We sent a secure code to <br/>
                  <strong className="text-slate-900 mt-1 inline-block">{email}</strong>
                </p>
              </div>

              <div className="space-y-2">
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
                  className="h-16 text-center text-3xl tracking-[0.4em] font-extrabold rounded-2xl border-slate-200 bg-slate-50 focus-visible:ring-slate-900/10 focus-visible:border-slate-400 transition-colors shadow-none"
                />
              </div>

              <Button
                type="submit"
                disabled={isPending || code.length !== 6}
                className="w-full h-14 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-base transition-all duration-300 hover:scale-[1.02] disabled:hover:scale-100 disabled:opacity-50"
              >
                {isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
                {isPending ? 'Verifying...' : 'Verify Code'}
              </Button>
              
              <div className="text-center pt-2 flex flex-col items-center gap-4">
                <button 
                  type="button" 
                  onClick={handleResend} 
                  disabled={countdown > 0 || isPending}
                  className="text-sm font-semibold tracking-tight text-slate-600 hover:text-slate-900 transition-colors disabled:opacity-50 disabled:hover:text-slate-600"
                >
                  {countdown > 0 ? `Resend Code in ${countdown}s` : 'Resend Code'}
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    setStep('email')
                    setCode('')
                  }} 
                  className="text-sm font-semibold tracking-tight text-slate-400 hover:text-slate-900 transition-colors inline-flex items-center"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Use a different email
                </button>
              </div>
            </form>
          )}

          {step === 'name' && (
            <form onSubmit={handleNameSubmit} noValidate className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="text-center space-y-3 mb-6">
                <div className="w-14 h-14 bg-slate-50 text-slate-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
                  <UserCircle className="w-6 h-6" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-bold tracking-tight text-slate-900 ml-1">
                  Full Name
                </label>
                <Input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="John Doe"
                  autoComplete="name"
                  autoFocus
                  disabled={isPending}
                  className="h-14 px-6 rounded-full border-slate-200 bg-slate-50 text-base font-medium focus-visible:ring-slate-900/10 focus-visible:border-slate-400 transition-colors shadow-none"
                />
              </div>
              <Button
                type="submit"
                disabled={isPending || name.trim().length < 2}
                className="w-full h-14 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-base transition-all duration-300 hover:scale-[1.02] disabled:hover:scale-100 disabled:opacity-50"
              >
                {isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
                {isPending ? 'Saving...' : 'Finish Setup'} <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="w-full relative z-10 mx-auto flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}
