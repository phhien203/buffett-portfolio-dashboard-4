---
name: react-components
description: >-
  Designing and writing React 19 components — composition over configuration, small single-responsibility components (≈≤5 props, ≈≤150 lines), stateful vs stateless split, custom hooks as the unit of logic reuse, compound components, children/slots to avoid prop drilling, useReducer wrapped in a hook, avoiding unnecessary effects, stale closures and useEffectEvent, refs as props, controlled vs uncontrolled inputs, keys, accessibility, and TypeScript prop typing. Use this skill whenever creating, refactoring, splitting, or reviewing a React component or custom hook — including "this component is too big", "how do I share this logic", prop drilling, effects that sync state, or building reusable UI like modals, tabs, cards, tables, and forms.
---

# React Components

Most components that grow painful are doing three jobs at once: fetching, deciding, rendering. Split them along those lines, let composition carry the structure, and keep each piece small enough to read in one pass. Follow `react-conventions` for imports (`import * as React from 'react'`), file layout, and naming.

## Sizing heuristics

- **Props ≤ ~5.** More usually means the component does two things, or related values should travel as one object (`address: Address` instead of street/city/zip). Low-level primitives that spread native props (`...rest` of `React.ComponentProps<'input'>`) are the exception.
- **≤ ~150 lines.** Past that, extract a hook (logic) or child components (markup).
- **One responsibility.** If you need "and" to describe it, split it.
- **Readable top to bottom**: hooks → derived values → handlers → guard clauses → JSX.

These are smell tests, not laws: a form field may need ten props; a marketing hero may be 250 lines of markup. Violate them on purpose.

## The split: hooks for logic, components for rendering

```tsx
// useInvoiceFilters.ts — logic, testable without a DOM
export const useInvoiceFilters = (invoices: Invoice[]) => {
  const [status, setStatus] = React.useState<InvoiceStatus | 'all'>('all')
  const [query, setQuery] = React.useState('')

  const visible = invoices.filter(
    (invoice) =>
      (status === 'all' || invoice.status === status) &&
      invoice.customer.toLowerCase().includes(query.toLowerCase()),
  )

  return { status, setStatus, query, setQuery, visible }
}

// InvoiceList.tsx — rendering
export const InvoiceList = ({ invoices }: InvoiceListProps) => {
  const { status, setStatus, query, setQuery, visible } =
    useInvoiceFilters(invoices)

  if (invoices.length === 0) return <EmptyState title="No invoices yet" />

  return (
    <section aria-labelledby="invoices-title">
      <h2 id="invoices-title">Invoices</h2>
      <InvoiceFilters
        status={status}
        onStatusChange={setStatus}
        query={query}
        onQueryChange={setQuery}
      />
      <InvoiceTable invoices={visible} />
    </section>
  )
}
```

- Custom hooks are _the_ reuse mechanism. Don't write HOCs or render-prop components for logic sharing.
- Prefer **stateful/stateless** over container/presentational: put each piece of state in the component that owns it (a `ToggleButton` owns its `isOpen`; a `Form` owns values and validation; an `Input` renders and reports changes). Don't funnel everything through one "smart" container.
- A hook returns only what callers need. Name it for what it does (`useInvoiceFilters`), not how (`useInvoiceState`).
- Pure helpers that don't close over props/state live outside the component (module scope), not inside it.

## Composition over configuration

When each new design requirement adds a boolean or string prop (`showHeader`, `confirmText`, `footerVariant`…), switch to composition: accept `children` or named slots and let the caller arrange the pieces.

```tsx
// ✕ configuration: grows a prop for every design tweak
<Modal title="Delete project?" showFooter confirmText="Delete" onConfirm={remove} onCancel={close} />

// ✓ composition: compound components share state through private context
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <Dialog.Title>Delete project?</Dialog.Title>
  <Dialog.Body>This removes all deployments.</Dialog.Body>
  <Dialog.Footer>
    <Button variant="ghost" onClick={close}>Cancel</Button>
    <Button variant="danger" onClick={remove}>Delete</Button>
  </Dialog.Footer>
</Dialog>
```

Build compound components with a private context and `Object.assign` — see `references/patterns.md#compound-components` for the full typed implementation. For complex interactive widgets (dialog, popover, combobox, tabs, menus), build on accessible headless primitives (Radix / React Aria / Base UI, usually via shadcn/ui copied into `common/components/ui`) instead of hand-rolling focus management and ARIA.

**Composition also fixes prop drilling and re-renders.** Before reaching for context or `memo`, move state down into a small wrapper and pass the unrelated parts as `children` — elements created by the parent don't re-render when the wrapper's state changes:

