---
name: react-fullstack
description: >-
  Full-stack React with TanStack Start and Next.js 16 App Router. Choose the rendering strategy (SPA, SSR, streaming, static, RSC, partial prerendering), decide what runs on the server and what in the browser, fetch data without waterfalls, and write mutations as server functions (Start) or Server Actions (Next) with validation and authorization. Also covers caching (TanStack Query SSR integration, Next Cache Components with 'use cache', updateTag), streaming with Suspense, keeping secrets server-only, route-level errors, not-found, metadata/head, middleware/proxy, API/server routes, and hydration mismatches. Use this skill whenever working in a TanStack Start or Next.js project, or any SSR/RSC React app: writing routes, loaders, pages, or layouts, choosing server vs client, adding a form or mutation, caching, auth gating, env vars, errors like "Functions cannot be passed to Client Components" or hydration warnings, or choosing between Start, Next.js, and a Vite SPA.
---

# Full-stack React (TanStack Start · Next.js)

Both frameworks render React on the server and give you a typed, server-side way to mutate data without hand-writing an API. They differ in how you place the line between server and client:

|                    | TanStack Start                                                                                                          | Next.js App Router                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Model              | **Isomorphic**: loaders and components SSR on the first request, then run in the browser. Server-only code is explicit. | **Server-first (RSC)**: components are Server Components unless marked `'use client'`. |
| Server code        | `createServerFn` (typed RPC), server routes, middleware                                                                 | async Server Components, Server Actions (`'use server'`), route handlers               |
| Data on the client | TanStack Query, prefetched in loaders, SSR-dehydrated                                                                   | props from Server Components; `React.use(promise)`; Query for client islands           |
| Routing            | TanStack Router: fully type-safe params and search, file-based                                                          | file-system `app/` with `typedRoutes`                                                  |
| Caching            | you choose: Query `staleTime` / invalidation                                                                            | Cache Components: `'use cache'`, `cacheLife`, `cacheTag`, `updateTag`                  |
| Build / deploy     | Vite (Vite+ native) → Nitro `.output/`, or a platform adapter                                                           | Next build (Turbopack); best on Vercel, self-host via `next start`                     |
| Server Components  | experimental                                                                                                            | stable, the default                                                                    |

**Choosing.** Pick **TanStack Start** when you want type-safe routing and search params end to end, an app-like UX with a client cache, Vite tooling, and freedom in deployment. Pick **Next.js** for RSC-heavy pages that should ship little JavaScript, content- and SEO-heavy sites with partial prerendering, or the Vercel/Next ecosystem. Pick a **Vite SPA** (`react-project-setup`) for authenticated dashboards that need no SSR. Both full-stack templates are in `react-project-setup` (`--template tanstack-start | nextjs`).

Read the framework reference before writing framework code:

- **`references/tanstack-start.md`**: wiring, execution model, server functions, Query SSR integration, mutations, server routes, middleware, selective SSR, env, testing.
- **`references/nextjs.md`**: the server/client boundary, data fetching, Cache Components, Server Actions, route files, proxy.

## Principles that apply to both

1. **Server code is explicit and validated.** Server functions and Server Actions are public HTTP endpoints, whatever the UI looks like. Validate every input with Zod, authenticate and authorize inside the function (or its middleware), and return plain serializable DTOs, never ORM objects or secrets.
2. **Secrets never reach the client bundle.** Mark DB access and secret-reading modules server-only (`import '@tanstack/react-start/server-only'` / `import 'server-only'`). Validate env vars with Zod in a server-only config module. Client-visible variables carry a prefix (`VITE_` / `NEXT_PUBLIC_`) and must never be secret.
3. **Fetch early, in parallel, close to the route.** Start loaders prefetch with `ensureQueryData`; Next Server Components `await Promise.all([...])`. Split slow, independent sections into sibling `<React.Suspense>` boundaries so they stream in. A page-level spinner waiting on every request is the anti-pattern.
4. **Mutate on the server, then refresh what changed.** Use a server function plus `invalidateQueries` (Start), or a Server Action plus `updateTag`/`revalidatePath` (Next). Use React 19 form Actions for the UI: `useActionState`, `useFormStatus`, `useOptimistic`.
5. **Keep route files thin.** They connect URL, params, data prefetching, metadata, and error/not-found UI to feature components that live in `src/features/` (see `react-architecture`).
6. **Every significant route has error, not-found, and loading UI.** Error boundaries catch rendering and loader errors. Mutation errors are shown inline from action or mutation state.
7. **The first frame must match.** Server HTML and the first client render must be identical (next section).

## Hydration mismatches

The usual causes: `Date.now()` or locale formatting during render, `Math.random()` or ad-hoc IDs (use `React.useId()`), `typeof window` branches, reading `localStorage` or `matchMedia` during render, and extensions or third-party scripts that inject DOM.

Fixes, best first:

1. Render the same output on both sides, then update after mount (an effect, or `React.useSyncExternalStore` with a `getServerSnapshot`).
2. Compute the value on the server and pass it down (for example, a formatted date string).
3. Render the widget client-only: Start `ssr: 'data-only'` or `createClientOnlyFn`; Next `next/dynamic(…, { ssr: false })` inside a Client Component.
4. For a single unavoidable node, such as a relative timestamp, put `suppressHydrationWarning` on that element.

For the theme flash, set the theme class on the server from a cookie, or use a tiny blocking script.

## Auth gating

Check auth in the server code path itself, not only in the UI. In Start, use function middleware on server functions and `beforeLoad` + `redirect()` on protected routes. In Next, check inside every Server Action and data-access function, and use `proxy.ts` only as a coarse first gate. Hiding a button is a UX choice, not access control.

## Checklist for a new route

- [ ] data prefetched at the route (loader / Server Component), independent requests in parallel
- [ ] slow sections in their own Suspense boundary with a layout-matching skeleton
- [ ] mutations validated and authorized on the server, followed by targeted cache invalidation
- [ ] secrets and DB access only in server-only modules
- [ ] `head`/`generateMetadata`, plus error and not-found UI
- [ ] e2e test for the flow if it is business-critical (see `react-testing`)
