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
  const [moduleGroup, setModuleGroup] = useState(module.module_group || '')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const payload = {
        title,
        description,
        parent_id: parentId === 'None' ? null : parentId,
        module_group: parentId === 'None' ? null : moduleGroup,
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
    <form onSubmit={handleSubmit} className="space-y-6">

      <div className="space-y-3">
        <label className="text-sm font-semibold text-muted-foreground block">Title</label>
        <Input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border-border px-3 focus-visible:border-primary transition-colors h-11 text-base text-foreground"
        />
      </div>

      {parentId !== 'None' && (
        <div className="space-y-3">
          <label className="text-sm font-semibold text-muted-foreground block" htmlFor="module-group">Module (optional)</label>
          <Input
            id="module-group"
            value={moduleGroup}
            onChange={(e) => setModuleGroup(e.target.value)}
            maxLength={100}
            placeholder="e.g. Foundations"
            className="h-11 rounded-lg"
          />
          <p className="text-xs text-muted-foreground">Leave blank to show this lesson directly in the Track.</p>
        </div>
      )}

      <div className="space-y-3">
        <label className="text-sm font-semibold text-muted-foreground block">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="flex w-full border border-border bg-white px-3 py-2 text-base ring-offset-white placeholder:text-slate-100 focus-visible:outline-none focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 rounded-lg resize-none text-foreground leading-relaxed transition-colors min-h-[100px]"
        />
      </div>

      <div className="space-y-3">
        <label className="text-sm font-semibold text-muted-foreground block">Track</label>
        <Select value={parentId} onValueChange={(val) => setParentId(val || 'None')}>
          <SelectTrigger className="rounded-lg border-border focus:border-primary h-11 text-sm">
            <SelectValue placeholder="Select curriculum...">
              {parentId === 'None' ? 'Independent Curriculum' : (curriculums.find(c => c.id === parentId)?.title || 'Unknown Curriculum')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded-2xl border-border shadow-overlay">
            <SelectItem value="None" className=" text-slate-500">Independent Curriculum</SelectItem>
            {curriculums.filter(c => c.id !== module.id).map(c => (
              <SelectItem key={c.id} value={c.id} className="">{c.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground ">Lessons belong to a Track. Sessions and teaching permissions stay attached to the lesson.</p>
      </div>

      <div className="pt-6">
        <Button
          type="submit"
          disabled={isPending}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11 px-6 rounded-lg text-sm transition-colors"
        >
          {isPending ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-3" /> Saving...</>
          ) : 'Save Configuration'}
        </Button>
      </div>
    </form>
  )
}
