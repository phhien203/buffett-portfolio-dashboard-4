---
name: react-state-data
description: >-
  State management and data fetching in React (Vite SPA, TanStack Start, Next.js) — classify state first (server, URL, form, shared client, local), then pick the tool — TanStack Query (queryOptions factories, query-key hierarchies, Suspense queries, invalidation, optimistic updates, staleTime), router search params / nuqs for URL state, React 19 Actions (useActionState, useOptimistic, useFormStatus) or TanStack Form / React Hook Form + Zod for forms, Zustand with selectors for shared client state, Context behind a provider + hook for dependency-injection-style values, useState/useReducer for local state. Also Zod validation at every trust boundary, AbortController cancellation, error boundaries and Suspense for async UI. Use this skill whenever the user fetches or mutates API data, adds a store/context, builds a form, sees stale data after saving, asks "Redux or Zustand or Context?", handles loading/error states, or validates API responses or env vars.
---

# State and Data

Most state-management debates end once you name the _kind_ of state. Each kind has a natural owner and a tool; mixing them (API data copied into a global store, filters kept in component state that should be in the URL) is where most bugs come from.

## Classify, then choose

| Kind                                                                        | Examples                                                    | Owner / tool                                                                                                                                                                                                 |
| --------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Server state** — remote, async, shared, can go stale                      | users, invoices, product lists                              | **TanStack Query** (SPA) · **Server Components + Server Actions** (Next.js) — never a hand-rolled `useEffect` + `useState`, never copied into a store                                                        |
| **URL state** — should survive reload, be shareable, work with back/forward | filters, sort, pagination, selected tab, search             | **router search params** (TanStack Router `validateSearch` with Zod) · **`nuqs`** (Next.js / React Router)                                                                                                   |
| **Form state** — in-progress input, validation, submission                  | sign-up, settings, checkout                                 | **React 19 Actions** (`<form action>`, `useActionState`, `useFormStatus`, `useOptimistic`) for simple and server-backed forms · **TanStack Form** or **React Hook Form + Zod** for complex client-side forms |
| **Shared client state** — UI state many distant components read/write       | cart drawer open, theme, editor selection, real-time ticker | **Context** for low-frequency values (theme, auth session, locale) · **Zustand** with selectors when it changes often or has many consumers                                                                  |
| **Local state**                                                             | toggle, hover, input draft                                  | `React.useState` / `React.useReducer` in the owning component                                                                                                                                                |

Start with the simplest owner that fits. Lift state to the closest common ancestor — no higher. Add a library only when a concrete pain (prop drilling across many levels, re-render storms) appears.

## Server state with TanStack Query

Organize per feature in `features/<x>/api/`. Define each query once as a `queryOptions` factory — the same object feeds `useQuery`, `useSuspenseQuery`, route loaders (`ensureQueryData`), prefetching, and cache reads, with full type inference:

```ts
// features/invoices/api/queries.ts
import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

import { apiClient } from '@/common/lib/apiClient'

export const Invoice = z.object({
  id: z.string(),
  number: z.string(),
  total: z.number(),
  status: z.enum(['draft', 'paid', 'overdue']),
})
export type Invoice = z.infer<typeof Invoice>

// Hierarchical keys: invalidate `invoiceKeys.all` to refresh everything invoice-related.
export const invoiceKeys = {
  all: ['invoices'] as const,
  lists: () => [...invoiceKeys.all, 'list'] as const,
  list: (filters: InvoiceFilters) => [...invoiceKeys.lists(), filters] as const,
  detail: (id: string) => [...invoiceKeys.all, 'detail', id] as const,
}

export const invoiceListQueryOptions = (filters: InvoiceFilters) =>
  queryOptions({
    queryKey: invoiceKeys.list(filters),
    queryFn: ({ signal }) =>
      apiClient.get(`/invoices?${toSearch(filters)}`, z.array(Invoice), {
        signal,
      }),
    staleTime: 60_000,
  })

export const invoiceQueryOptions = (id: string) =>
  queryOptions({
    queryKey: invoiceKeys.detail(id),
    queryFn: ({ signal }) =>
      apiClient.get(`/invoices/${id}`, Invoice, { signal }),
  })
```

