import '@tanstack/react-start/server-only'
import type { GuestbookEntry } from '../schema'

// Stand-in for a database. Swap for your data layer; nothing else changes.
const entries: GuestbookEntry[] = []

export const listEntries = async (): Promise<GuestbookEntry[]> =>
  entries.toReversed()

export const addEntry = async (message: string): Promise<GuestbookEntry> => {
  const entry = {
    id: crypto.randomUUID(),
    message,
    createdAt: new Date().toISOString(),
  }
  entries.push(entry)
  return entry
}
