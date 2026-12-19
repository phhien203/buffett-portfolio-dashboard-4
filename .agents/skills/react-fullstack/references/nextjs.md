# Next.js App Router (RSC)

In an RSC app the first question for any component is _where does this code run?_ Server Components are the default: they can be `async`, read data directly, keep secrets, and ship **zero JavaScript**. Client Components (`'use client'`) are opt-in islands for state, effects, event handlers, and browser APIs. The lower the client boundary sits in the tree, the less JavaScript users download.

Paths below follow `react-architecture`: route files in `src/app/`, domain code in `src/features/<x>/` (server-only code in `features/<x>/server/`).

## Contents

1. The boundary rules
2. Data fetching
3. Cache Components
4. Mutations: Server Actions
5. Route files
6. Checklist

## The boundary rules

1. Server Components can render Client Components.
2. Client Components **cannot import** Server Components. They can _render_ them when passed as `children` or other props from a server parent.
3. Props crossing server → client must be serializable: primitives, plain objects/arrays, `Date`, `Map`, `Set`, `BigInt`, typed arrays, Promises, JSX, and Server Actions. Not: class instances, regular functions, symbols. ("Functions cannot be passed directly to Client Components" means you passed a callback — make it a Server Action, or move the logic into the client component.)
4. `'use client'` marks an entry point: everything that file imports becomes client code. Put it on the leaf (the button, the form, the chart), not the page or layout.
5. Server-only modules (DB, secrets, Server Action internals) start with `import 'server-only'` so an accidental client import fails the build. Client-only modules can use `import 'client-only'`.

```tsx
import { Tabs } from '@/common/components/tabs' // 'use client' inside
// src/app/dashboard/page.tsx — Server Component: fetches, composes
import { ReportsPanel } from '@/features/reports'

const DashboardPage = async () => (
  <Tabs labels={['Reports', 'Activity']}>
    {/* Server Components rendered on the server, passed through the client Tabs as children */}
    <ReportsPanel />
    <ActivityFeed />
  </Tabs>
)

export default DashboardPage
```

Providers that need client state (theme, Query client) go in one `'use client'` `Providers` component rendered in the root layout around `{children}` — children stay Server Components.

## Data fetching

- Fetch where the data is used, in async Server Components. `fetch` calls and `React.cache`-wrapped functions are deduplicated per request, so two components asking for the current user cost one query — no prop drilling of fetched data needed.
- Avoid waterfalls: start independent requests together (`const [a, b] = await Promise.all([getA(), getB()])`), or split into sibling components each under its own `<Suspense>` so they stream independently.
- Pass a _promise_ to a Client Component and unwrap it with `React.use()` when the client needs server data without blocking the server render:

```tsx
// server
;<React.Suspense fallback={<CommentsSkeleton />}>
  <Comments commentsPromise={getComments(postId)} />
</React.Suspense>

// client
;('use client')
export const Comments = ({
  commentsPromise,
}: {
  commentsPromise: Promise<Comment[]>
}) => {
  const comments = React.use(commentsPromise)
  // …interactive list
}
```

- Data-access functions live in `features/<x>/server/` (`import 'server-only'`), check authorization themselves, and return plain serializable objects (DTOs) — never whole ORM rows with secrets.

## Cache Components (`cacheComponents: true`)

