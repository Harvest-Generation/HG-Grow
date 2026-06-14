import { z } from 'zod'

export const loginOtpSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
})
export type LoginOtpInput = z.infer<typeof loginOtpSchema>

export const registerOtpSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
})
export type RegisterOtpInput = z.infer<typeof registerOtpSchema>

export const signUpSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})
export type SignUpInput = z.infer<typeof signUpSchema>

export const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Verification code must be exactly 6 digits'),
})
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>

export const requestResetSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
})
export type RequestResetInput = z.infer<typeof requestResetSchema>

export const updatePasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>
