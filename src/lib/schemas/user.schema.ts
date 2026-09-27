import { z } from 'zod'

export const createUserSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  role: z.enum(['super_admin', 'admin', 'user']),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
})

export type CreateUserInput = z.infer<typeof createUserSchema>

export const updateUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['super_admin', 'admin', 'user']),
})

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>
