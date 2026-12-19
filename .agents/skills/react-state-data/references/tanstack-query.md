# TanStack Query cookbook (v5)

## Contents

1. QueryClient defaults
2. Optimistic updates
3. Infinite queries
4. Prefetching
5. Router loaders
6. SSR / Next.js hydration
7. Error reset with Suspense
8. Testing
9. Common mistakes

## 1. QueryClient defaults

```ts
// common/lib/queryClient.ts
import { QueryClient } from '@tanstack/react-query'

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
      mutations: { retry: 0 },
    },
  })

export const queryClient = createQueryClient()
```

Add `@tanstack/react-query-devtools` in development (lazy-load it so it never ships to production).

## 2. Optimistic updates

**Via variables (single component, no cache writes):**

```tsx
const addTodo = useMutation({
  mutationFn: (text: string) => apiClient.post('/todos', { text }, Todo),
  onSettled: () =>
    queryClient.invalidateQueries({ queryKey: todoKeys.lists() }),
})

return (
  <ul>
    {todos.map((todo) => (
      <TodoItem key={todo.id} todo={todo} />
    ))}
    {addTodo.isPending ? (
      <li className="opacity-50">{addTodo.variables}</li>
    ) : null}
  </ul>
)
```

**Via the cache (many components see it):**

```ts
export const useToggleLike = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (postId: string) =>
      apiClient.post(`/posts/${postId}/like`, {}, Post),
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: postKeys.detail(postId) })
      const previous = queryClient.getQueryData(postKeys.detail(postId))
      queryClient.setQueryData(postKeys.detail(postId), (old) =>
        old
          ? {
              ...old,
              liked: !old.liked,
              likeCount: old.likeCount + (old.liked ? -1 : 1),
            }
          : old,
      )
      return { previous }
    },
    onError: (_error, postId, context) => {
      if (context?.previous)
        queryClient.setQueryData(postKeys.detail(postId), context.previous)
    },
    onSettled: (_data, _error, postId) =>
      queryClient.invalidateQueries({ queryKey: postKeys.detail(postId) }),
  })
}
```

Because `postKeys.detail` comes from a `queryOptions`-typed key, `setQueryData`'s updater is typed.

## 3. Infinite queries

```ts
export const feedInfiniteQueryOptions = () =>
  infiniteQueryOptions({
    queryKey: feedKeys.all,
    queryFn: ({ pageParam, signal }) =>
      apiClient.get(`/feed?cursor=${pageParam}`, FeedPage, { signal }),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
```

Render `data.pages.flatMap((p) => p.items)`; trigger `fetchNextPage()` from an `IntersectionObserver` sentinel; virtualize long lists (`@tanstack/react-virtual`).

## 4. Prefetching

```tsx
const queryClient = useQueryClient()
;<Link
  to="/invoices/$id"
  params={{ id }}
  onMouseEnter={() => queryClient.prefetchQuery(invoiceQueryOptions(id))}
/>
```

TanStack Router's `defaultPreload: 'intent'` + loaders does this automatically.

## 5. Router loaders

```tsx
export const Route = createFileRoute('/invoices/$invoiceId')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(invoiceQueryOptions(params.invoiceId)),
  pendingComponent: InvoiceSkeleton,
  errorComponent: RouteError,
  component: InvoicePage,
})

// InvoicePage: const { invoiceId } = Route.useParams()
//              const { data } = useSuspenseQuery(invoiceQueryOptions(invoiceId))
```

The loader starts the fetch before the component renders (no waterfall); the component reads the cache. Set router `defaultPreloadStaleTime: 0` so Query, not the router, decides freshness.

## 6. SSR / Next.js hydration

Only when a Next.js client island needs Query: prefetch in the Server Component, dehydrate, and wrap the client part in `HydrationBoundary`:

```tsx
// app/feed/page.tsx (server)
const FeedPage = async () => {
  const queryClient = new QueryClient()
  await queryClient.prefetchInfiniteQuery(feedInfiniteQueryOptions())
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Feed />
    </HydrationBoundary>
  )
}
```

Create the browser QueryClient once per session inside a client provider (`React.useState(() => createQueryClient())`), never at module scope on the server.

## 7. Error reset with Suspense

```tsx
<QueryErrorResetBoundary>
  {({ reset }) => (
    <ErrorBoundary onReset={reset} FallbackComponent={ErrorFallback}>
      <React.Suspense fallback={<InvoiceSkeleton />}>
        <InvoiceDetails id={id} />
      </React.Suspense>
    </ErrorBoundary>
  )}
</QueryErrorResetBoundary>
```

## 8. Testing

- A fresh `QueryClient` per test with `retry: false` (inside the custom render helper).
- Mock the network with MSW handlers, not the query functions or `apiClient`.
- Assert what the user sees (`findByText`), including loading → data, empty, and error states.

## 9. Common mistakes

- Copying query data into `useState`/a store "to edit it" — keep a separate draft state for the form, seeded from data via `key` or initial values.
- Unstable keys (objects created with different property order are fine; _functions_ or class instances in keys are not).
- Forgetting the key includes every variable the `queryFn` uses → stale or shared cache entries.
- `refetch()` after mutations instead of invalidation.
- `staleTime: Infinity` on data other users can change.
- Calling `useQuery` with `enabled: false` and `refetch()` as a manual fetch trigger — use a mutation or `queryClient.fetchQuery` in the handler.
