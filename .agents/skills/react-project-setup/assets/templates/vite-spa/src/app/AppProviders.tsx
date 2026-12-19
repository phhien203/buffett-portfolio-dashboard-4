import { QueryClientProvider } from '@tanstack/react-query'
import type * as React from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { ErrorFallback } from '@/common/components/error-fallback'
import { queryClient } from '@/common/lib/queryClient'

interface AppProvidersProps {
  children: React.ReactNode
}

// The single place where app-wide providers are composed. Keep each provider focused
// (query cache, auth, theme…) instead of one global context.
export const AppProviders = ({ children }: AppProvidersProps) => (
  <ErrorBoundary FallbackComponent={ErrorFallback}>
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  </ErrorBoundary>
)