With Cache Components on (the template's default), nothing is cached implicitly. A route prerenders a static shell; anything request-specific must be inside `<Suspense>`; anything you want cached is marked explicitly:

```ts
// features/products/server/queries.ts
import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'

export const getProduct = async (id: string) => {
  'use cache'
  cacheLife('hours')
  cacheTag(`product:${id}`, 'products')
  return db.product.findUnique({ where: { id } })
}
```

- Request APIs (`cookies()`, `headers()`, `searchParams`, `connection()`) make a component dynamic → wrap it in `<Suspense fallback={…}>`. Use `await connection()` to mark per-request data that doesn't touch a request API (e.g. an uncached DB read). Without it the data is captured at build time.
- `'use cache'` functions can't read cookies/headers directly — read them outside and pass values as arguments (they become part of the cache key).
- The template also sets `partialPrefetching: true`: `<Link>` prefetches only the static shell, never dynamic data. Next.js warns when `cacheComponents` is on and `partialPrefetching` is unset; set it to `false` only when migrating an older Cache Components app.
- Next.js reports "Uncached data was accessed outside of <Suspense>" at build time — fix by adding a Suspense boundary or `'use cache'`, not by disabling the feature.

## Mutations: Server Actions

```ts
// features/projects/server/actions.ts
'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireUser } from '@/common/auth/server' // session helper — cross-cutting, so it lives in common/

const CreateProject = z.object({ name: z.string().trim().min(1).max(80) })

export interface CreateProjectState {
  errors?: { name?: string[] }
  message?: string
}

export const createProject = async (
  _prev: CreateProjectState,
  formData: FormData,
): Promise<CreateProjectState> => {
  const user = await requireUser() // Actions are public HTTP endpoints: authenticate + authorize every call
  const parsed = CreateProject.safeParse(Object.fromEntries(formData))
  if (!parsed.success)
    return { errors: z.flattenError(parsed.error).fieldErrors }

  const project = await db.project.create({
    data: { ...parsed.data, ownerId: user.id },
  })
  updateTag('projects') // read-your-own-writes: the next render sees fresh data
  redirect(`/projects/${project.id}`)
}
```

```tsx
// features/projects/components/CreateProjectForm.tsx
'use client'

import * as React from 'react'

import { createProject } from '../server/actions'

export const CreateProjectForm = () => {
  const [state, formAction, isPending] = React.useActionState(createProject, {})
  return (
    <form action={formAction}>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" required aria-describedby="name-error" />
      {state.errors?.name ? (
        <p id="name-error" role="alert">
          {state.errors.name[0]}
        </p>
      ) : null}
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating…' : 'Create'}
      </button>
    </form>
  )
}
```

- Validate with Zod and authorize inside every action — the client can call it with anything.
- Refresh caches after writes: `updateTag(tag)` in actions for immediate consistency, `revalidateTag(tag, 'max')` for stale-while-revalidate, `revalidatePath('/path')` when you don't use tags.
- `useFormStatus` (from `react-dom`) gives descendants of the form the pending state; `React.useOptimistic` shows the expected result immediately.
- Forms work before hydration (progressive enhancement) when the action is passed straight to `<form action>`.
- Route handlers (`app/api/**/route.ts`) are for non-React callers: webhooks, mobile clients, third parties, file downloads. Don't build `/api` routes + client `fetch` for your own UI's mutations.

## Route files

| File               | Role                                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.tsx`         | the route's UI (default export, Server Component)                                                                                                         |
| `layout.tsx`       | persistent shell; doesn't re-render on navigation between its children                                                                                    |
| `loading.tsx`      | Suspense fallback for the segment (prefer granular `<Suspense>` inside the page for partial streaming)                                                    |
| `error.tsx`        | segment error boundary — must be `'use client'`, receives `error` + `reset`                                                                               |
| `not-found.tsx`    | rendered by `notFound()` and unmatched URLs                                                                                                               |
| `global-error.tsx` | errors in the root layout                                                                                                                                 |
| `route.ts`         | HTTP handler                                                                                                                                              |
| `src/proxy.ts`     | runs before matched requests (auth gate, rewrites, headers) — named `middleware.ts` before Next 16; keep it light and use `matcher` to skip static assets |

Dynamic segments: `params` and `searchParams` are **Promises** — `await` them. Use the generated helper types:

```tsx
const ProjectPage = async ({ params }: PageProps<'/projects/[id]'>) => {
  const { id } = await params
  const project = await getProject(id)
  if (!project) notFound()
  return <ProjectView project={project} />
}

export const generateMetadata = async ({
  params,
}: PageProps<'/projects/[id]'>): Promise<Metadata> => {
  const project = await getProject((await params).id) // deduped with the page's call
  return { title: project?.name ?? 'Project' }
}

export default ProjectPage
```

`typedRoutes: true` type-checks `<Link href>` and `router.push`. Keep route files thin; the work happens in features.

Hydration mismatches: see the section in `../SKILL.md`.

## Checklist

- [ ] page/layout are Server Components; `'use client'` only on interactive leaves
- [ ] no functions or class instances passed to Client Components (except Server Actions)
- [ ] independent data fetched in parallel or in sibling Suspense boundaries
- [ ] request-specific data under `<Suspense>`; cached data marked `'use cache'` with tags
- [ ] every Server Action validates input (Zod) and authorizes the user, then updates tags/paths
- [ ] `server-only` on data-access modules; secrets never in `NEXT_PUBLIC_*`
- [ ] `error.tsx` / `not-found.tsx` / skeletons for each significant segment
