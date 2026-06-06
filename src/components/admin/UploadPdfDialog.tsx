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
import { Upload, FileText, Loader2, X } from 'lucide-react'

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
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are allowed.')
      return
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      toast.error('File size must be less than 10MB.')
      return
    }

    setSelectedFile(file)
  }

  function handleUpload() {
    if (!selectedFile) return

    startTransition(async () => {
      const newVersion = currentVersion + 1

      // 1. Get signed URL
      const urlResult = await getPresignedUploadUrl(moduleId, newVersion, selectedFile.name)
      if (!urlResult.success) {
        toast.error(urlResult.error || 'Failed to get upload URL')
        return
      }

      // 2. Upload to Supabase Storage
      try {
        const uploadRes = await fetch(urlResult.data.signedUrl, {
          method: 'PUT',
          body: selectedFile,
          headers: {
            'Content-Type': 'application/pdf',
          },
        })

        if (!uploadRes.ok) {
          throw new Error('Upload failed')
        }

        // 3. Save new version to database
        const dbResult = await createModuleVersion(moduleId, urlResult.data.path, newVersion, selectedFile.name)
        if (!dbResult.success) {
          toast.error(dbResult.error || 'Failed to save module version')
          return
        }

        toast.success(`PDF uploaded as version ${newVersion}`)
        setSelectedFile(null)
        onOpenChange(false)
      } catch (err) {
        console.error(err)
        toast.error('An error occurred during upload.')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border border-slate-200/60 rounded-none shadow-sm p-0">
        <div className="p-6">
          <DialogHeader className="mb-6 border-b border-slate-100 pb-4">
            <DialogTitle className="text-lg font-serif font-medium text-slate-900">Upload PDF Notes</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Uploading a new PDF will bump the version from v{currentVersion} to v{currentVersion + 1}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm font-medium text-slate-900">{moduleTitle}</p>

            {!selectedFile ? (
              <div 
                className="border-2 border-dashed border-slate-200 p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-slate-50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-10 h-10 bg-slate-100 flex items-center justify-center rounded-full mb-3">
                  <Upload className="w-5 h-5 text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-700">Click to select PDF</p>
                <p className="text-xs text-slate-400 mt-1">Maximum file size: 10MB</p>
                <input 
                  type="file" 
                  accept="application/pdf" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
              </div>
            ) : (
              <div className="border border-slate-200 p-4 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3 overflow-hidden">
                  <FileText className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="text-slate-400 hover:text-red-500 h-8 w-8 rounded-none flex-shrink-0"
                  onClick={() => setSelectedFile(null)}
                  disabled={isPending}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="flex gap-3 mt-8 pt-4 border-t border-slate-100">
            <Button
              variant="ghost"
              onClick={() => {
                setSelectedFile(null)
                onOpenChange(false)
              }}
              disabled={isPending}
              className="flex-1 h-9 rounded-none border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium text-sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || isPending}
              className="flex-1 h-9 rounded-none bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm transition-all shadow-none"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-2" />
                  Uploading…
                </>
              ) : (
                'Upload PDF'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
