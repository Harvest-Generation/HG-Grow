import { z } from 'zod'

export const profileSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  avatarUrl: z.string().optional(),
  whatsappOptIn: z.boolean()
})

export type ProfileInput = z.infer<typeof profileSchema>