- **Pass `signal` through** to the fetcher: Query aborts stale requests when the key changes or the component unmounts, so a slow "ph" response can't overwrite "phone" results.
- **Validate responses with Zod** at the API client boundary; the rest of the app trusts the parsed type.
- **Prefer `useSuspenseQuery`** in components and let a `<React.Suspense>` + error boundary above handle loading/failure — `data` is always defined, no `isLoading` branches. With a router loader calling `ensureQueryData`, data is usually already cached on navigation.
- **Tune `staleTime` per query**: default `0` refetches on every mount/focus. Minutes for slow-changing data (profile, config); `Infinity` only for data changed solely by your own mutations.
- `select` to derive/transform without re-fetching; `placeholderData: keepPreviousData` for paginated lists so the table doesn't flash.
- Dependent queries: `enabled: Boolean(userId)` (non-suspense) or sequential suspense components.

### Mutations: invalidate, don't refetch

```ts
// features/invoices/api/mutations.ts
export const useMarkInvoicePaid = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post(`/invoices/${id}/pay`, {}, Invoice),
    onSuccess: (invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(invoice.id), invoice) // server returned it — use it
      return queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() }) // every list view refreshes
    },
  })
}
```

Calling `refetch()` on one query after a save refreshes only that screen; the navbar badge and the list on the other route stay stale. Invalidation by key prefix updates every subscriber. Returning the promise from `onSuccess` keeps the mutation pending until the refetch lands.

Optimistic updates for instant feedback (likes, toggles, reorder): the simple form uses the mutation's `variables` while pending (`isPending && variables`) to render the expected state with no cache surgery. When several components must show it, use `onMutate` → `cancelQueries` → snapshot → `setQueryData`; `onError` → restore snapshot; `onSettled` → `invalidateQueries`. Full examples in `references/tanstack-query.md`.

### What Query replaces

```tsx
// ✕ every component re-implements caching, dedup, retries, cancellation, race handling — badly
const [data, setData] = React.useState<User | null>(null)
React.useEffect(() => {
  fetch(`/api/users/${id}`)
    .then((r) => r.json())
    .then(setData)
}, [id])

// ✓
const { data: user } = useSuspenseQuery(userQueryOptions(id))
```

`React.use(promise)` is for consuming a promise that already exists (e.g. passed from a Server Component to a Client Component), not a replacement for a client-side cache.

## Server state in TanStack Start

Wrap server functions (`createServerFn`) in `queryOptions`, prefetch in route loaders with `ensureQueryData`, read with `useSuspenseQuery`; the SSR Query integration dehydrates the server cache into the HTML. Mutations call the server function via `useServerFn` inside `useMutation` and invalidate keys. Details in `react-fullstack` (`references/tanstack-start.md`).

## Server state in Next.js

Fetch in async Server Components (close to where data is used — React dedupes identical `fetch` calls per request), mutate with Server Actions, refresh with `revalidatePath`/`revalidateTag`/`updateTag`. Add TanStack Query only for client-heavy islands (infinite scroll, polling, optimistic lists). Details in `react-fullstack`.

## URL state

If a user would expect a link to reproduce what they see, the state belongs in the URL.

```tsx
// TanStack Router: typed, validated search params
const InvoiceSearch = z.object({
  status: z.enum(['all', 'paid', 'overdue']).catch('all'),
  page: z.number().int().positive().catch(1),
})

export const Route = createFileRoute('/invoices')({
  validateSearch: InvoiceSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(invoiceListQueryOptions(deps)),
  component: InvoicesPage,
})

// in the page: const { status, page } = Route.useSearch(); navigate({ search: (s) => ({ ...s, page: 2 }) })
```

In Next.js or React Router, `nuqs` gives typed `useQueryState('page', parseAsInteger.withDefault(1))`. Read search params in Server Components via the `searchParams` prop.

