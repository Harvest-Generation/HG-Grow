'use client'

import { roleHome } from '@/lib/auth/roles'
import { safeReturnTo } from '@/lib/auth/return-to'

import React, { useState, useTransition, Suspense } from 'react'
import { toast } from 'sonner'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, ArrowRight, ChevronLeft } from 'lucide-react'
import { OtpInput } from '@/components/auth/OtpInput'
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

  const inputClass = 'h-12 rounded-[12px] border-slate-300 bg-white px-4 text-base shadow-none focus-visible:border-slate-900 focus-visible:ring-slate-900/10'
  const buttonClass = 'w-full h-12 rounded-[12px] bg-slate-900 hover:bg-slate-800 text-white font-semibold text-base disabled:opacity-50'
  const labelClass = 'block text-sm font-medium text-slate-700'

  return (
    <div className="w-full mx-auto">
      <div className="bg-white rounded-[20px] border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {step === 'name' ? 'Finish setting up' : step === 'verify' ? 'Check your email' : 'Sign in'}
          </h2>
          <p className="text-slate-500 text-sm mt-1.5">
            {step === 'name' && 'Add your name so your class leaders know who you are.'}
            {step === 'email' && "We'll email you a 6-digit code. No password needed."}
            {step === 'verify' && <>Enter the 6-digit code sent to <span className="font-medium text-slate-900 break-all">{email}</span></>}
          </p>
        </div>

        <div className="space-y-5">
          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-[12px] px-4 py-3">
              {error}
            </p>
          )}

          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} noValidate className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className={labelClass}>Email address</label>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoFocus
                  disabled={isPending}
                  className={inputClass}
                />
              </div>
              <Button type="submit" disabled={isPending} className={buttonClass}>
                {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {isPending ? 'Sending code…' : 'Continue'} {!isPending && <ArrowRight className="w-4 h-4 ml-2" />}
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifySubmit} className="space-y-5">
              <OtpInput value={code} onChange={setCode} disabled={isPending} autoFocus />

              <Button type="submit" disabled={isPending || code.length !== 6} className={buttonClass}>
                {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {isPending ? 'Verifying…' : 'Verify and sign in'}
              </Button>

              <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email')
                    setCode('')
                  }}
                  className="inline-flex items-center py-1 text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Different email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={countdown > 0 || isPending}
                  className="py-1 font-medium text-slate-900 hover:underline underline-offset-4 disabled:text-slate-400 disabled:no-underline"
                >
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 'name' && (
            <form onSubmit={handleNameSubmit} noValidate className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="login-name" className={labelClass}>Full name</label>
                <Input
                  id="login-name"
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  autoFocus
                  disabled={isPending}
                  className={inputClass}
                />
              </div>
              <Button type="submit" disabled={isPending || name.trim().length < 2} className={buttonClass}>
                {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {isPending ? 'Saving…' : 'Continue'} {!isPending && <ArrowRight className="w-4 h-4 ml-2" />}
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
