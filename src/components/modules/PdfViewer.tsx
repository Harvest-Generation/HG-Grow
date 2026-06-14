'use client'

import { useState, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { ChevronLeft, ChevronRight, Download, Loader2, FileWarning } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Import CSS for standard text layers and annotations
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

// Set up the worker for PDF processing
// Using the standard CDN-based worker for simplicity and reliability in Next.js
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

interface PdfViewerProps {
  path: string
  allowDownload?: boolean
}

export function PdfViewer({ path, allowDownload }: PdfViewerProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingUrl, setLoadingUrl] = useState(true)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)
  const [isMobile, setIsMobile] = useState(false)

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
    const container = document.getElementById('pdf-container')
    if (!container) return

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const mobileCheck = window.innerWidth < 768
        setIsMobile(mobileCheck)
        // Use the exact width of the container minus padding to prevent scrollbar overflow issues
        const width = Math.floor(entry.target.getBoundingClientRect().width)
        setContainerWidth(width - (mobileCheck ? 32 : 64))
      }
    })

    resizeObserver.observe(container)
    return () => resizeObserver.disconnect()
  }, [])

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages)
  }

  if (loadingUrl) {
    return (
      <div className="p-20 text-center flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
        <p className="text-slate-400 italic text-sm">Preparing study notes...</p>
      </div>
    )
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4 md:pb-6">
        <div className="flex items-center gap-2">
           <div className="bg-slate-900 text-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest leading-none">
             Notes
           </div>
           {numPages && (
             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
               {numPages} Pages total
             </span>
           )}
        </div>
        
        <div className="flex items-center gap-4">
          {url && allowDownload && (
            <a 
              href={url} 
              download 
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center h-9 px-4 text-[11px] font-bold uppercase tracking-widest text-slate-500 hover:text-slate-900 bg-slate-50 border border-slate-100 transition-all hover:bg-slate-100"
            >
              <Download className="w-3.5 h-3.5 mr-2" /> Download PDF
            </a>
          )}
        </div>
      </div>

      {/* PDF Viewport */}
      <div className="relative flex flex-col items-center bg-slate-50/50 p-2 md:p-8 border border-slate-100 shadow-inner group min-h-[400px] overflow-y-auto max-h-[70vh] w-full">
        {url && (
          <Document
            file={url}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={
              <div className="p-20 flex flex-col items-center gap-4">
                <Loader2 className="w-6 h-6 text-slate-300 animate-spin" />
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Rendering pages...</p>
              </div>
            }
            className="flex flex-col items-center gap-8 w-full max-w-full"
          >
            {numPages ? (
              Array.from(new Array(numPages), (el, index) => (
                <div key={`page_${index + 1}`} className="shadow-2xl ring-1 ring-slate-900/5 bg-white relative max-w-full overflow-hidden flex justify-center">
                  <div className="absolute top-2 left-2 z-10 bg-black/50 text-white text-[10px] px-2 py-1 rounded backdrop-blur-md">
                    Page {index + 1}
                  </div>
                  <Page
                    pageNumber={index + 1}
                    width={containerWidth || 300}
                    renderTextLayer={!isMobile}
                    renderAnnotationLayer={!isMobile}
                    loading={<div className="h-[600px] bg-white animate-pulse w-full max-w-full" />}
                    className="react-pdf__Page max-w-full"
                  />
                </div>
              ))
            ) : null}
          </Document>
        )}
      </div>

      {/* Footer hint */}
      <div className="flex justify-center items-center gap-2 py-6 border-t border-slate-50">
         <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/50" />
         <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em] italic">Harvest Generation Document Viewer</p>
      </div>
    </div>
  )
}