## Forms

**Default — React 19 Actions** (progressive enhancement, no per-field state, pending state for free):

```tsx
export const InviteMemberForm = () => {
  const [state, formAction] = React.useActionState(inviteMember, {
    error: null,
  })
  return (
    <form action={formAction}>
      <TextField
        label="Email"
        name="email"
        type="email"
        required
        error={state.error ?? undefined}
      />
      <SubmitButton>Invite</SubmitButton>{' '}
      {/* uses useFormStatus() for pending */}
    </form>
  )
}
```

The action can be a Server Action (Next.js) or a client async function that calls a mutation (`mutateAsync`) in an SPA. Validate the `FormData` with Zod _inside the action_ and return field errors as state. Add `React.useOptimistic` when the UI should update before the server confirms. Note: after an action completes, React resets uncontrolled form fields — return submitted values in state if they must persist on error.

**Complex client forms** (many fields, cross-field validation, dynamic arrays, wizard steps): TanStack Form or React Hook Form with the Zod schema as the validator. Share the same Zod schema between client validation and server validation.

## Shared client state

**Context** — dependency injection for values that change rarely. Never export the context object; export a provider and a hook:

```tsx
interface ThemeContextValue {
  theme: 'light' | 'dark'
  toggleTheme: () => void
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null)

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = React.useState<ThemeContextValue['theme']>('light')
  const value = React.useMemo(
    () => ({
      theme,
      toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
    }),
    [theme],
  )
  return <ThemeContext value={value}>{children}</ThemeContext>
}

export const useTheme = () => {
  const context = React.use(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>')
  return context
}
```

- One context per concern (auth, theme, locale) — never one `AppContext`. Provide it at the smallest subtree that needs it.
- Memoize the value (unless the React Compiler is on) so consumers don't re-render on every provider render.
- Consumers call `useTheme()`; they don't know whether it's context, a store, or a query — so the implementation can change freely, and tests can render the provider.

**Zustand** — when the value changes often (drag position, live prices, editor state) or many components read different slices. Components subscribe with selectors and re-render only when their slice changes:

```ts
import { create } from 'zustand'

interface CartUiState {
  isOpen: boolean
  open: () => void
  close: () => void
}

export const useCartUiStore = create<CartUiState>()((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}))

// const isOpen = useCartUiStore((s) => s.isOpen);   // select one slice
```

Export custom hooks (`useIsCartOpen`, `useCartActions`) from the store module rather than the raw store when you want the same decoupling as context. Select primitives or use `useShallow` for object slices. Stores hold client state only — the cart _contents_ from the server stay in Query. In Next.js, create stores per request (store-in-context pattern), never a module-level store holding user data on the server. Redux Toolkit remains reasonable for large teams already invested in it; don't introduce it for new work without a specific need.

## Trust boundaries: validate with Zod

Parse untrusted data where it enters: API responses (API client), form data (in the action), URL search params (`validateSearch` / parsers), environment variables (`config/env.ts`), `localStorage`, `postMessage`, webhook payloads. Define the schema once, `z.infer` the type, and let the rest of the code trust it. Zod 4 uses top-level formats (`z.email()`, `z.url()`, `z.uuid()`).

## Async UI: loading and errors

- Every async region has a `<React.Suspense fallback={<Skeleton />}>` and an error boundary (`react-error-boundary`) with a reset. For Query, wrap with `QueryErrorResetBoundary` (or call `reset` from `useQueryErrorResetBoundary`) so "Try again" refetches.
- Use `React.useTransition` / `startTransition` around navigations or filter changes so the old UI stays visible instead of re-suspending into a skeleton.
- Errors in event handlers and mutations don't reach error boundaries — show them inline (mutation `error`, action state) or via a toast.
- Cancel effects' async work with `AbortController` (ignore `AbortError`; it's not a failure).

## References

- `references/tanstack-query.md` — QueryClient defaults, optimistic updates (both forms), infinite queries, prefetch on hover, router-loader integration, SSR hydration, testing with MSW, and common mistakes.
