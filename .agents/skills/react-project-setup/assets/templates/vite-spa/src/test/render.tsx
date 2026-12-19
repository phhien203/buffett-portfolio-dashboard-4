import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { RenderOptions } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as React from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { ErrorFallback } from '@/common/components/error-fallback'

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })

interface ProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  queryClient?: QueryClient
}

// One render helper for the whole suite: every provider the app needs, with test-friendly
// defaults. Add new app-wide providers here, not in individual test files.
export const renderWithProviders = (
  ui: React.ReactElement,
  { queryClient = createTestQueryClient(), ...options }: ProvidersOptions = {},
) => {
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        <React.Suspense fallback={<p>Loading…</p>}>{children}</React.Suspense>
      </ErrorBoundary>
    </QueryClientProvider>
  )

  return {
    user: userEvent.setup(),
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...options }),
  }
}

export { screen, waitFor, within } from '@testing-library/react'
