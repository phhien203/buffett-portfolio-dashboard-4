import { z } from 'zod'

export const SignGuestbookInput = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Write a message first')
    .max(280, 'Keep it under 280 characters'),
})
export type SignGuestbookInput = z.infer<typeof SignGuestbookInput>

export interface GuestbookEntry {
  id: string
  message: string
  createdAt: string
}
