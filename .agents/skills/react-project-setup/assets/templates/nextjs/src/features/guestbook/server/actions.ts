'use server'

import { revalidatePath } from 'next/cache'

import { GuestbookEntryInput } from '../schema'
import type { SignGuestbookState } from '../schema'
import { addEntry } from './store'

// Server Actions are public endpoints: validate every input, never trust the client.
export const signGuestbook = async (
  _previous: SignGuestbookState,
  formData: FormData,
): Promise<SignGuestbookState> => {
  const parsed = GuestbookEntryInput.safeParse({
    message: formData.get('message'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid message' }
  }

  await addEntry(parsed.data.message)
  revalidatePath('/')
  return { error: null }
}
