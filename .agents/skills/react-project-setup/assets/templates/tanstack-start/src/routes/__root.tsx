import type { QueryClient } from '@tanstack/react-query'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type * as React from 'react'

import { ErrorFallback } from '@/common/components/error-fallback'

import appCss from '@/styles/global.css?url'

interface RouterContext {
  queryClient: QueryClient
}

// The HTML document. Always server-rendered, even for routes with `ssr: false`.
const RootDocument = ({ children }: { children: React.ReactNode }) => (
  <html lang="en">
    <head>
      <HeadContent />
    </head>
    <body className="bg-background text-foreground min-h-dvh antialiased">
      {children}
      <Scripts />
    </body>
  </html>
)

const RootLayout = () => (
  <>
    <header className="border-b px-6 py-4">
      <nav aria-label="Main">
        <Link to="/" className="font-semibold">
          Home
        </Link>
      </nav>
    </header>
    <Outlet />
  </>
)

const NotFound = () => (
  <main className="mx-auto max-w-2xl p-6">
    <h1 className="text-2xl font-semibold">Page not found</h1>
  </main>
)

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: '__APP_TITLE__' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  errorComponent: ({ error, reset }) => (
    <ErrorFallback error={error} resetErrorBoundary={reset} />
  ),
  notFoundComponent: NotFound,
})
