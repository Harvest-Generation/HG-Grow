'use client'

import React, { useState, useTransition } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { createModule } from '@/lib/actions/modules'
import { toast } from 'sonner'

const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  category: z.string().optional(),
  estimated_minutes: z.coerce.number().int().positive().optional(),
})

export function CreateModuleDialog() {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const form = useForm<z.infer<typeof moduleSchema>>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Foundations',
      estimated_minutes: 30,
    },
  })

  function onSubmit(values: z.infer<typeof moduleSchema>) {
    startTransition(async () => {
      const result = await createModule(values)
      if (result.success) {
        toast.success('Module created successfully')
        setOpen(false)
        form.reset()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="bg-slate-900 hover:bg-slate-800 text-white font-medium h-9 px-4 rounded-none text-sm transition-all shadow-none">
            <Plus className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
            New Module
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[425px] rounded-none border-slate-200/60 font-sans">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Create Bible Study Module</DialogTitle>
          <DialogDescription className="text-slate-500">
            Add a new module to the curriculum. You can upload the PDF notes after creating it.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-slate-700 uppercase tracking-wider">Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. The Power of Prayer" className="rounded-none border-slate-200 focus:ring-slate-900" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-slate-700 uppercase tracking-wider">Category</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="rounded-none border-slate-200 focus:ring-slate-900">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-none">
                      <SelectItem value="Foundations">Foundations</SelectItem>
                      <SelectItem value="Discipleship">Discipleship</SelectItem>
                      <SelectItem value="Community">Community</SelectItem>
                      <SelectItem value="Leadership">Leadership</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="estimated_minutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-slate-700 uppercase tracking-wider">Estimated Minutes</FormLabel>
                  <FormControl>
                    <Input type="number" className="rounded-none border-slate-200 focus:ring-slate-900" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-slate-700 uppercase tracking-wider">Description</FormLabel>
                  <FormControl>
                    <textarea 
                      className="flex min-h-[80px] w-full border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-50 rounded-none"
                      placeholder="Briefly describe what this module covers..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setOpen(false)}
                className="rounded-none h-9 border-slate-200 text-slate-600"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={isPending}
                className="rounded-none h-9 bg-slate-900 hover:bg-slate-800 text-white"
              >
                {isPending ? 'Creating...' : 'Create Module'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
