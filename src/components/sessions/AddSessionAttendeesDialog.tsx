'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { addSessionAttendees } from '@/lib/actions/sessions.actions'
import { toast } from 'sonner'

type Learner = { id: string; full_name: string | null; email: string }

export function AddSessionAttendeesDialog({ sessionId, availableLearners }: { sessionId: string, availableLearners: Learner[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [selectedLearners, setSelectedLearners] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')

  const filteredLearners = availableLearners.filter(l =>
    (l.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (l.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  function toggleLearner(id: string) {
    const next = new Set(selectedLearners)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    setSelectedLearners(next)
  }

  function onSubmit() {
    if (selectedLearners.size === 0) {
      toast.error('Please select at least one learner.')
      return
    }

    startTransition(async () => {
      const result = await addSessionAttendees(sessionId, Array.from(selectedLearners))
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(`Recorded attendance for ${result.data.added} learner(s).`)
      setOpen(false)
      router.refresh()
      setSelectedLearners(new Set())
      setSearchQuery('')
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-11 px-3 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold">
        <Plus className="w-4 h-4 mr-2" />
        Add Attendees
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Attendance</DialogTitle>
          <DialogDescription>
            Manually record attendance for learners who could not scan. This does not complete the module.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="border rounded-md">
            <ScrollArea className="h-[300px]">
              {filteredLearners.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-500">
                  No available learners found.
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {filteredLearners.map(learner => (
                    <div
                      key={learner.id}
                      className="flex items-center space-x-3 p-2 hover:bg-slate-50 rounded-md cursor-pointer transition-colors"
                      onClick={() => toggleLearner(learner.id)}
                    >
                      <Checkbox
                        checked={selectedLearners.has(learner.id)}
                        onCheckedChange={() => toggleLearner(learner.id)}
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium leading-none">{learner.full_name || 'No Name'}</span>
                        <span className="text-xs text-slate-500 mt-1">{learner.email}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>

          <Button
            onClick={onSubmit}
            disabled={isPending || selectedLearners.size === 0}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
          >
            {isPending ? 'Adding...' : `Add ${selectedLearners.size} Learner${selectedLearners.size === 1 ? '' : 's'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
