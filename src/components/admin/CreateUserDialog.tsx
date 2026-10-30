'use client'

import { useState, useTransition, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { UserPlus, Loader2 } from 'lucide-react'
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
  DialogFooter,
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

export function CreateUserDialog({ canManageAdmins = false }: { canManageAdmins?: boolean }) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: '',
      fullName: '',
      role: 'user',
      sendInvite: true,
    },
  })

  function handleOpenChange(value: boolean) {
    if (!value) {
      form.reset()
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
      toast.success(result.data.invited ? 'Account created; sign-in email sent. It will appear under Pending sign-in until they log in.' : 'Account created. It will appear under Pending sign-in until they log in.')
      handleOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button id="create-user-btn" className="flex items-center gap-2 h-11 px-4">
            <UserPlus className="w-4 h-4" />
            Register Member
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[425px] rounded-2xl shadow-overlay">
        <DialogHeader>
          <DialogTitle>Register Member</DialogTitle>
          <DialogDescription>
            Onboard a new member into the system.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} disabled={isPending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="john@example.com" {...field} disabled={isPending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} disabled={isPending}>
                      <FormControl>
                        <SelectTrigger className="capitalize">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="user">Learner</SelectItem>
                        {canManageAdmins && <SelectItem value="admin">Admin</SelectItem>}
                        {canManageAdmins && <SelectItem value="super_admin">Super Admin</SelectItem>}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

            </div>

            <FormField
              control={form.control}
              name="sendInvite"
              render={({ field }) => (
                <FormItem>
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" className="mt-0.5 h-4 w-4" checked={field.value}
                      onChange={event => field.onChange(event.target.checked)} disabled={isPending} />
                    <span>
                      <span className="font-medium">Email a sign-in invitation</span>
                      <span className="block text-xs text-muted-foreground">No password is set or shared. They sign in with a one-time code sent to their email.</span>
                    </span>
                  </label>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button variant="ghost" type="button" className="h-11 px-4" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-11 px-4" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Creating...
                  </>
                ) : (
                  'Create User'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
