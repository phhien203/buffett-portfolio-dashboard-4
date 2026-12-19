import type { QueryClient } from '@tanstack/react-query'
import {
  Link,
  Outlet,
  createRootRouteWithContext,
} from '@tanstack/react-router'

interface RouterContext {
  queryClient: QueryClient
}

const RootLayout = () => (
  <div className="bg-background text-foreground min-h-dvh">
    <header className="border-b px-6 py-4">
      <nav aria-label="Main">
        <Link to="/" className="font-semibold">
          Home
        </Link>
      </nav>
    </header>
    <Outlet />
  </div>
)

const NotFound = () => (
  <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-semibold">Page not found</h1>
  </main>
)

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
})
