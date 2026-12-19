import * as React from 'react'

import {
  GuestbookEntries,
  GuestbookEntriesSkeleton,
  SignGuestbookForm,
} from '@/features/guestbook'

// Server Component by default: the static shell renders at build time, the entries stream in.
const HomePage = () => (
  <main className="mx-auto max-w-2xl space-y-8 p-6">
    <h1 className="text-3xl font-bold tracking-tight">
      Buffett Portfolio Dashboard guestbook
    </h1>
    <SignGuestbookForm />
    <React.Suspense fallback={<GuestbookEntriesSkeleton />}>
      <GuestbookEntries />
    </React.Suspense>
  </main>
)

export default HomePage
