'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'

interface ModuleFormProps {
  module: any
}

export function ModuleForm({ module }: ModuleFormProps) {
  const [isPending, startTransition] = useTransition()
  const [file, setFile] = useState<File | null>(null)
  
  // Dummy submit handler - in reality this would hit a server action 
  // to get a signed upload URL, then upload to Supabase storage.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      // Logic to update module details & upload file
      alert('Module updated and file uploaded! (Mocked for now)')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200 mt-6">
      <h2 className="text-xl font-bold">Edit Module</h2>
      
      <div className="space-y-2">
        <label className="text-sm font-semibold text-slate-700">Title</label>
        <input 
          type="text" 
          defaultValue={module.title}
          className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-indigo-500" 
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-slate-700">Description</label>
        <textarea 
          defaultValue={module.description}
          className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-indigo-500" 
          rows={4}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-slate-700">Upload New PDF</label>
        <input 
          type="file" 
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="w-full border border-slate-300 rounded-lg p-2 text-slate-700" 
        />
        {file && <p className="text-xs text-slate-500 mt-1">Selected: {file.name}</p>}
      </div>

      <Button type="submit" disabled={isPending} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-6 rounded-lg">
        {isPending ? 'Saving...' : 'Save Changes'}
      </Button>
    </form>
  )
}
