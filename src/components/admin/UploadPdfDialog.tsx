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
      <DialogContent className="sm:max-w-md bg-white border border-slate-100 rounded-none shadow-premium p-0 overflow-hidden font-sans">
        <div className="bg-slate-50/50 p-8 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif tracking-tight text-primary leading-none">Notes Update</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs uppercase tracking-[0.2em] font-bold mt-3 leading-none">
              v{currentVersion} <span className="mx-2 opacity-20">→</span> v{currentVersion + 1}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-10 space-y-8">
          <div className="space-y-1">
            <p className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.3em]">Active Study</p>
            <p className="text-lg font-serif italic text-primary leading-none">{moduleTitle}</p>
          </div>

          <div 
            className={cn(
              "aspect-[4/3] border border-slate-100 transition-all duration-700 flex flex-col items-center justify-center text-center p-8 cursor-pointer group relative overflow-hidden bg-slate-50/30",
              selectedFile ? "border-primary bg-white shadow-premium" : "hover:border-primary/50"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            <input type="file" accept="application/pdf" className="hidden" ref={fileInputRef} onChange={handleFileChange} placeholder="Select a PDF file" />
            
            {selectedFile ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700 relative z-10">
                <div className="w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center rounded-none mx-auto shadow-premium">
                  <Check className="w-6 h-6" strokeWidth={2} />
                </div>
                <div className="space-y-1 px-4">
                  <p className="text-[11px] font-serif font-medium text-primary truncate max-w-[180px] mx-auto uppercase tracking-widest">{selectedFile.name}</p>
                  <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-[0.2em] mt-2">Verified notes</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6 relative z-10">
                <div className="w-12 h-12 bg-white border border-slate-100 text-slate-300 flex items-center justify-center rounded-none mx-auto transition-all duration-500 group-hover:bg-primary group-hover:text-white group-hover:shadow-premium">
                  <Upload className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-primary uppercase tracking-[0.3em]">Select PDF</p>
                  <p className="text-[9px] text-slate-300 font-bold uppercase tracking-[0.15em]">Maximum size 20MB</p>
                </div>
              </div>
            )}
            <div className="absolute inset-0 opacity-[0.02] pointer-events-none bg-dot-pattern" />
          </div>

          <div className="flex gap-2 w-full pt-2">
            <button
              onClick={() => setLanguage('en')}
              className={cn("flex-1 h-10 text-xs font-bold uppercase tracking-widest border transition-colors rounded-none", language === 'en' ? 'bg-primary text-primary-foreground border-primary' : 'bg-transparent text-slate-400 border-slate-200 hover:border-slate-300')}
            >
              English
            </button>
            <button
              onClick={() => setLanguage('zh')}
              className={cn("flex-1 h-10 text-xs font-bold uppercase tracking-widest border transition-colors rounded-none", language === 'zh' ? 'bg-primary text-primary-foreground border-primary' : 'bg-transparent text-slate-400 border-slate-200 hover:border-slate-300')}
            >
              Chinese
            </button>
          </div>

          <div className="flex flex-col gap-4 pt-4">
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || isPending}
              className="w-full rounded-none h-14 bg-primary hover:opacity-90 text-primary-foreground text-[10px] font-bold uppercase tracking-[0.4em] transition-all shadow-premium disabled:opacity-30 disabled:translate-y-0 "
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
              className="text-[9px] font-bold text-slate-300 hover:text-primary uppercase tracking-[0.4em] transition-colors py-2"
            >
              Cancel Transaction
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
