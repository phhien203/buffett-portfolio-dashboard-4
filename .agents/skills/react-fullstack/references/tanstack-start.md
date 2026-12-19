# TanStack Start

TanStack Start is TanStack Router plus SSR, streaming, server functions, and server routes. It runs on Vite (so Vite+ handles it natively) and deploys anywhere through Nitro or a platform adapter. The rendering model is **isomorphic**: by default, route loaders and components run on the server for the first request and in the browser after that. Code is server-only only when you mark it that way.

Paths below follow the `tanstack-start` template from `react-project-setup`: `src/router.tsx`, `src/routes/`, `src/features/<x>/{api,server,components}`.

## Contents

1. Project wiring
2. Execution model: what runs where
3. Server functions
4. Data loading with TanStack Query
5. Mutations
6. Server routes
7. Middleware and request context
8. Selective SSR, head, errors
9. Environment variables
10. Testing
11. Checklist

## 1. Project wiring

```ts
// vite.config.ts (excerpt)
plugins: [
  nitro(),
  tanstackStart(),
  react(),
  babel({ presets: [reactCompilerPreset()] }),
  tailwindcss(),
]
```

- `tanstackStart()` (`@tanstack/react-start/plugin/vite`) must come before `react()`. `nitro()` (`nitro/vite`) produces `.output/`, which `node .output/server/index.mjs` serves. For Netlify, Cloudflare, or Vercel, replace Nitro with that platform's plugin.
- The template leaves the Start and Nitro plugins out when running Vitest. Component tests don't need SSR.
- `src/router.tsx` exports `getRouter()`. It runs once per request on the server, so the `QueryClient` is created inside it and users never share a cache. `setupRouterSsrQueryIntegration({ router, queryClient })` dehydrates the server cache into the HTML and provides `QueryClientProvider`.
- `src/routes/__root.tsx` uses `createRootRouteWithContext<{ queryClient: QueryClient }>()`. It defines `head` (meta, the stylesheet via `import appCss from '…/global.css?url'`), a `shellComponent` that renders `<html>`, `<HeadContent />`, and `<Scripts />`, plus `errorComponent` and `notFoundComponent`.
- Optional global config lives in `src/start.ts`: `export const startInstance = createStart(() => ({ requestMiddleware: […], functionMiddleware: […], defaultSsr: true }))`.

## 2. Execution model: what runs where

| Code                                                                | Runs on                                             |
| ------------------------------------------------------------------- | --------------------------------------------------- |
| Route `loader`, `beforeLoad`, components                            | server for the first request (SSR), then the client |
| `createServerFn(…).handler(…)`                                      | **server only**; the client gets a typed RPC stub   |
| Server route `handlers`                                             | server only                                         |
| `createServerOnlyFn(fn)`                                            | server only; throws if called on the client         |
| `createClientOnlyFn(fn)`                                            | client only                                         |
| `createIsomorphicFn().server(…).client(…)`                          | a different implementation per environment          |
| A module starting with `import '@tanstack/react-start/server-only'` | the build fails if client code imports it           |

Rules that follow from this:

