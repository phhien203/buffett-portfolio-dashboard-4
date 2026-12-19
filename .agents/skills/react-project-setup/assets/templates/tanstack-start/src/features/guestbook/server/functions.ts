import { createServerFn } from '@tanstack/react-start'

import { SignGuestbookInput } from '../schema'
import { addEntry, listEntries } from './store'

// Server functions run only on the server; the client gets a typed RPC stub.
// They are public endpoints: validate every input, authorize every call.
export const getGuestbookEntries = createServerFn({ method: 'GET' }).handler(
  () => listEntries(),
)

export const signGuestbook = createServerFn({ method: 'POST' })
  .validator(SignGuestbookInput)
  .handler(({ data }) => addEntry(data.message))
