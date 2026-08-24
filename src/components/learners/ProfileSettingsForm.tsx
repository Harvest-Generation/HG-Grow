'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { toast } from 'sonner'
import { useForm, useWatch } from 'react-hook-form'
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
  
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: initialData.fullName,
      phone: initialData.phone || '',
      avatarUrl: initialData.avatarUrl || ''
    }
  })

  const avatarUrl = useWatch({
    control: form.control,
    name: 'avatarUrl',
  })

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
      <div className="flex items-center gap-8 bg-slate-50 p-6 rounded-xl border">
        <div className="relative group">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-100 border-4 border-white shadow-md flex items-center justify-center">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt="Avatar"
                width={96}
                height={96}
                unoptimized
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-10 h-10 text-slate-500" />
            )}
          </div>
          <label className="absolute bottom-0 right-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-md hover:bg-blue-700 transition-colors group-hover:scale-110 cursor-pointer">
            <Camera className="w-4 h-4" />
            <input 
              type="file" 
              onChange={handleImageUpload}
              accept="image/*" 
              className="hidden" 
              placeholder="Upload Avatar"
            />
          </label>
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-slate-50"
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-slate-50"
              placeholder="+6012-3456789"
            />
            {form.formState.errors.phone && (
              <p className="text-red-500 text-xs mt-1 font-medium">{form.formState.errors.phone.message}</p>
            )}
          </div>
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
