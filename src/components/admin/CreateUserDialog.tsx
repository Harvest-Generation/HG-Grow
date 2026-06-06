'use client'

import { useState, useTransition, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { UserPlus, Loader2, Eye, EyeOff, X, ArrowRight } from 'lucide-react'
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
      toast.success(`Member registered successfully.`)
      handleOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            id="create-user-btn"
            className="flex items-center gap-3 bg-primary hover:opacity-90 text-primary-foreground font-medium h-11 px-8 rounded-none transition-all text-xs font-bold uppercase tracking-[0.2em] shadow-premium hover:-translate-y-1"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={2} />
            Register Member
          </Button>
        }
      />

      <DialogContent className="sm:max-w-xl bg-white border border-slate-100 text-primary shadow-premium rounded-none p-0 overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <div className="flex flex-col lg:flex-row h-full">
           <div className="flex-1 p-10 lg:p-14">
              <DialogHeader className="mb-12">
                <DialogTitle className="text-4xl font-serif tracking-tighter leading-none italic opacity-80">Registration</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm mt-4 font-serif italic max-w-xs leading-relaxed">
                  Onboard a new member into the Harvest Generation shepherd community.
                </DialogDescription>
              </DialogHeader>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-3 block">Identity</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Full legal name"
                            {...field}
                            disabled={isPending}
                            className="bg-transparent border-slate-100 border-x-0 border-t-0 rounded-none px-0 h-10 font-serif italic text-base placeholder:text-slate-100 focus:ring-0 focus:border-primary transition-all shadow-none"
                          />
                        </FormControl>
                        <FormMessage className="text-red-500 text-[10px] font-bold uppercase mt-1" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-3 block">Credentials</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Primary email address"
                            {...field}
                            disabled={isPending}
                            className="bg-transparent border-slate-100 border-x-0 border-t-0 rounded-none px-0 h-10 font-serif italic text-base placeholder:text-slate-100 focus:ring-0 focus:border-primary transition-all shadow-none"
                          />
                        </FormControl>
                        <FormMessage className="text-red-500 text-[10px] font-bold uppercase mt-1" />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-10">
                    <FormField
                      control={form.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-3 block">Capacity</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isPending}>
                            <FormControl>
                              <SelectTrigger className="bg-transparent border-slate-100 border-x-0 border-t-0 rounded-none px-0 h-10 font-serif italic text-sm shadow-none focus:ring-0">
                                <SelectValue placeholder="Capacity" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-white border-slate-100 rounded-none shadow-premium font-serif">
                              <SelectItem value="learner" className="focus:bg-slate-50 italic">Learner</SelectItem>
                              <SelectItem value="teacher" className="focus:bg-slate-50 italic">Teacher</SelectItem>
                              <SelectItem value="admin" className="focus:bg-slate-50 italic">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage className="text-red-500 text-[10px] font-bold uppercase mt-1" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-3 block">Access Code</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Passphrase"
                                {...field}
                                disabled={isPending}
                                className="bg-transparent border-slate-100 border-x-0 border-t-0 rounded-none px-0 h-10 font-serif italic text-base placeholder:text-slate-100 focus:ring-0 focus:border-primary transition-all shadow-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                tabIndex={-1}
                                className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-200 hover:text-primary transition-colors"
                              >
                                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage className="text-red-500 text-[10px] font-bold uppercase mt-1" />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="pt-10 flex flex-col sm:flex-row gap-6 items-center justify-between">
                    <button 
                      type="button" 
                      onClick={() => handleOpenChange(false)}
                      className="text-[9px] font-bold text-slate-300 hover:text-primary uppercase tracking-[0.3em] transition-colors"
                    >
                      Dismiss
                    </button>
                    <Button
                      type="submit"
                      disabled={isPending}
                      className="rounded-none h-14 px-10 bg-primary hover:opacity-90 text-primary-foreground text-[10px] font-bold uppercase tracking-[0.4em] transition-all shadow-premium hover:-translate-y-1 grow sm:grow-0"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-3" />
                          Processing
                        </>
                      ) : (
                        'Initialize Account'
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
           </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