- A loader is not a backend. Don't read the database or secrets in a loader. Call a server function from the loader instead.
- Mark modules that hold DB access or secrets with `import '@tanstack/react-start/server-only'` (the template's `server/store.ts` does).
- Code that touches `window`, `localStorage`, or `matchMedia` runs during SSR too. Read those in effects or `createClientOnlyFn`, or render a stable default first (see "Hydration" in `../SKILL.md`).

## 3. Server functions

```ts
// features/projects/server/functions.ts
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { requireUser } from '@/common/auth/server'
import { db } from '@/common/db/server'

export const getProjects = createServerFn({ method: 'GET' }).handler(
  async () => {
    const user = await requireUser()
    return db.project.findMany({ where: { ownerId: user.id } })
  },
)

const CreateProject = z.object({ name: z.string().trim().min(1).max(80) })

export const createProject = createServerFn({ method: 'POST' })
  .validator(CreateProject)
  .handler(async ({ data }) => {
    const user = await requireUser()
    return db.project.create({ data: { ...data, ownerId: user.id } })
  })
```

- Use `GET` for reads and `POST` for writes. Pass a Zod schema to `.validator()`. The input is validated on the server and `data` is typed.
- Call it as `getProjects()` or `createProject({ data: { name } })` from loaders, query functions, or event handlers. In components, wrap it with `useServerFn(createProject)` so redirects and not-found errors thrown by the server function are handled by the router.
- Server functions are public HTTP endpoints. Authenticate and authorize inside every handler (or in function middleware). Return plain serializable data, not ORM instances or secrets.
- Throw `redirect({ to: '/login' })` or `notFound()` from a handler to control navigation. Use `setResponseHeader`, `setResponseStatus`, `getCookie`, and `getRequest` from `@tanstack/react-start/server` when you need the raw request or response.

## 4. Data loading with TanStack Query

Wrap server functions in `queryOptions`, prefetch them in the loader, and read them with `useSuspenseQuery`. The SSR integration streams the cache to the client, so the browser never refetches what the server already loaded.

```ts
// features/projects/api/queries.ts
export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
}

export const projectListQueryOptions = () =>
  queryOptions({ queryKey: projectKeys.list(), queryFn: () => getProjects() })

// routes/projects.tsx
export const Route = createFileRoute('/projects')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(projectListQueryOptions()),
  component: ProjectsPage,
})
```

- Search params: `validateSearch` accepts a Zod schema directly. Feed the values that matter to the loader through `loaderDeps: ({ search }) => ({ page: search.page })`. The loader can't read `search` directly.
- For data that doesn't need a client cache, a loader can return a server function's result directly, and the component reads it with `Route.useLoaderData()`. Prefer Query once the data is mutated or shared across routes.
- Fire independent prefetches in parallel. Use `ensureQueryData` for data the page can't render without. Use `prefetchQuery` without `await` for below-the-fold data, read it with `useSuspenseQuery` under a `<React.Suspense>`, and it streams in.

## 5. Mutations

```ts
// features/projects/api/mutations.ts
export const useCreateProject = () => {
  const queryClient = useQueryClient()
  const create = useServerFn(createProject)
  return useMutation({
    mutationFn: (data: { name: string }) => create({ data }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  })
}
```

In the form, use a React 19 Action (`<form action={handleSubmit}>`). Validate `FormData` with the same Zod schema on the client for instant feedback, then `await mutation.mutateAsync(parsed.data)`. The server validates again. If server-rendered loader data, not Query, must refresh, call `router.invalidate()`.

## 6. Server routes

For non-React callers (webhooks, health checks, mobile clients, file downloads), define HTTP handlers on a file route:

```ts
// routes/api/webhooks/stripe.ts
export const Route = createFileRoute('/api/webhooks/stripe')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const event = await verifyStripeSignature(request)
        await handleStripeEvent(event)
        return new Response(null, { status: 204 })
      },
    },
  },
})
```

Your own UI should call server functions, not `fetch('/api/...')`. Server functions give you one typed call path.

## 7. Middleware and request context

- `createMiddleware({ type: 'function' }).server(async ({ next }) => next({ context: { user } }))` attaches context to server functions: `createServerFn().middleware([authMiddleware])`. Handlers then read `context.user`. This is where shared auth checks go.
- `createMiddleware().server(…)` (request middleware) runs for every request, including SSR and server routes. Use it for logging, headers, and locale. Register it globally in `src/start.ts` (`requestMiddleware`) or per server route (`server: { middleware: [...] }`).
- Use `beforeLoad` for route-level auth redirects: `beforeLoad: async () => { const user = await getSessionUser(); if (!user) throw redirect({ to: '/login' }) }`, where `getSessionUser` is a server function.

## 8. Selective SSR, head, errors

- `ssr: true` (the default) server-renders the route. `ssr: 'data-only'` runs the loader on the server but renders the component in the browser, which suits browser-only widgets. `ssr: false` makes the route fully client-side. Child routes inherit the setting and can only make it more restrictive. Set the app-wide default with `defaultSsr` in `createStart`.
- Per-route `head: ({ loaderData }) => ({ meta: [{ title: … }] })` handles SEO, and `<HeadContent />` in the shell renders it.
- `errorComponent: ({ error, reset }) => …` is the route error boundary. `error` is `unknown`, so narrow it before use. `notFound()` from a loader or server function renders the nearest `notFoundComponent`. `pendingComponent` shows while a non-prefetched loader runs.

## 9. Environment variables

Server code reads `process.env.X` inside server functions or server-only modules. Parse it with Zod in a `config/env.server.ts` marked `server-only`. The client sees only `VITE_`-prefixed variables, through `import.meta.env`. Never put a secret in a `VITE_` variable.

## 10. Testing

- Component tests (`vp test`): render feature components with props or a mocked query cache. Components that need layout go in `*.browser.test.tsx` (see `react-testing`).
- Server function logic: keep the handler body in a plain function (`server/projects.ts` → `createProjectForUser(user, input)`) and unit-test that function directly. The `createServerFn` wrapper stays a thin adapter.
- Full flows (SSR, server functions, hydration): Playwright against `vp build && node .output/server/index.mjs`. The template's e2e test signs the guestbook and runs axe.

## 11. Checklist

- [ ] QueryClient created inside `getRouter()`; SSR Query integration set up
- [ ] DB and secrets only in `server-only` modules, reached through server functions
- [ ] every server function validates input (`.validator(zod)`) and authorizes the user
- [ ] loaders prefetch with `ensureQueryData`; components use `useSuspenseQuery`
- [ ] mutations invalidate query keys (or `router.invalidate()` for loader data)
- [ ] browser-only code is in effects, `createClientOnlyFn`, or `ssr: 'data-only'` routes
- [ ] `head`, `errorComponent`, and `notFoundComponent` on significant routes
