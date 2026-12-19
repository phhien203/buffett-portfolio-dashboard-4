import { createFileRoute } from '@tanstack/react-router'

import { GuestbookPage, guestbookQueryOptions } from '@/features/guestbook'

// Route files stay thin: wire the URL to a feature page and prefetch its data
// on the server (the cache is dehydrated into the HTML).
export const Route = createFileRoute('/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(guestbookQueryOptions()),
  component: GuestbookPage,
})
