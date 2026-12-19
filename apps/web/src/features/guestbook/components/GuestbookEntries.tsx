import { connection } from 'next/server'

import { TruncatedText } from '@/common/components/truncated-text'
import { listEntries } from '../server/store'

export const GuestbookEntriesSkeleton = () => (
  <output className="block text-sm opacity-70">Loading entries…</output>
)

// Async Server Component: reads data directly, ships zero JavaScript.
export const GuestbookEntries = async () => {
  // Entries are per-request data, so opt out of the static shell explicitly.
  await connection()
  const entries = await listEntries()

  if (entries.length === 0) {
    return <p className="text-sm opacity-70">No entries yet — be the first.</p>
  }

  return (
    <ul aria-label="Guestbook entries" className="space-y-2">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-md border p-3">
          <TruncatedText>{entry.message}</TruncatedText>
        </li>
      ))}
    </ul>
  )
}
