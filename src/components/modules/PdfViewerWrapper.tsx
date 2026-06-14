'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const DynamicPdfViewer = dynamic(
  () => import('./PdfViewer').then(mod => mod.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="p-20 text-center flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
        <p className="text-slate-400 italic text-sm">Loading document viewer...</p>
      </div>
    )
  }
)

export function PdfViewerWrapper(props: { path: string, allowDownload?: boolean }) {
  return <DynamicPdfViewer {...props} />
}
