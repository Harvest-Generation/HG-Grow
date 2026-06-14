'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { updateProfile } from '@/lib/actions/profile.actions'
import { profileSchema, type ProfileInput } from '@/lib/schemas/profile.schema'
import { Button } from '@/components/ui/button'
import { Camera, Save, Loader2, User } from 'lucide-react'

interface ProfileSettingsFormProps {
  initialData: ProfileInput
}

export function ProfileSettingsForm({ initialData }: ProfileSettingsFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: initialData.fullName,
      phone: initialData.phone || '',
      avatarUrl: initialData.avatarUrl || '',
      whatsappOptIn: initialData.whatsappOptIn
    }
  })

  const avatarUrl = form.watch('avatarUrl')

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB')
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const base64 = event.target?.result as string
      // In a real production app with massive scale, you'd upload this to Supabase Storage
      // For this implementation, storing as base64 data URI in the avatar_url text field works well
      form.setValue('avatarUrl', base64, { shouldDirty: true })
    }
    reader.readAsDataURL(file)
  }

  function onSubmit(data: ProfileInput) {
    startTransition(async () => {
      const result = await updateProfile(data)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Profile updated successfully')
      router.refresh()
    })
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-10 max-w-2xl">
      {/* Avatar Section */}
      <div className="flex items-center gap-8 bg-white/50 backdrop-blur-sm p-6 rounded-[2rem] border border-white/50">
        <div className="relative group">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-100 border-4 border-white shadow-md flex items-center justify-center">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-slate-400" />
            )}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-0 right-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-md hover:bg-blue-700 transition-colors group-hover:scale-110"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleImageUpload}
            accept="image/*" 
            className="hidden" 
          />
        </div>
        <div>
          <h3 className="font-bold text-slate-800 text-lg">Profile Picture</h3>
          <p className="text-sm text-slate-500">Upload a square image, max 2MB.</p>
        </div>
      </div>

      {/* Personal Info */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold tracking-tight text-slate-800 border-b border-slate-200 pb-2">Personal Information</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5 uppercase tracking-widest text-[10px]">Full Name</label>
            <input
              {...form.register('fullName')}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white/50"
              placeholder="Your full name"
            />
            {form.formState.errors.fullName && (
              <p className="text-red-500 text-xs mt-1 font-medium">{form.formState.errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5 uppercase tracking-widest text-[10px]">Phone Number</label>
            <input
              {...form.register('phone')}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white/50"
              placeholder="+6012-3456789"
            />
            {form.formState.errors.phone && (
              <p className="text-red-500 text-xs mt-1 font-medium">{form.formState.errors.phone.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold tracking-tight text-slate-800 border-b border-slate-200 pb-2">Preferences</h3>
        
        <div className="flex items-center justify-between p-4 bg-white/50 rounded-xl border border-slate-200">
          <div>
            <p className="font-bold text-slate-800">WhatsApp Notifications</p>
            <p className="text-sm text-slate-500">Receive study reminders and mentor notes via WhatsApp.</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              className="sr-only peer" 
              {...form.register('whatsappOptIn')} 
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
          </label>
        </div>
      </div>

      <div className="pt-4 flex justify-end">
        <Button 
          type="submit" 
          disabled={isPending || !form.formState.isDirty}
          className="h-12 px-8 rounded-full text-sm font-bold shadow-md"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          {isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  )
}
