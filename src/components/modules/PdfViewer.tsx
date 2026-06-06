'use client'

import { useState, useEffect } from 'react'

export function PdfViewer({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchUrl() {
      try {
        const res = await fetch(`/api/storage/signed-url?path=${encodeURIComponent(path)}`)
        const data = await res.json()
        
        if (!res.ok) throw new Error(data.error || 'Failed to load PDF')
        
        setUrl(data.url)
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    
    fetchUrl()
  }, [path])

  if (loading) return <div className="p-8 text-center text-slate-500 animate-pulse">Loading PDF...</div>
  if (error) return <div className="p-8 text-center text-red-500 bg-red-50 rounded-lg">Error: {error}</div>
  if (!url) return null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <a 
          href={url} 
          download 
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-4 py-2 rounded-lg transition-colors"
        >
          Download PDF
        </a>
      </div>
      <iframe 
        src={url} 
        className="w-full h-[70vh] rounded-xl border border-slate-200 shadow-sm"
        title="PDF Viewer"
      />
    </div>
  )
}
