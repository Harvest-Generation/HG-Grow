'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { updateModule } from '@/lib/actions/modules'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2 } from 'lucide-react'

interface ModuleFormProps {
  module: any
  curriculums: any[]
}

export function ModuleForm({ module, curriculums }: ModuleFormProps) {
  const [isPending, startTransition] = useTransition()
  
  const [title, setTitle] = useState(module.title || '')
  const [description, setDescription] = useState(module.description || '')
  const [parentId, setParentId] = useState<string>(module.parent_id || 'None')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const payload = {
        title,
        description,
        parent_id: parentId === 'None' ? null : parentId,
      }
      
      const result = await updateModule(module.id, payload)
      if (result.success) {
        toast.success('Settings updated successfully.')
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 animate-in fade-in duration-500">
      
      <div className="space-y-3">
        <label className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] block">Title</label>
        <Input 
          type="text" 
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary transition-all h-10 text-xl font-serif text-primary" 
        />
      </div>

      <div className="space-y-3">
        <label className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] block">Description</label>
        <textarea 
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="flex w-full border-b border-slate-50 bg-transparent px-0 py-2 text-base ring-offset-white placeholder:text-slate-100 focus-visible:outline-none focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 rounded-none resize-none font-serif italic text-muted-foreground leading-relaxed transition-all min-h-[100px]" 
        />
      </div>

      <div className="space-y-3">
        <label className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.3em] block">Move to Curriculum</label>
        <Select value={parentId} onValueChange={(val) => setParentId(val || 'None')}>
          <SelectTrigger className="rounded-none border-slate-100 focus:ring-0 border-x-0 border-t-0 px-0 shadow-none focus:border-primary h-10 text-sm font-serif">
            <SelectValue placeholder="Select curriculum...">
              {parentId === 'None' ? 'Independent Curriculum' : (curriculums.find(c => c.id === parentId)?.title || 'Unknown Curriculum')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded-none border-slate-100 shadow-premium">
            <SelectItem value="None" className="font-serif italic text-slate-500">Independent Curriculum</SelectItem>
            {curriculums.filter(c => c.id !== module.id).map(c => (
              <SelectItem key={c.id} value={c.id} className="font-serif italic">{c.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground font-serif italic">Placing this under a Track makes it a Module; sessions and teaching permissions attach to Modules.</p>
      </div>

      <div className="pt-6">
        <Button 
          type="submit" 
          disabled={isPending} 
          className="bg-primary hover:opacity-90 text-primary-foreground font-medium h-12 px-10 rounded-none text-xs font-bold uppercase tracking-[0.2em] transition-all shadow-premium"
        >
          {isPending ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-3" /> Saving...</>
          ) : 'Save Configuration'}
        </Button>
      </div>
    </form>
  )
}
