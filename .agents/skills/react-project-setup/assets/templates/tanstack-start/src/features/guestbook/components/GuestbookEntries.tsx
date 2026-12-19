import { TruncatedText } from '@/common/components/truncated-text'
import type { GuestbookEntry } from '../schema'

interface GuestbookEntriesProps {
  entries: GuestbookEntry[]
}

export const GuestbookEntries = ({ entries }: GuestbookEntriesProps) => {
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
