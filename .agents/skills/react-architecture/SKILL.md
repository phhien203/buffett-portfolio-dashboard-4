---
name: react-architecture
description: >-
  Structure of a React codebase (Vite SPA, TanStack Start, Next.js) — feature (domain) folders instead of components/hooks/utils folders, the `common/` module, one-way dependency rules (features import only themselves, `common/`, and workspace packages — never each other), colocation, thin route files, adapters around third-party libraries, where business logic lives, typed constants instead of magic strings, route registries, null-safe utilities, and where error boundaries and Suspense boundaries go. Use this skill whenever deciding where a new file, hook, component, or helper should live, creating a new feature or page, reorganizing folders, reviewing imports between modules, wrapping a library, or when the user asks about project structure, scalability, or "how should I organize this" in React or Next.js.
---

# React Architecture

Folder structure is a contract: get it right and the tree tells every future contributor where code goes. The rules below are defaults — break one deliberately when the codebase gives you a reason, never by accident.

Paths assume the app lives in `apps/<app>/` of a pnpm workspace (see `react-project-setup`), with the `@/` alias pointing at `apps/<app>/src`.

## The shape of `src/`

**Vite SPA**

```
src/
├── app/                  shell: App.tsx, AppProviders.tsx, router.ts — composes features, owns nothing
├── routes/               URL → feature page wiring (file-based router); thin, no logic
├── features/             one folder per domain — the bulk of the code
│   ├── billing/
│   │   ├── api/              queries.ts (queryOptions + keys), mutations.ts, schemas (Zod)
│   │   ├── components/       used only by billing
│   │   ├── hooks/            useInvoiceTotals.ts …
│   │   ├── utils/            billing-specific pure functions
│   │   ├── BillingPage.tsx
│   │   ├── BillingPage.test.tsx
│   │   └── index.ts          the feature's public surface
│   └── account/
├── common/               cross-cutting, domain-free code
│   ├── components/           generic UI: button/, dialog/, error-fallback/ (or shadcn's ui/)
│   ├── hooks/                useMediaQuery, useDebouncedValue
│   ├── lib/                  apiClient.ts, queryClient.ts, cn.ts — adapters over libraries
│   ├── utils/                formatCurrency, formatDate (pure, null-safe)
│   └── constants/
├── config/               env.ts — Zod-validated environment, the only reader of import.meta.env
├── mocks/                MSW handlers shared by dev and tests
├── test/                 setup.ts, render.tsx (custom render with providers)
└── styles/               global.css (Tailwind @theme tokens)
```

**TanStack Start** — the Vite SPA shape plus server code: `src/router.tsx` (`getRouter()`), `src/routes/` (file routes, including `api/` server routes), and per feature `server/functions.ts` (`createServerFn`) next to `api/queries.ts` (query options that call those functions). Server-only modules start with `import '@tanstack/react-start/server-only'`.

**Next.js App Router** — same `features/`, `common/`, `config/`, `test/`; the router is `src/app/`, and route files (`page.tsx`, `layout.tsx`, …) stay thin: they read params, call into a feature, and render feature components. Server-only code sits in `features/<x>/server/` (data access + Server Actions) and starts with `import 'server-only'`.

Why features: a change to "billing" happens in one folder. Folders by technical role (`components/`, `hooks/`, `containers/`) scatter one feature across five directories, so every change touches all of them and nobody can delete a feature cleanly.

## Dependency rules

```
app/, routes/  ──►  features/*  ──►  common/  ──►  packages/* (workspace) ──► node_modules
                       ✕ features/a ──► features/b
```

1. A feature imports from itself, `@/common/…`, `@/config/…`, and workspace packages. **Never from another feature.** Inside a feature, use relative imports (`./components/InvoiceRow`) so the folder stays movable.
2. `common/` and `packages/` never import from `features/` or `app/` — generic code can't know about the domain.
3. `app/` and `routes/` may import any feature's public surface (`@/features/billing`), not its internals.
4. A feature's `index.ts` exports only what the outside needs: the page component, query options a route loader prefetches, maybe a type. Keep it small — it's the feature's API.

These are enforced by `no-restricted-imports` overrides in the root `vite.config.ts` (`react-project-setup`), so a violation fails `vp check`. If a rule is in the way, the code is in the wrong place — move it rather than disabling the rule.

**When two features need the same thing**, decide what it is:

- Generic (a `DataTable`, `formatMoney`, `useDisclosure`) → move it to `common/`.
- Domain data another feature needs (account page shows the current plan from billing) → the _route_ or _page_ composes both features, passing data down; or extract the shared domain piece (types, query options) into `common/` only if it truly has no owner. Don't create a back door.
- Grows big or is needed by another app → `packages/<name>`.

## Colocation (Locality of Behavior)

Start local, promote only on the second use. A new helper, hook, or subcomponent goes next to the file that uses it. It moves up — to the feature's `hooks/`/`utils/`, then to `common/`, then to a package — only when a second consumer appears. Tests (`X.test.tsx`), stories (`X.stories.tsx`) and styles sit beside their component, never in a parallel `__tests__/` tree.

