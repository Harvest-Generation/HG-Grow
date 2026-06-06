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
}

export function PdfViewer({ path }: PdfViewerProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [loadingUrl, setLoadingUrl] = useState(true)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)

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

  // Handle container resizing to make PDF responsive
  useEffect(() => {
    const handleResize = () => {
      const container = document.getElementById('pdf-container')
      if (container) {
        setContainerWidth(container.clientWidth - 48) // account for padding
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [url])

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages)
    setPageNumber(1)
  }

  function changePage(offset: number) {
    setPageNumber(prevPageNumber => {
      const newPage = prevPageNumber + offset
      return Math.min(Math.max(1, newPage), numPages || 1)
    })
  }

  if (loadingUrl) {
    return (
      <div className="p-20 text-center flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
        <p className="text-slate-400 font-serif italic text-sm">Preparing study notes...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-12 text-center border border-dashed border-red-100 bg-red-50/30 flex flex-col items-center gap-4">
        <FileWarning className="w-8 h-8 text-red-400" />
        <div className="space-y-1">
          <h4 className="font-serif font-medium text-red-900">Study material unavailable</h4>
          <p className="text-xs text-red-500/70 font-serif italic">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div id="pdf-container" className="flex flex-col space-y-8 animate-in fade-in duration-700">
      {/* Header / Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-slate-50 pb-6">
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
          {url && (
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
      <div className="relative flex flex-col items-center bg-slate-50/50 p-4 md:p-8 border border-slate-100 shadow-inner group min-h-[400px]">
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
            className="shadow-2xl ring-1 ring-slate-900/5 transition-transform duration-500"
          >
            <Page 
              pageNumber={pageNumber} 
              width={containerWidth || 300}
              loading={<div className="h-[600px] bg-white animate-pulse" />}
              className="react-pdf__Page"
            />
          </Document>
        )}
        
        {/* Floating Controls */}
        {numPages && numPages > 0 && (
          <div className="sticky bottom-6 left-0 right-0 flex justify-center pt-8 z-10">
            <div className="bg-slate-900/90 backdrop-blur-md text-white p-2 border border-white/10 shadow-2xl flex items-center gap-6 transition-opacity duration-300 group-hover:opacity-100">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => changePage(-1)}
                disabled={pageNumber <= 1}
                className="h-8 w-8 hover:bg-white/10 text-white rounded-none border-none shadow-none disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              
              <div className="flex items-center gap-2 px-1">
                <span className="text-[11px] font-bold uppercase tracking-widest tabular-nums italic">Page {pageNumber}</span>
                <span className="text-[10px] text-white/30 font-bold">/</span>
                <span className="text-[11px] font-bold uppercase tracking-widest tabular-nums text-white/50">{numPages}</span>
              </div>
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => changePage(1)}
                disabled={pageNumber >= (numPages || 1)}
                className="h-8 w-8 hover:bg-white/10 text-white rounded-none border-none shadow-none disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Footer hint */}
      <div className="flex justify-center items-center gap-2 py-6 border-t border-slate-50">
         <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/50" />
         <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em] italic">Shepherd Integrated Document Viewer</p>
      </div>
    </div>
  )
}
