'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { requestWhatsAppStudyNote } from '@/lib/actions/whatsapp'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TeacherCombobox } from './TeacherCombobox'
import { MessageCircle, Loader2, Send } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface RequestWhatsAppNotesButtonProps {
  moduleId: string
  moduleTitle: string
  defaultPhone?: string
  teachers?: { id: string, full_name: string | null }[]
  defaultTeacherId?: string
}

export function RequestWhatsAppNotesButton({ moduleId, moduleTitle, defaultPhone = '', teachers = [], defaultTeacherId = '' }: RequestWhatsAppNotesButtonProps) {
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState(defaultPhone)
  const [teacherId, setTeacherId] = useState(defaultTeacherId)

  function handleRequest() {
    if (!phone.trim()) {
      toast.error('Please enter a valid phone number.')
      return
    }
    
    startTransition(async () => {
      const result = await requestWhatsAppStudyNote(moduleId, moduleTitle, phone, teacherId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Notes sent to your WhatsApp!')
      setOpen(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button 
          variant="outline"
          className="flex items-center justify-center w-full sm:w-auto gap-2 group"
        />
      }>
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-emerald-500 group-hover:scale-110 transition-transform" xmlns="http://www.w3.org/2000/svg">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
        <span>Send Notes via WhatsApp</span>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md rounded-[2rem] p-8 border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.08)] bg-white/90 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-3">
            <svg viewBox="0 0 24 24" className="w-6 h-6 fill-emerald-500" xmlns="http://www.w3.org/2000/svg">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            WhatsApp Delivery
          </DialogTitle>
          <DialogDescription className="italic text-slate-500">
            Please enter your WhatsApp phone number (with country code) to receive the study notes for {moduleTitle}.
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest font-sans">Your Phone Number</label>
            <Input 
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017-123 4567 or +60171234567" 
              className="text-base py-5"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest font-sans">Who is your teacher? (Optional)</label>
            <TeacherCombobox 
              teachers={teachers} 
              value={teacherId} 
              onChange={setTeacherId}
              className="h-12"
              disabled={!!defaultTeacherId}
            />
            {!!defaultTeacherId && (
              <p className="text-[10px] text-slate-500 mt-1 italic text-center">
                Your teacher has already been assigned. Please contact an admin if you need to change this.
              </p>
            )}
          </div>
        </div>
        
        <DialogFooter>
          <Button 
            onClick={handleRequest} 
            disabled={isPending || !phone.trim()}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2 rounded-full py-6 shadow-md shadow-emerald-500/20"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {isPending ? 'Sending...' : 'Send to WhatsApp'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
