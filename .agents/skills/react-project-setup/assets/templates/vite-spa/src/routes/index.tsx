import { createFileRoute } from '@tanstack/react-router'

import { HomePage, healthQueryOptions } from '@/features/home'

// Route files stay thin: wire the URL to a feature page and prefetch its data.
export const Route = createFileRoute('/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(healthQueryOptions()),
  component: HomePage,
})
