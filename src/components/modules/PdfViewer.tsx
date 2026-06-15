'use client'

import { useState, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { ChevronLeft, ChevronRight, Download, Loader2, FileWarning } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { TeacherCombobox } from './TeacherCombobox'
import { logPdfDownload } from '@/lib/actions/progress.actions'

// Import CSS for standard text layers and annotations
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

// Set up the worker for PDF processing locally to avoid network blocking
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

interface PdfViewerProps {
  path: string
  moduleId: string
  teachers?: { id: string, full_name: string | null }[]
  defaultTeacherId?: string
  allowDownload?: boolean
}

export function PdfViewer({ path, moduleId, teachers = [], defaultTeacherId = '', allowDownload }: PdfViewerProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [loadingUrl, setLoadingUrl] = useState(true)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [isDownloadOpen, setIsDownloadOpen] = useState(false)
  const [teacherId, setTeacherId] = useState(defaultTeacherId)
  const [isDownloading, setIsDownloading] = useState(false)

  // Fetch the signed URL from Supabase
  useEffect(() => {
    async function fetchUrl() {
      try {
        setLoadingUrl(true)
        const res = await fetch(`/api/storage/signed-url?path=${encodeURIComponent(path)}`)
        const data = await res.json()
        
        if (!res.ok) throw new Error(data.error || 'Failed to load PDF')
        
        setUrl(data.url)
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoadingUrl(false)
      }
    }
    
    fetchUrl()
  }, [path])

  // Handle container resizing robustly with ResizeObserver to catch scrollbar layout shifts
  useEffect(() => {
    const container = document.getElementById('pdf-viewport')
    if (!container) return

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const mobileCheck = window.innerWidth < 768
        setIsMobile(mobileCheck)
        // Use clientWidth which excludes scrollbars, subtract padding to get true available inner width
        // Cap max width at 900px so it's not weirdly large on desktop
        const padding = mobileCheck ? 32 : 64 // p-4 is 16px*2=32, p-8 is 32px*2=64
        const availableWidth = entry.target.clientWidth - padding
        setContainerWidth(Math.min(availableWidth, 900))
      }
    })

    resizeObserver.observe(container)
    return () => resizeObserver.disconnect()
  }, [loadingUrl])

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages)
    setPageNumber(1)
  }

  function changePage(offset: number) {
    setPageNumber(prevPageNumber => prevPageNumber + offset)
  }

  function processDownload(selectedTeacherId: string) {
    if (!url) return
    
    // Trigger download synchronously IMMEDIATELY to bypass iOS Safari popup blockers
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.download = 'true'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    // Log the download asynchronously (fire-and-forget)
    setIsDownloading(true)
    logPdfDownload(moduleId, selectedTeacherId).finally(() => {
      setIsDownloading(false)
      setIsDownloadOpen(false)
    })
  }

  function processAdminDownload() {
    if (!url) return
    
    // Trigger download synchronously IMMEDIATELY to bypass iOS Safari popup blockers
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.download = 'true'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (error) {
    return (
      <div className="p-12 text-center border border-dashed border-red-100 bg-red-50/30 flex flex-col items-center gap-4">
        <FileWarning className="w-8 h-8 text-red-400" />
        <div className="space-y-1">
          <h4 className="font-medium text-red-900">Study material unavailable</h4>
          <p className="text-xs text-red-500/70 italic">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div id="pdf-container" className="flex flex-col space-y-8 animate-in fade-in duration-700">
      {/* Header / Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4 md:pb-6 min-h-[60px]">
        <div className="flex items-center gap-3">
           <div className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-medium">
             PDF Document
           </div>
           <span className={cn("text-sm text-muted-foreground font-medium transition-opacity", numPages ? "opacity-100" : "opacity-0")}>
             Page {pageNumber} of {numPages || 1}
           </span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className={cn("flex items-center gap-2 sm:mr-4 transition-opacity", numPages ? "opacity-100" : "opacity-0 pointer-events-none")}>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => changePage(-1)}
              disabled={pageNumber <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => changePage(1)}
              disabled={!numPages || pageNumber >= numPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {allowDownload ? (
            <Button 
              variant="outline" 
              onClick={processAdminDownload}
              className={cn("h-9 px-4 transition-all", !url && "opacity-0 pointer-events-none hidden sm:inline-flex")}
            >
              <Download className="w-4 h-4 mr-2" /> Download PDF
            </Button>
          ) : defaultTeacherId ? (
            <Button 
              variant="outline" 
              onClick={() => processDownload(defaultTeacherId)}
              disabled={isDownloading}
              className={cn("h-9 px-4 transition-all", (!url || isDownloading) && "opacity-0 pointer-events-none hidden sm:inline-flex")}
            >
              {isDownloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />} 
              {isDownloading ? 'Downloading...' : 'Download PDF'}
            </Button>
          ) : (
            <Dialog open={isDownloadOpen} onOpenChange={setIsDownloadOpen}>
              <DialogTrigger render={
                <Button 
                  variant="outline" 
                  className={cn("h-9 px-4 transition-all", !url && "opacity-0 pointer-events-none hidden sm:inline-flex")}
                >
                  <Download className="w-4 h-4 mr-2" /> Download PDF
                </Button>
              } />
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Download Study Material</DialogTitle>
                  <DialogDescription>
                    Who is your assigned teacher for this module? This helps us track your learning progress. (Optional)
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <TeacherCombobox 
                    teachers={teachers} 
                    value={teacherId} 
                    onChange={setTeacherId} 
                    disabled={false}
                  />
                </div>
                <DialogFooter>
                  <Button 
                    onClick={() => processDownload(teacherId)} 
                    disabled={isDownloading}
                    className="w-full sm:w-auto"
                  >
                    {isDownloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                    Continue to Download
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* PDF Viewport */}
      <div id="pdf-viewport" className="relative flex flex-col items-center bg-slate-50/50 p-4 md:p-8 border border-slate-100 shadow-inner group min-h-[400px] w-full overflow-hidden rounded-xl md:rounded-2xl">
        {loadingUrl ? (
          <div className="p-20 text-center flex flex-col items-center justify-center space-y-4 my-auto h-full">
            <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
            <p className="text-muted-foreground text-sm">Preparing study notes...</p>
          </div>
        ) : url ? (
          <Document
            file={url}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={
              <div className="p-20 flex flex-col items-center gap-4">
                <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
                <p className="text-sm text-muted-foreground">Rendering document...</p>
              </div>
            }
            className="flex flex-col items-center gap-8 w-full max-w-full"
          >
            {numPages && (
              <div className="shadow-2xl ring-1 ring-slate-900/5 bg-white relative max-w-full overflow-hidden flex justify-center">
                <Page
                  pageNumber={pageNumber}
                  width={containerWidth || 300}
                  renderTextLayer={!isMobile}
                  renderAnnotationLayer={!isMobile}
                  loading={<div className="h-[600px] bg-white animate-pulse w-full max-w-full" />}
                  className="react-pdf__Page max-w-full"
                />
              </div>
            )}
          </Document>
        ) : null}
      </div>

      {/* Footer hint */}
      <div className="flex justify-center items-center gap-2 py-6 border-t">
         <p className="text-xs text-muted-foreground font-medium">Harvest Generation Document Viewer</p>
      </div>
    </div>
  )
}
