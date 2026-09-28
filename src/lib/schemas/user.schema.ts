import { z } from 'zod'

// No admin-chosen or default passwords: new accounts get an unguessable random
// password that is never shown, and people sign in with an emailed code.
export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  role: z.enum(['super_admin', 'admin', 'user']),
  sendInvite: z.boolean(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>

export const updateUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['super_admin', 'admin', 'user']),
})

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>
