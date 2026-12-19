---
name: react-performance
description: >-
  React performance work in the right order — measure first (React DevTools Profiler, Performance panel, Core Web Vitals: LCP, INP, CLS), focus on critical flows, restructure the tree before memoizing (move state down, children as props, split at change boundaries), React Compiler 1.0 and what it doesn't fix, when manual useMemo/useCallback/React.memo still matter, useTransition/useDeferredValue for responsive input, code splitting at route/component/library level, list virtualization, AbortController for stale requests, bundle analysis, useLayoutEffect for flicker, streaming SSR, and Web Workers. Use this skill whenever the user reports a slow page, laggy typing, too many re-renders, large bundles, poor Lighthouse/Web Vitals scores, or asks whether to add memo/useMemo/useCallback — and before adding memoization anywhere.
---

# React Performance

Build it clean first, then measure, then fix the measured bottleneck with the cheapest change that works. Most "React is slow" problems are solved by restructuring the tree or fixing business logic, not by memoization.

## 1. Measure before you touch anything

- **Reproduce** on a realistic device: Chrome DevTools → Performance with 4–6× CPU throttling, a production build (`vp build && vp preview`, or `next build && next start`) — dev builds are much slower and misleading.
- **React DevTools Profiler**: record the slow interaction; look at which components render, how often, and why ("Why did this render?" setting). The React Performance tracks in the Chrome Performance panel show scheduler and component work in context.
- **Field metrics**: LCP (loading), INP (responsiveness — the one React apps usually fail), CLS (stability). Collect with the `web-vitals` library or your RUM tool; Lighthouse is a lab signal only.
- Write down the number before and after each change. If a change doesn't move the number, revert it.

Prioritize the flows users hit every day and the ones tied to revenue (search, checkout, the main dashboard). A slow settings page visited weekly can wait.

## 2. The optimization ladder

Work down in order; stop when the measurement is good.

1. **Fix the work itself.** Expensive filtering/sorting on every render, O(n²) lookups (build a `Map`), redundant requests, rendering 5,000 rows. This is the most common real bottleneck. Paginate or **virtualize** long lists (`@tanstack/react-virtual`); debounce/throttle high-frequency events; move heavy computation to a Web Worker.
2. **Move state down.** State that only one part of the UI uses lives in that part, so siblings don't re-render.
3. **Pass children as props.** A stateful wrapper that receives `children` doesn't re-render them (they were created by its parent).
4. **Split at the change boundary.** Separate the frequently updating piece (a ticker, a timer, a cursor position) from the static rest. For high-frequency shared state use a store with selectors (Zustand) instead of context.
5. **Stable references** — hoist static objects/arrays/functions to module scope.
6. **Memoize** (`useMemo`, `useCallback`, `React.memo`) — only where the Profiler shows a costly render with unchanged inputs, and ideally only where the Compiler couldn't.

```tsx
// ✕ scroll state at page level re-renders the expensive list on every scroll event
const Page = () => {
  const [scrollY, setScrollY] = React.useState(0)
  // …listener updating scrollY
  return (
    <>
      <Header isCompact={scrollY > 100} />
      <ProductGrid />
    </>
  )
}

// ✓ state moved into the only component that needs it
const ScrollAwareHeader = () => {
  const isCompact = useScrollPast(100) // returns a boolean, so it only changes at the threshold
  return <Header isCompact={isCompact} />
}

const Page = () => (
  <>
    <ScrollAwareHeader />
    <ProductGrid />
  </>
)
```

Note the second improvement: `useScrollPast` returns a _boolean_, so the header re-renders twice per crossing instead of on every pixel. Derive the coarsest value consumers need.

## 3. React Compiler

The React Compiler (1.0, stable) auto-memoizes components, hook results, JSX, inline callbacks, and object literals at build time. It's enabled in the `react-project-setup` templates (Vite: `@rolldown/plugin-babel` + `reactCompilerPreset()`; Next: `reactCompiler: true`). With it on:

