'use client'

import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { toast } from 'sonner'
import { requestPasswordReset, updatePassword } from '@/lib/actions/auth.actions'
import { requestResetSchema, updatePasswordSchema, type RequestResetInput, type UpdatePasswordInput } from '@/lib/schemas/auth.schemas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useRouter } from 'next/navigation'

export default function ResetPasswordPage() {
  const [isPending, startTransition] = useTransition()
  const [isEmailSent, setIsEmailSent] = useState(false)
  const [hasToken, setHasToken] = useState(false) // In a real app, you might check if the user is already authenticated or if there's a token in the URL. With SSR PKCE, the callback route exchanges the code for a session, and then the user is logged in.
  const router = useRouter()

  const requestForm = useForm<RequestResetInput>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: {
      email: '',
    },
  })

  const updateForm = useForm<UpdatePasswordInput>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  })

  // To properly handle the "set new password" view, we would normally check if the user is logged in
  // because the email link logs them in. For simplicity, we assume if they arrived here from the email
  // they have an active session, but Next.js middleware might redirect them if we don't handle it.
  // We will provide a way to switch views manually for demonstration if needed, or rely on a query param.
  
  // For this implementation, we will assume they use the request form first.
  // Once they click the email link, they'll be redirected to /reset-password?update=true
  
  if (typeof window !== 'undefined' && window.location.search.includes('update=true') && !hasToken) {
    setHasToken(true)
  }

  function onRequestSubmit(values: RequestResetInput) {
    startTransition(async () => {
      const result = await requestPasswordReset(values)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      setIsEmailSent(true)
    })
  }

  function onUpdateSubmit(values: UpdatePasswordInput) {
    startTransition(async () => {
      const result = await updatePassword(values)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Password updated successfully!')
      router.push('/login')
    })
  }

  if (hasToken) {
    return (
      <Card className="border-slate-200 shadow-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Set new password</CardTitle>
          <CardDescription>
            Enter your new password below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...updateForm}>
            <form onSubmit={updateForm.handleSubmit(onUpdateSubmit)} className="space-y-4">
              <FormField
                control={updateForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New Password</FormLabel>
                    <FormControl>
                      <Input placeholder="••••••••" type="password" disabled={isPending} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={updateForm.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm Password</FormLabel>
                    <FormControl>
                      <Input placeholder="••••••••" type="password" disabled={isPending} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? 'Updating...' : 'Update password'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    )
  }

  if (isEmailSent) {
    return (
      <Card className="border-slate-200 shadow-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">Check your email</CardTitle>
          <CardDescription className="text-center">
            We&apos;ve sent a password reset link to your email address.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button render={<Link href="/login" />} variant="outline" className="mt-4">
            Return to login
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 shadow-md">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold">Reset password</CardTitle>
        <CardDescription>
          Enter your email address and we will send you a link to reset your password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...requestForm}>
          <form onSubmit={requestForm.handleSubmit(onRequestSubmit)} className="space-y-4">
            <FormField
              control={requestForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input placeholder="name@example.com" type="email" disabled={isPending} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? 'Sending link...' : 'Send reset link'}
            </Button>
          </form>
        </Form>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-center gap-2">
        <div className="text-sm text-slate-500">
          Remember your password?{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 transition-colors">
            Sign in
          </Link>
        </div>
      </CardFooter>
    </Card>
  )
}
