'use client'

import React, { useState, useTransition, useRef, useEffect } from 'react'
import { Plus, X, Upload, FileText, Loader2, Check } from 'lucide-react'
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
import { createModule, getPresignedUploadUrl, createModuleVersion } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  module_code: z.string().optional(),
  module_group: z.string().max(100).optional(),
  description: z.string().optional(),
  estimated_minutes: z.preprocess((val) => (val === '' ? undefined : Number(val)), z.number().int().positive().optional()),
  reminder_days: z.preprocess((val) => (val === '' ? undefined : Number(val)), z.number().int().positive().optional()),
})

export function CreateModuleDialog({ parentId }: { parentId?: string }) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const form = useForm<any>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      title: '',
      module_code: '',
      module_group: '',
      description: '',
      estimated_minutes: 30,
      reminder_days: 30,
    },
  })

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are allowed.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error('File size must be less than 20MB.')
      return
    }
    setSelectedFile(file)
  }

  async function onSubmit(values: any) {
    if (parentId && !selectedFile) {
      toast.error('Please upload a PDF for this Lesson.')
      return
    }

    startTransition(async () => {
      const moduleResult = await createModule({ ...values, parent_id: parentId })
      if (!moduleResult.success) {
        toast.error(moduleResult.error)
        return
      }

      const moduleId = moduleResult.data.id

      // Study notes are attached to lessons; revisions remain internal.
      if (selectedFile) {
        const urlResult = await getPresignedUploadUrl(moduleId, 1, selectedFile.name)
        if (!urlResult.success) {
          toast.error('Failed to prepare upload: ' + urlResult.error)
          return
        }

        try {
          const uploadRes = await fetch(urlResult.data.signedUrl, {
            method: 'PUT',
            body: selectedFile,
            headers: { 'Content-Type': 'application/pdf' },
          })

          if (!uploadRes.ok) throw new Error(`Upload failed (${uploadRes.status})`)

          const versionResult = await createModuleVersion(moduleId, urlResult.data.path, 1, selectedFile.name)
          if (!versionResult.success) {
            toast.error('Link failed: ' + versionResult.error)
            return
          }
        } catch (err: any) {
          console.error(err)
          toast.error('Upload Error: ' + err.message)
          return
        }
      }

      toast.success(parentId ? 'Lesson created.' : 'Track created.')
      setOpen(false)
      form.reset()
      setSelectedFile(null)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="h-11 px-4">
            <Plus className="w-4 h-4 mr-2" />
            {parentId ? 'Add Lesson' : 'Create Track'}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-4xl p-0 overflow-hidden rounded-2xl shadow-overlay">
        <div className="flex flex-col lg:flex-row h-full">
          {/* Form Side */}
          <div className="flex-1 p-6 lg:p-8">
            <DialogHeader className="mb-8">
              <DialogTitle className="text-2xl font-bold">{parentId ? 'Add Lesson' : 'Create Track'}</DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm mt-2">
                Enter the details below.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="module_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{parentId ? 'Lesson Code' : 'Track Code'}</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. NB01" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter title..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {parentId && (
                  <FormField
                    control={form.control}
                    name="module_group"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Module (optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Foundations" {...field} />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">Lessons with the same module name appear together. Leave blank for a direct Track lesson.</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="grid grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="estimated_minutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estimated Minutes</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input type="number" {...field} value={field.value ?? ''} />
                            <span className="absolute right-3 top-2 text-xs text-muted-foreground pointer-events-none">min</span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reminder_days"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reminder Days</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input type="number" {...field} value={field.value ?? ''} />
                            <span className="absolute right-3 top-2 text-xs text-muted-foreground pointer-events-none">days</span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <textarea
                          className="flex min-h-[100px] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                          placeholder="Enter description..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>

          {/* Sidebar: Upload & Actions */}
          <div className="w-full lg:w-96 bg-slate-50 p-6 lg:p-8 border-l flex flex-col">
            <div className="flex-1 space-y-6">
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">PDF Document</h4>
                <p className="text-xs text-muted-foreground">Upload the study material (optional).</p>
              </div>

              <div
                className={cn(
                  "aspect-[3/4] border-2 border-dashed rounded-lg transition-colors flex flex-col items-center justify-center text-center p-6 cursor-pointer bg-white hover:bg-slate-50",
                  selectedFile ? "border-primary" : "border-slate-200"
                )}
                onClick={() => fileInputRef.current?.click()}
              >
                <input type="file" accept="application/pdf" className="hidden" ref={fileInputRef} onChange={handleFileChange} placeholder="Upload PDF" />

                {selectedFile ? (
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-primary/10 text-primary flex items-center justify-center rounded-lg mx-auto">
                      <Check className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-primary truncate max-w-[150px] mx-auto">{selectedFile.name}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-red-500 mt-4"
                      onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                    >
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-slate-100 text-muted-foreground flex items-center justify-center rounded-lg mx-auto">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Click to upload PDF</p>
                      <p className="text-xs text-muted-foreground">Max size: 20MB</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-4 mt-8 pt-8 border-t border-slate-200">
              <Button
                onClick={form.handleSubmit(onSubmit)}
                disabled={isPending || (!!parentId && !selectedFile)}
                className="w-full h-10"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  parentId ? 'Create Lesson' : 'Create Track'
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
