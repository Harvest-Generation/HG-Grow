'use client'

import { useState, useTransition, useRef } from 'react'
import { toast } from 'sonner'
import { getPresignedUploadUrl, createModuleVersion } from '@/lib/actions/modules'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Upload, FileText, Loader2, X, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface UploadPdfDialogProps {
  moduleId: string
  moduleTitle: string
  currentVersion: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UploadPdfDialog({ moduleId, moduleTitle, currentVersion, open, onOpenChange }: UploadPdfDialogProps) {
  const [isPending, startTransition] = useTransition()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [language, setLanguage] = useState<'en' | 'zh'>('en')
  const fileInputRef = useRef<HTMLInputElement>(null)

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

  function handleUpload() {
    if (!selectedFile) return

    startTransition(async () => {
      const newVersion = currentVersion + 1

      const urlResult = await getPresignedUploadUrl(moduleId, newVersion, selectedFile.name, language)
      if (!urlResult.success) {
        toast.error(urlResult.error || 'Failed to prepare upload')
        return
      }

      try {
        const uploadRes = await fetch(urlResult.data.signedUrl, {
          method: 'PUT',
          body: selectedFile,
          headers: { 'Content-Type': 'application/pdf' },
        })

        if (!uploadRes.ok) throw new Error('Upload failed')

        const dbResult = await createModuleVersion(moduleId, urlResult.data.path, newVersion, selectedFile.name, language)
        if (!dbResult.success) {
          toast.error(dbResult.error || 'Failed to link PDF')
          return
        }

        toast.success(`Success: Version ${newVersion} synchronized (${language.toUpperCase()})`)
        setSelectedFile(null)
        setLanguage('en')
        onOpenChange(false)
      } catch (err) {
        console.error(err)
        toast.error('An error occurred during upload.')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border border-slate-100 rounded-2xl shadow-overlay p-0 overflow-hidden font-sans">
        <div className="bg-slate-50/50 p-6 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold tracking-tight text-foreground leading-none">Notes Update</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs font-semibold mt-3 leading-none">
              v{currentVersion} <span className="mx-2 opacity-20">→</span> v{currentVersion + 1}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-600">Active Study</p>
            <p className="text-lg font-semibold text-foreground leading-none">{moduleTitle}</p>
          </div>

          <div
            className={cn(
              "aspect-[4/3] rounded-xl border border-border transition-colors duration-150 flex flex-col items-center justify-center text-center p-8 cursor-pointer group relative overflow-hidden bg-slate-50/30",
              selectedFile ? "border-primary bg-white" : "hover:border-primary/50"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            <input type="file" accept="application/pdf" className="hidden" ref={fileInputRef} onChange={handleFileChange} placeholder="Select a PDF file" />

            {selectedFile ? (
              <div className="space-y-4 relative z-10">
                <div className="w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center rounded-lg mx-auto">
                  <Check className="w-6 h-6" strokeWidth={2} />
                </div>
                <div className="space-y-1 px-4">
                  <p className="text-xs font-medium text-primary truncate max-w-[180px] mx-auto">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground font-medium mt-2">Verified notes</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6 relative z-10">
                <div className="w-12 h-12 bg-white border border-slate-100 text-slate-500 flex items-center justify-center rounded-lg mx-auto transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Upload className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-primary">Select PDF</p>
                  <p className="text-xs text-slate-600 font-medium">Maximum size 20MB</p>
                </div>
              </div>
            )}
            <div className="hidden" />
          </div>

          <div className="flex gap-2 w-full pt-2">
            <button
              onClick={() => setLanguage('en')}
              className={cn("flex-1 h-11 text-xs font-semibold border transition-colors rounded-lg", language === 'en' ? 'bg-primary text-primary-foreground border-primary' : 'bg-transparent text-slate-500 border-slate-200 hover:border-slate-300')}
            >
              English
            </button>
            <button
              onClick={() => setLanguage('zh')}
              className={cn("flex-1 h-11 text-xs font-semibold border transition-colors rounded-lg", language === 'zh' ? 'bg-primary text-primary-foreground border-primary' : 'bg-transparent text-slate-500 border-slate-200 hover:border-slate-300')}
            >
              Chinese
            </button>
          </div>

          <div className="flex flex-col gap-4 pt-4">
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || isPending}
              className="w-full rounded-lg h-11 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold transition-colors disabled:opacity-30 disabled:translate-y-0"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-4" />
                  Synchronizing
                </>
              ) : (
                'Publish Update'
              )}
            </Button>
            <button
              onClick={() => { setSelectedFile(null); onOpenChange(false); }}
              disabled={isPending}
              className="text-xs font-semibold text-slate-600 hover:text-primary transition-colors py-2"
            >
              Cancel Transaction
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
