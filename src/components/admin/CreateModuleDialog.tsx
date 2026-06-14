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
import { createModule, getPresignedUploadUrl, createModuleVersion, getCategories, createCategory } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  module_code: z.string().optional(),
  description: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  estimated_minutes: z.preprocess((val) => (val === '' ? undefined : Number(val)), z.number().int().positive().optional()),
  reminder_days: z.preprocess((val) => (val === '' ? undefined : Number(val)), z.number().int().positive().optional()),
})

export function CreateModuleDialog() {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [categories, setCategories] = useState<any[]>([])
  const [newCategoryName, setNewCategoryName] = useState('')
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const form = useForm<any>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      title: '',
      module_code: '',
      description: '',
      category: 'Foundations',
      estimated_minutes: 30,
      reminder_days: 30,
    },
  })

  useEffect(() => {
    async function loadCategories() {
      const cats = await getCategories()
      setCategories(cats)
    }
    if (open) loadCategories()
  }, [open])

  async function handleAddCategory() {
    if (!newCategoryName.trim()) return
    const result = await createCategory(newCategoryName.trim())
    if (result.success) {
      const cats = await getCategories()
      setCategories(cats)
      form.setValue('category', newCategoryName.trim())
      setNewCategoryName('')
      setIsAddingCategory(false)
      toast.success('Category added')
    } else {
      toast.error(result.error)
    }
  }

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
    if (!selectedFile) {
      toast.error('Please upload a PDF for this module.')
      return
    }

    startTransition(async () => {
      const moduleResult = await createModule(values)
      if (!moduleResult.success) {
        toast.error(moduleResult.error)
        return
      }

      const moduleId = moduleResult.data.id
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

        toast.success('Success: Module published.')
        setOpen(false)
        form.reset()
        setSelectedFile(null)
      } catch (err: any) {
        console.error(err)
        toast.error('Upload Error: ' + err.message)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="bg-primary hover:opacity-90 text-primary-foreground font-medium h-12 px-10 rounded-none text-xs font-bold uppercase tracking-[0.2em] transition-all shadow-premium">
            <Plus className="w-3.5 h-3.5 mr-3" />
            Append to Curriculum
          </Button>
        }
      />
      <DialogContent className="sm:max-w-4xl rounded-none border-slate-100 font-sans p-0 overflow-hidden shadow-premium bg-white">
        <div className="flex flex-col lg:flex-row h-full">
          {/* Form Side */}
          <div className="flex-1 p-10 lg:p-16">
            <DialogHeader className="mb-16">
              <DialogTitle className="font-serif text-5xl tracking-tighter leading-none italic opacity-80">Drafting</DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm mt-4 font-serif italic max-w-sm">
                Define the title, category and purpose of this new curriculum study area.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
                <div className="grid grid-cols-2 gap-8">
                  <FormField
                    control={form.control}
                    name="module_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Module Code</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. NB01" className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary transition-all h-10 text-lg font-serif text-primary placeholder:text-slate-100" {...field} />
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
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Focus Area Title</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter title..." className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary transition-all h-10 text-xl font-serif text-primary placeholder:text-slate-100" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="grid grid-cols-3 gap-8">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Categorization</FormLabel>
                        <div className="space-y-4">
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus:border-primary h-10 text-sm font-serif">
                                <SelectValue placeholder="Select..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="rounded-none border-slate-100 shadow-premium">
                              {categories.map(c => (
                                <SelectItem key={c.id} value={c.name} className="font-serif italic">{c.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          
                          {!isAddingCategory ? (
                            <button 
                              type="button" 
                              onClick={() => setIsAddingCategory(true)}
                              className="text-[9px] font-bold text-muted-foreground hover:text-primary uppercase tracking-[0.2em] transition-colors flex items-center gap-1.5"
                            >
                              <Plus className="w-2.5 h-2.5" /> Custom Label
                            </button>
                          ) : (
                            <div className="flex gap-2 border-b border-slate-100 pb-2">
                               <Input 
                                 placeholder="New..." 
                                 value={newCategoryName} 
                                 onChange={(e) => setNewCategoryName(e.target.value)}
                                 className="h-6 border-none rounded-none text-xs font-serif p-0 shadow-none focus-visible:ring-0"
                               />
                               <div className="flex gap-2">
                                  <button onClick={handleAddCategory} type="button" className="text-[9px] font-bold text-primary uppercase">Add</button>
                                  <button onClick={() => setIsAddingCategory(false)} type="button" className="text-[9px] font-bold text-slate-300 uppercase">Esc</button>
                               </div>
                            </div>
                          )}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="estimated_minutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Study Span</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input type="number" className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary h-10 text-sm font-serif pr-12" {...field} value={field.value ?? ''} />
                            <span className="absolute right-0 bottom-2.5 text-[9px] font-bold text-slate-200 uppercase tracking-widest pointer-events-none">Minutes</span>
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
                        <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Follow-up Reminder</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input type="number" className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary h-10 text-sm font-serif pr-12" {...field} value={field.value ?? ''} />
                            <span className="absolute right-0 bottom-2.5 text-[9px] font-bold text-slate-200 uppercase tracking-widest pointer-events-none">Days</span>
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
                      <FormLabel className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] mb-4 block">Study Abstract</FormLabel>
                      <FormControl>
                        <textarea 
                          className="flex min-h-[140px] w-full border-b border-slate-50 bg-transparent px-0 py-2 text-base ring-offset-white placeholder:text-slate-100 focus-visible:outline-none focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 rounded-none resize-none font-serif italic text-muted-foreground leading-relaxed transition-all"
                          placeholder="Reflect on the spiritual objectives of this module..."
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

          {/* Upload Side */}
          <div className="w-full lg:w-96 bg-secondary p-10 lg:p-16 border-l border-slate-100 flex flex-col justify-between">
            <div className="space-y-12">
               <div className="space-y-4">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.4em]">Manuscript</h4>
                  <p className="text-xs text-muted-foreground font-serif italic leading-relaxed">The PDF will be attached as the primary study material for this module.</p>
               </div>

               <div 
                  className={cn(
                    "aspect-[3/4] border border-slate-200 transition-all duration-700 flex flex-col items-center justify-center text-center p-8 cursor-pointer group relative overflow-hidden bg-white shadow-premium",
                    selectedFile ? "border-primary" : "hover:border-primary/50"
                  )}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input type="file" accept="application/pdf" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                  
                  {selectedFile ? (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700 relative z-10">
                      <div className="w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center rounded-none mx-auto shadow-premium">
                        <Check className="w-6 h-6" strokeWidth={2} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-[11px] font-serif font-medium text-primary truncate max-w-[150px] mx-auto uppercase tracking-widest">{selectedFile.name}</p>
                        <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-[0.2em]">Verified</p>
                      </div>
                      <button 
                        type="button" 
                        className="text-[9px] font-bold text-slate-300 hover:text-red-500 uppercase tracking-widest transition-colors mt-8"
                        onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                      >
                        [ Clear ]
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-8 relative z-10">
                      <div className="w-12 h-12 bg-slate-50 border border-slate-100 text-slate-300 flex items-center justify-center rounded-none mx-auto transition-all duration-500 group-hover:bg-primary group-hover:text-white group-hover:shadow-premium">
                        <Upload className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <div className="space-y-3">
                        <p className="text-[10px] font-bold text-primary uppercase tracking-[0.3em]">Attach PDF</p>
                        <p className="text-[9px] text-slate-300 font-bold uppercase tracking-[0.15em]">Limit 20MB</p>
                      </div>
                    </div>
                  )}
                  
                  <div className="absolute inset-0 opacity-[0.02] pointer-events-none bg-dot-pattern" />
                </div>
            </div>

            <div className="space-y-8 pt-12 lg:pt-0">
               <Button 
                onClick={form.handleSubmit(onSubmit)}
                disabled={isPending || !selectedFile}
                className="w-full rounded-none h-16 bg-primary hover:opacity-90 text-primary-foreground text-[10px] font-bold uppercase tracking-[0.4em] transition-all shadow-premium disabled:opacity-30 disabled:translate-y-0 "
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-4" />
                    Syncing
                  </>
                ) : (
                  'Publish Curriculum'
                )}
              </Button>
              <button 
                type="button" 
                onClick={() => setOpen(false)}
                className="w-full text-[9px] font-bold text-slate-300 hover:text-primary uppercase tracking-[0.4em] transition-colors"
              >
                Cancel Draft
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