- Don't add `useMemo`/`useCallback`/`React.memo` by reflex — write plain code; the Compiler handles the everyday cases.
- It only optimizes code that follows the **Rules of React**: pure render, no mutation of props/state, no reading refs during render, hooks called unconditionally. Code that breaks the rules is silently skipped — the lint rules (`react/rules-of-hooks`, `exhaustive-deps`) and the Compiler's diagnostics (`logDiagnostics` in the Vite plugin) tell you where.
- It does **not** fix: expensive work inside a single render that must run (use a worker or reduce the work), unstable values coming from outside React, context churn (every consumer still re-renders on a new value), huge lists (virtualize), or effects that fire too often (fix dependencies).
- Keep manual memoization where a third-party API needs a stable identity (an effect dependency, a subscription, a `useSyncExternalStore` selector) or where the Profiler still shows a problem. To opt a component out while debugging: `'use no memo'`.
- In code without the Compiler, the manual rules apply: `useMemo` for genuinely expensive derived values, `useCallback` for functions passed to `React.memo` children or used as effect dependencies, `React.memo` only on components that render often with the same props and are expensive.

## 4. Keep input responsive (INP)

When typing or clicking triggers a slow render, mark the slow part non-urgent instead of debouncing the input:

```tsx
const ProductSearch = ({ products }: { products: Product[] }) => {
  const [query, setQuery] = React.useState('')
  const deferredQuery = React.useDeferredValue(query) // slow list renders with the previous value first
  const isStale = query !== deferredQuery

  return (
    <>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search products"
      />
      <ProductResults
        query={deferredQuery}
        products={products}
        aria-busy={isStale}
      />
    </>
  )
}
```

`ProductResults` must skip re-rendering when its props are unchanged (automatic with the Compiler; `React.memo` without it), otherwise deferring buys nothing. Use `React.startTransition` / `React.useTransition` around state updates that trigger expensive renders or navigation (`isPending` drives a subtle indicator). Transitions keep the current UI on screen instead of falling back to a Suspense skeleton.

## 5. Ship less JavaScript

- **Route-level splitting** is the default: TanStack Router with `autoCodeSplitting` (template default), `React.lazy` routes in React Router, automatic per-route in Next.js.
- **Component-level**: lazy-load heavy, intent-triggered UI (rich-text editor, chart, map, modal with a big form) — `const Editor = React.lazy(() => import('./Editor'))` inside `<React.Suspense>`, mounted only when needed. In Next.js, `next/dynamic`.
- **Library-level**: `const { jsPDF } = await import('jspdf')` inside the click handler that needs it.
- Don't over-split into tiny chunks; HTTP/2 handles many requests, but each lazy boundary adds a loading state to design.
- **Analyze the bundle** regularly (Vite 8 / Rolldown: `rollup-plugin-visualizer`; Next: `@next/bundle-analyzer`). Look for duplicate libraries, a whole icon set, moment/lodash (use `date-fns`/native, `es-toolkit` or per-function imports), polyfills you don't need. Check size before adding a dependency. Consider a size budget in CI.
- In Next.js, the biggest lever is keeping components on the server — every `'use client'` you push down the tree removes JavaScript (see `react-fullstack`).
- Images: modern formats (AVIF/WebP), explicit `width`/`height` (prevents CLS), `loading="lazy"` below the fold, `fetchpriority="high"` for the LCP image (`next/image` handles most of this).

## 6. Async correctness is performance

- Cancel stale requests: TanStack Query does it when you pass `signal` to the fetcher; in hand-written effects use `AbortController` and abort in the cleanup.
- Avoid request waterfalls: route loaders / prefetch on hover, parallel `Promise.all`, sibling Suspense boundaries; in RSC fetch in parallel on the server.
- Stream: nested `<Suspense>` boundaries let the shell paint immediately while slow sections arrive (SSR/RSC), with skeletons matching the final layout to keep CLS at zero.

## 7. Visual stability

Measure-then-position work (tooltips, popovers, auto-sizing textareas) belongs in `React.useLayoutEffect`, which runs before paint, so the user never sees the wrong position. Use it only for that — it blocks painting. Prefer CSS (anchor positioning, container queries, `aspect-ratio`) or a positioning library (Floating UI) over manual measurement.

## Review checklist

- [ ] Is there a measurement showing a problem, on a production build?
- [ ] Is the expensive part the work itself (data size, algorithm) rather than React?
- [ ] Could state move down, or content pass through as `children`?
- [ ] Is the Compiler on, and is this code Rules-of-React clean so it can optimize it?
- [ ] For laggy input: deferred value / transition rather than debounce?
- [ ] Is heavy, rarely used code lazy-loaded?
- [ ] After the change, did the number improve? Keep it only if yes.
