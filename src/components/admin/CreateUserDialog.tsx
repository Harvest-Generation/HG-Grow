'use client'

import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { UserPlus, Loader2, Eye, EyeOff } from 'lucide-react'
import { createUser } from '@/lib/actions/auth.actions'
import { createUserSchema, type CreateUserInput } from '@/lib/schemas/user.schema'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function CreateUserDialog() {
  const [open, setOpen] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isPending, startTransition] = useTransition()

  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: '',
      fullName: '',
      role: 'learner',
      password: '',
    },
  })

  function handleOpenChange(value: boolean) {
    if (!value) {
      form.reset()
      setShowPassword(false)
    }
    setOpen(value)
  }

  function onSubmit(values: CreateUserInput) {
    startTransition(async () => {
      const result = await createUser(values)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(`User created successfully.`)
      handleOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            id="create-user-btn"
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-medium px-4 h-9 rounded-none transition-all text-sm"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Add User
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md bg-white border border-slate-200/60 text-slate-900 shadow-xl rounded-none p-0 overflow-hidden">
        <div className="p-8">
          <DialogHeader className="mb-8 border-b border-slate-100 pb-4">
            <DialogTitle className="text-xl font-serif font-medium text-slate-900">Create new user</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              The user will be able to sign in immediately with the password you set.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Full Name */}
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Full Name</FormLabel>
                    <FormControl>
                      <Input
                        id="user-full-name"
                        placeholder="Jane Smith"
                        {...field}
                        disabled={isPending}
                        className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-300 h-10 rounded-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
                      />
                    </FormControl>
                    <FormMessage className="text-red-500 text-xs" />
                  </FormItem>
                )}
              />

              {/* Email */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Email Address</FormLabel>
                    <FormControl>
                      <Input
                        id="user-email"
                        type="email"
                        placeholder="jane@example.com"
                        {...field}
                        disabled={isPending}
                        className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-300 h-10 rounded-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
                      />
                    </FormControl>
                    <FormMessage className="text-red-500 text-xs" />
                  </FormItem>
                )}
              />

              {/* Role */}
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Role</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isPending}>
                      <FormControl>
                        <SelectTrigger
                          id="user-role"
                          className="bg-white border-slate-200 text-slate-900 h-10 rounded-none focus:ring-1 focus:ring-slate-900 font-serif"
                        >
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-white border-slate-200 text-slate-900 rounded-none shadow-sm font-serif">
                        <SelectItem value="learner" className="focus:bg-slate-50 focus:text-slate-900 rounded-none cursor-pointer">Learner</SelectItem>
                        <SelectItem value="teacher" className="focus:bg-slate-50 focus:text-slate-900 rounded-none cursor-pointer">Teacher</SelectItem>
                        <SelectItem value="admin" className="focus:bg-slate-50 focus:text-slate-900 rounded-none cursor-pointer">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-red-500 text-xs" />
                  </FormItem>
                )}
              />

              {/* Password */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          id="user-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Min 8 chars, 1 uppercase, 1 number"
                          {...field}
                          disabled={isPending}
                          className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-300 h-10 pr-10 rounded-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900 font-serif"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(v => !v)}
                          tabIndex={-1}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-red-500 text-xs" />
                  </FormItem>
                )}
              />

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleOpenChange(false)}
                  disabled={isPending}
                  className="flex-1 h-10 rounded-none border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 h-10 rounded-none bg-slate-900 hover:bg-slate-800 text-white font-medium transition-all"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Creating…
                    </>
                  ) : (
                    'Create User'
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
