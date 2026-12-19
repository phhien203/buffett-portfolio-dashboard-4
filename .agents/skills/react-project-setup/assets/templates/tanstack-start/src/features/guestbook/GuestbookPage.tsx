import { useSuspenseQuery } from '@tanstack/react-query'

import { guestbookQueryOptions } from './api/queries'
import { GuestbookEntries } from './components/GuestbookEntries'
import { SignGuestbookForm } from './components/SignGuestbookForm'

export const GuestbookPage = () => {
  const { data: entries } = useSuspenseQuery(guestbookQueryOptions())

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <h1 className="text-3xl font-bold tracking-tight">__APP_TITLE__ guestbook</h1>
      <SignGuestbookForm />
      <GuestbookEntries entries={entries} />
    </main>
  )
}