```tsx
const HoverCard = ({ children }: { children: React.ReactNode }) => {
  const [isHovered, setIsHovered] = React.useState(false)
  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {children}
      {isHovered && <Tooltip />}
    </div>
  )
}

// <Header /> and <Content /> don't re-render on hover
const Page = () => (
  <HoverCard>
    <Header />
    <Content />
  </HoverCard>
)
```

Layout components (`<PageLayout sidebar={<Nav />}>…</PageLayout>`) take slots as props instead of the data needed to build them.

## Effects: you usually don't need one

An effect synchronizes React with something _outside_ React (a subscription, a DOM API, a non-React widget, analytics). It is the wrong tool for:

| Instead of an effect that…                                   | Do this                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| derives state from props/state (`setFullName(first + last)`) | compute during render: `const fullName = …`                               |
| resets state when a prop changes                             | give the component a `key={id}`                                           |
| fetches data                                                 | TanStack Query / route loader / Server Component (see `react-state-data`) |
| responds to a user action                                    | do it in the event handler                                                |
| notifies the parent of a change                              | call the parent's callback in the same handler                            |
| subscribes to an external store                              | `React.useSyncExternalStore`                                              |

When you do write an effect: list every reactive dependency (the linter checks), return a cleanup, and abort async work with `AbortController` so stale responses can't overwrite fresh ones.

**Stale closures.** A timer or subscription created once captures the values of that render. Use the functional updater when the next state depends on the previous (`setCount((c) => c + 1)`), and `React.useEffectEvent` (React 19.2+) when an effect must _read_ the latest props/state without re-subscribing:

```tsx
const useInterval = (onTick: () => void, ms: number) => {
  const tick = React.useEffectEvent(onTick) // always sees the latest onTick
  React.useEffect(() => {
    const id = setInterval(() => tick(), ms)
    return () => clearInterval(id)
  }, [ms])
}
```

## State shape

- Several `useState` calls that always change together → one `useReducer`, **wrapped in a custom hook** that exposes intent-named functions (`selectPage(2)`), never `dispatch` or action types. Type actions as a discriminated union. Reducers are pure and unit-testable.
- Don't store what you can derive. Don't mirror props in state (except as an explicit `initialX`).
- Group related values in one object only when they change together; otherwise keep them separate.
- Forms: see `react-state-data` (Actions + `useActionState` for simple/server forms; a form library for complex client forms).

## Rendering rules

- Guard clauses for loading / error / empty states at the top; the happy path renders last, unindented.
- No nested ternaries. Use early returns, a lookup map (`const icon = statusIcon[status]`), or a small component.
- Lists: extract the item into its own component when it has more than trivial markup; keys are stable IDs from data — never array indexes for lists that reorder, filter, or insert.
- `cond && <X />` only with booleans (`items.length > 0 && …`), never with numbers that might be `0`.
- Repetitive markup with varying data → a config array rendered with `.map()`.
- Don't define components inside components (they remount every render). Don't call render functions (`renderRow()`) for anything with state — make it a component.

## Props and types

```tsx
interface ButtonProps extends React.ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  isLoading?: boolean
}

export const Button = ({
  variant = 'primary',
  isLoading = false,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) => (
  <button
    type="button"
    disabled={disabled || isLoading}
    aria-busy={isLoading || undefined}
    className={cn(buttonVariants({ variant }), className)}
    {...rest}
  >
    {children}
  </button>
)
```

- Destructure in the signature, defaults there. Spread `...rest` last so callers can pass `aria-*`, `data-*`, handlers.
- `ref` is a regular prop in React 19 (`React.ComponentProps<'button'>` already includes it). No `forwardRef`.
- Callback props are `onX`; internal handlers are `handleX`.
- Accept `className` on visual components and merge with `cn()`; don't expose a dozen style props.
- Discriminated unions for mutually exclusive props (`{ mode: 'link'; href: string } | { mode: 'button'; onClick: () => void }`).
- Context is never exported raw — a provider + `useX()` hook that throws outside the provider (see `react-state-data`).

## Accessibility is part of the component's contract

Semantic elements first (`<button>`, `<a href>`, `<nav>`, `<label htmlFor>`), ARIA only to fill gaps. Every interactive element is keyboard-reachable with a visible focus style; every input has a label; images have `alt` (empty for decorative); dialogs trap and restore focus (use a primitive). Use `React.useId()` for label/description ids. The jsx-a11y lint rules and the axe checks in `react-testing` catch regressions.

## References

- `references/patterns.md` — compound components with typed context, reducer-in-a-hook, polymorphic/slot (`asChild`) components, controlled + uncontrolled inputs, list/item extraction, and test-id exports.