Small components stay single files. Give a component its own folder once it has subcomponents, a test, or stories:

```
common/components/dialog/
├── Dialog.tsx
├── DialogTitle.tsx
├── Dialog.test.tsx
├── Dialog.stories.tsx
└── index.ts              export { Dialog } from './Dialog'
```

Avoid deep barrel files that re-export whole trees — one `index.ts` per component folder or feature is enough.

## Where logic lives

| Kind                                               | Home                                                                                                  | Example                               |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Rendering                                          | component                                                                                             | `<InvoiceRow />`                      |
| Stateful UI logic, effects, composition of hooks   | custom hook, colocated                                                                                | `useInvoiceFilters()`                 |
| Business rules (pricing, eligibility, permissions) | pure functions in the feature (`utils/` or `domain.ts`), called by hooks                              | `calculateDiscount(total)`            |
| Server data (fetch, cache, mutate)                 | `features/<x>/api/` with TanStack Query `queryOptions`, or Server Components / Server Actions in Next | `invoiceQueryOptions(id)`             |
| Generic helpers                                    | `common/utils/` — pure, null-safe, no business rules                                                  | `formatCurrency(value)`               |
| Talking to the outside world                       | adapters in `common/lib/`                                                                             | `apiClient`, analytics, feature flags |

Keep utilities free of business rules: `formatCurrency` formats; `calculateDiscount` decides. Business rules change on a different schedule than formatting, and pure functions test without rendering anything.

**Null-safe utilities**: formatters accept `null | undefined` and always return the same type with one agreed fallback, so call sites never branch:

```ts
const FALLBACK = '—'

export const formatCurrency = (
  value: number | null | undefined,
  currency = 'USD',
): string => {
  if (value == null || Number.isNaN(value)) return FALLBACK
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
    value,
  )
}
```

## Wrap third-party libraries

Anything you might swap or configure centrally gets a thin adapter in `common/` that the rest of the app imports instead of the library: the HTTP client (`common/lib/apiClient.ts`), UI kit primitives (`common/components/button` wrapping Radix/shadcn/MUI), date handling, analytics, feature flags, toasts. Migrating then touches one file. Don't wrap libraries that _are_ the architecture (React, TanStack Query, the router) — wrap the _calls_ (query option factories), not the library.

Generic vs domain components: a generic `Button` knows nothing about the product; a domain `BackToInvoicesButton` composes `Button` with navigation. Generic components live in `common/components/` (or a `packages/ui`), domain ones in their feature.

## Constants, not magic strings

Finite sets of values become typed `as const` objects with a separate label map, so typos are compile errors and renames are one line:

```ts
// features/support/constants.ts
export const ticketType = {
  remoteHands: 'REMOTE_HANDS',
  billing: 'BILLING',
  other: 'OTHER',
} as const
export type TicketType = (typeof ticketType)[keyof typeof ticketType]

const ticketTypeLabel: Record<TicketType, string> = {
  [ticketType.remoteHands]: 'Remote hands',
  [ticketType.billing]: 'Billing',
  [ticketType.other]: 'Other',
}
export const getTicketTypeLabel = (type: TicketType) => ticketTypeLabel[type]
```

**Routes**: with a file-based, typed router (TanStack Router, Next.js with `typedRoutes`), the filesystem is the registry — use typed `<Link to="/billing/$invoiceId" params={…}>` / `href` and don't add a parallel paths object. With a code-based or untyped router (React Router SPA mode), keep one `common/constants/paths.ts` registry and reference it from routes, links, redirects, and tests.

## Resilience boundaries

Decide boundaries at the architecture level, not per component:

- **Error boundaries**: one at the app root (last resort), one per route/layout (Next.js `error.tsx`, router `errorComponent`), and one around each independent widget that can fail on its own (a chart, a third-party embed) so one failure doesn't blank the page. Use `react-error-boundary`; report errors in `onError`; offer a reset. Error boundaries don't catch event-handler or async errors — handle those where they happen (mutation `onError`, try/catch in actions).
- **Suspense boundaries**: wrap each region that loads independently, with a skeleton matching the final layout. Nest them so the shell renders immediately and slow sections stream in. A page-level spinner that waits for every query is the anti-pattern.

## State placement (summary)

State has an owner: keep it in the lowest component that needs it, lift to the closest common ancestor only when siblings need it, and reach for context/stores only for genuinely app-wide client state. Server data belongs to the data layer (TanStack Query or RSC), not to a global store. Details in `react-state-data`.

## Checklist for a new feature

- [ ] `features/<domain>/` with an `index.ts` exporting only the page and anything routes need
- [ ] route file is thin: params → prefetch (loader) → feature page
- [ ] API calls in `api/` with Zod-validated responses and `queryOptions` factories
- [ ] no imports from other features; shared bits promoted to `common/`
- [ ] error boundary + Suspense boundary at the route; skeleton for each independent region
- [ ] tests beside the code (see `react-testing`)
