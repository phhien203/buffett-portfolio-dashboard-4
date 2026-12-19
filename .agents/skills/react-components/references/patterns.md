# Component patterns

## Contents

1. Compound components with typed context
2. Reducer wrapped in a hook
3. Slot / `asChild` components
4. Controlled and uncontrolled inputs
5. List and item extraction
6. Exported test IDs

## 1. Compound components with typed context

Use when pieces only make sense together (Tabs, Accordion, Card, Dialog). The root owns state; children read it from a private context; consumers compose.

```tsx
import * as React from 'react'

import { cn } from '@/common/lib/cn'

interface TabsContextValue {
  value: string
  select: (value: string) => void
  baseId: string
}

const TabsContext = React.createContext<TabsContextValue | null>(null)

const useTabsContext = () => {
  const context = React.use(TabsContext)
  if (!context)
    throw new Error('Tabs.* components must be rendered inside <Tabs>')
  return context
}

interface TabsProps {
  defaultValue: string
  value?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
}

const TabsRoot = ({
  defaultValue,
  value: controlledValue,
  onValueChange,
  children,
}: TabsProps) => {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue)
  const value = controlledValue ?? uncontrolledValue
  const baseId = React.useId()

  const select = React.useCallback(
    (next: string) => {
      if (controlledValue === undefined) setUncontrolledValue(next)
      onValueChange?.(next)
    },
    [controlledValue, onValueChange],
  )

  const context = React.useMemo(
    () => ({ value, select, baseId }),
    [value, select, baseId],
  )

  return <TabsContext value={context}>{children}</TabsContext>
}

const TabsList = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => (
  <div role="tablist" className={cn('flex gap-2 border-b', className)}>
    {children}
  </div>
)

const TabsTrigger = ({
  value,
  children,
}: {
  value: string
  children: React.ReactNode
}) => {
  const { value: selected, select, baseId } = useTabsContext()
  const isSelected = selected === value
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={isSelected}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={isSelected ? 0 : -1}
      onClick={() => select(value)}
    >
      {children}
    </button>
  )
}

const TabsPanel = ({
  value,
  children,
}: {
  value: string
  children: React.ReactNode
}) => {
  const { value: selected, baseId } = useTabsContext()
  if (selected !== value) return null
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
    >
      {children}
    </div>
  )
}

export const Tabs = Object.assign(TabsRoot, {
  List: TabsList,
  Trigger: TabsTrigger,
  Panel: TabsPanel,
})
```

Notes: `React.use(Context)` and `<Context value>` are the React 19 forms. Support both controlled (`value` + `onValueChange`) and uncontrolled (`defaultValue`) usage, like native inputs. The `useMemo`/`useCallback` here keep the context value stable for consumers; with the React Compiler enabled they're optional. For production tabs, prefer a headless primitive (Radix Tabs) — it adds arrow-key navigation — and keep this pattern for your own domain components.

## 2. Reducer wrapped in a hook

```ts
import * as React from 'react'

interface Filters {
  status: 'all' | 'paid' | 'overdue'
  query: string
  page: number
}

type FiltersAction =
  | { type: 'statusChanged'; status: Filters['status'] }
  | { type: 'queryChanged'; query: string }
  | { type: 'pageChanged'; page: number }
  | { type: 'reset' }

const initialFilters: Filters = { status: 'all', query: '', page: 1 }

// Pure and exported for unit tests.
export const filtersReducer = (
  state: Filters,
  action: FiltersAction,
): Filters => {
  switch (action.type) {
    case 'statusChanged':
      return { ...state, status: action.status, page: 1 }
    case 'queryChanged':
      return { ...state, query: action.query, page: 1 }
    case 'pageChanged':
      return { ...state, page: action.page }
    case 'reset':
      return initialFilters
  }
}

// Components see intent, never dispatch or action shapes.
export const useInvoiceFilters = () => {
  const [filters, dispatch] = React.useReducer(filtersReducer, initialFilters)
  return {
    filters,
    setStatus: (status: Filters['status']) =>
      dispatch({ type: 'statusChanged', status }),
    setQuery: (query: string) => dispatch({ type: 'queryChanged', query }),
    setPage: (page: number) => dispatch({ type: 'pageChanged', page }),
    reset: () => dispatch({ type: 'reset' }),
  }
}
```

If filters should survive reload or be shareable, they belong in the URL instead (router search params / `nuqs`) — see `react-state-data`.

To share a reducer across a subtree, put the hook's return value in a context behind a provider + `useX()` hook — same rule: never expose the raw context or `dispatch`.

## 3. Slot / `asChild` components

Let a styled component render as another element (a `Button` that is actually a router `Link`) without prop explosion. Use Radix `Slot`:

```tsx
import { Slot } from '@radix-ui/react-slot'
import * as React from 'react'

interface ButtonProps extends React.ComponentProps<'button'> {
  asChild?: boolean
}

export const Button = ({
  asChild = false,
  className,
  ...rest
}: ButtonProps) => {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn('btn', className)} {...rest} />
}

// <Button asChild><Link to="/billing">Billing</Link></Button>
```

## 4. Controlled and uncontrolled inputs

- Uncontrolled + `name` is the default for forms submitted with Actions (`<form action>` reads `FormData`). No `useState` per field.
- Controlled (`value` + `onChange`) when the UI reacts to each keystroke (live filtering, formatting, dependent fields).
- Reusable inputs accept both, the same way native inputs do:

```tsx
interface TextFieldProps extends React.ComponentProps<'input'> {
  label: string
  error?: string
}

export const TextField = ({ label, error, id, ...rest }: TextFieldProps) => {
  const generatedId = React.useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...rest}
      />
      {error ? (
        <p id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
```

## 5. List and item extraction

```tsx
const InvoiceRow = ({ invoice }: { invoice: Invoice }) => (
  <tr>
    <td>{invoice.number}</td>
    <td>{formatCurrency(invoice.total)}</td>
  </tr>
)

export const InvoiceTable = ({ invoices }: { invoices: Invoice[] }) => (
  <table>
    <tbody>
      {invoices.map((invoice) => (
        <InvoiceRow key={invoice.id} invoice={invoice} />
      ))}
    </tbody>
  </table>
)
```

The page passes data; the table owns iteration; the row owns a row. Each is testable alone.

## 6. Exported test IDs

Prefer accessible queries (role, label, text) in tests. When an element has no accessible handle (a chart container, a skeleton), export the IDs from the component so tests and markup can't drift:

```tsx
export const invoiceTableTestIds = {
  root: 'invoice-table',
  empty: 'invoice-table-empty',
} as const

// <table data-testid={invoiceTableTestIds.root}>
// test: screen.getByTestId(invoiceTableTestIds.root)
```
