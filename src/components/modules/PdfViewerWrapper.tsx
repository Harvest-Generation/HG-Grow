'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const DynamicPdfViewer = dynamic(
  () => import('./PdfViewer').then(mod => mod.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div id="pdf-container-skeleton" className="flex flex-col space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4 md:pb-6 min-h-[60px]">
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-medium leading-none">
              Notes
            </div>
            <span className="text-xs font-medium text-slate-500 opacity-0">
              Page 1 of 1
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 mr-4 opacity-0 pointer-events-none">
              <div className="h-8 w-8" />
              <div className="h-8 w-8" />
            </div>
            <div className="inline-flex items-center h-11 sm:h-9 px-4 text-xs font-medium opacity-0 pointer-events-none hidden sm:inline-flex">
              Download PDF
            </div>
          </div>
        </div>
        <div className="relative flex flex-col items-center bg-slate-50/50 p-0 md:p-8 border border-border rounded-xl group min-h-[400px] overflow-y-auto max-h-[70vh] w-full overflow-x-hidden">
          <div className="p-20 text-center flex flex-col items-center justify-center space-y-4 my-auto h-full">
            <Loader2 className="w-8 h-8 text-slate-500 animate-spin" />
            <p className="text-slate-500 text-sm">Loading document viewer...</p>
          </div>
        </div>
        <div className="flex justify-center items-center gap-2 py-6 border-t border-slate-50 opacity-0">
           <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/50" />
           <p className="text-xs font-medium text-slate-300">Harvest Generation Document Viewer</p>
        </div>
      </div>
    )
  }
)

interface PdfViewerWrapperProps {
  enPath?: string
  zhPath?: string
  moduleId: string
  moduleTitle?: string
  allowDownload?: boolean
}

export function PdfViewerWrapper({ enPath, zhPath, moduleId, moduleTitle, allowDownload }: PdfViewerWrapperProps) {
  return <DynamicPdfViewer enPath={enPath} zhPath={zhPath} moduleId={moduleId} moduleTitle={moduleTitle} allowDownload={allowDownload} />
}
