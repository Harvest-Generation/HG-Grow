'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { useSearchParams } from 'next/navigation'
import { BookOpen, Loader2, LogIn, Eye, EyeOff, UserPlus, CheckCircle } from 'lucide-react'
import { signInWithPassword, signUpWithPassword } from '@/lib/actions/auth.actions'

function LoginForm() {
  const searchParams = useSearchParams()
  const [isSignUp, setIsSignUp] = useState(searchParams.get('view') === 'signUp')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSuccessPopup, setShowSuccessPopup] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!email || !password || (isSignUp && !fullName)) {
      setError('Please fill in all fields.')
      return
    }

    setIsLoading(true)
    try {
      if (isSignUp) {
        const result = await signUpWithPassword({ email, password, fullName })
        if (!result.success) {
          setError(result.error)
          toast.error(result.error)
        } else {
          setShowSuccessPopup(true)
        }
      } else {
        const result = await signInWithPassword(email, password)
        if (!result.success) {
          setError(result.error)
          toast.error(result.error)
        } else {
          toast.success('Signed in!')
          const role = result.data.role
          // Hard navigate to flush auth state
          window.location.href = `/${role}`
        }
      }
    } catch {
      setError('An unexpected error occurred.')
    } finally {
      setIsLoading(false)
    }
  }

  if (showSuccessPopup) {
    return (
      <div className="w-full max-w-md relative z-10 mx-auto mt-20 md:mt-32">
        <div className="glass-panel rounded-[2.5rem] p-8 md:p-12 text-center shadow-2xl">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center animate-bounce">
              <CheckCircle className="w-8 h-8" strokeWidth={3} />
            </div>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-800 mb-4 tracking-tight">Account Created!</h2>
          <p className="text-slate-500 mb-8 font-medium">
            Your account has been successfully created. You can now sign in to access your portal.
          </p>
          <button
            onClick={() => window.location.href = '/login'}
            className="w-full h-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all shadow-md"
          >
            Continue to Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md relative z-10 mx-auto mt-20 md:mt-32">
      <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-cyan-500/20 blur-3xl -z-10 rounded-full" />
      <div className="glass-panel rounded-[2.5rem] overflow-hidden transition-all duration-500 hover:shadow-2xl hover:border-white/60">
        <div className="h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-emerald-500 w-full" />

        <div className="p-8 pt-10">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-5">
              <div className="p-4 bg-white/80 backdrop-blur-sm border border-blue-100/50 rounded-full shadow-sm">
                <BookOpen className="w-8 h-8 text-blue-600" />
              </div>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 bg-clip-text text-transparent bg-gradient-to-br from-slate-900 to-slate-600">
              {isSignUp ? 'Join Harvest Generation' : 'Welcome back'}
            </h1>
            <p className="text-slate-500 font-medium text-sm mt-2">
              {isSignUp ? 'Sign up to access the portal.' : 'Sign in to access the portal.'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {isSignUp && (
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="John Doe"
                  disabled={isLoading}
                  autoComplete="name"
                  className="w-full h-12 px-5 rounded-full border border-slate-200/60 bg-white/50 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all disabled:opacity-50 shadow-sm"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 ml-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isLoading}
                autoComplete="email"
                className="w-full h-12 px-5 rounded-full border border-slate-200/60 bg-white/50 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all disabled:opacity-50 shadow-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 ml-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={isLoading}
                  autoComplete="current-password"
                  className="w-full h-12 px-5 pr-11 rounded-full border border-slate-200/60 bg-white/50 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all disabled:opacity-50 shadow-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  tabIndex={-1}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-4">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold tracking-wide text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed transform active:scale-[0.98]"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  isSignUp ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />
                )}
                {isLoading ? (isSignUp ? 'Creating account...' : 'Signing in...') : (isSignUp ? 'Sign Up' : 'Sign In')}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-slate-50/50 backdrop-blur-md border-t border-slate-200/50 px-8 py-5 text-center">
          <p className="text-sm font-medium text-slate-600">
            {isSignUp ? 'Already have an account?' : 'Don\'t have an account?'}
            <button
              onClick={() => {
                setIsSignUp(!isSignUp)
                setError('')
              }}
              className="ml-2 font-bold text-blue-600 hover:text-blue-500 transition-colors"
            >
              {isSignUp ? 'Sign In' : 'Sign Up'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin text-slate-400" /></div>}>
      <LoginForm />
    </React.Suspense>
  )
}

