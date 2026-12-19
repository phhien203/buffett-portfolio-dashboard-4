---
name: react-conventions
description: >-
  House style for every React + TypeScript file. Rules — `import * as React from 'react'` namespace imports (`React.useState`, `React.ReactNode`), a third-party import block followed by an internal import block, arrow-function components with named exports, `handle*`/`on*` naming, typed props interfaces, no nested ternaries, React 19 APIs (ref as prop, `React.use`, `<Context value>`). Formatting is 80 columns, single quotes, no semicolons, always trailing commas. Almost everything is enforced by Oxfmt and Oxlint through `vp check`. Use this skill whenever writing, editing, refactoring, or reviewing any `.tsx`/`.ts` file in a React, TanStack Start, or Next.js project, even a one-line fix, so the code matches the house style and passes lint the first time.
---

# React Conventions

Every file should look like every other file. Predictability beats cleverness: a reviewer should never have to think about style. Almost every rule below is **enforced by tooling** (Oxfmt + Oxlint via `vp check`, configured by `react-project-setup`). Write code that passes on the first run, then run `vp check --fix` to apply formatting and import order.

If the project defines different conventions (CLAUDE.md, its own lint config), the project's conventions take priority. When you edit a file written in another style, convert the parts you touch.

## Formatting (Oxfmt)

- 80 columns, 2-space indent, **single quotes**, **no semicolons**, **trailing commas everywhere**, parentheses around arrow parameters, double quotes in JSX attributes.
- `package.json` keys are sorted. Tailwind classes are sorted, including inside `cn()` and `cva()`.
- Imports are sorted and grouped automatically (next section).

Never hand-format. Run `vp check --fix` (or `vp fmt`). Code samples in these skills use the same style.

## 1. Import React as a namespace

```tsx
import * as React from 'react'

interface CounterProps {
  initial: number
  children?: React.ReactNode
}

export const Counter = ({ initial, children }: CounterProps) => {
  const [count, setCount] = React.useState(initial)
  const id = React.useId()
  // …
}
```

- Always `import * as React from 'react'`. Don't use the default import (`import React from 'react'`) or named imports (`import { useState } from 'react'`). _Lint: `react-style/namespace-import`._
- Go through the namespace for everything: hooks (`React.useState`, `React.useActionState`, `React.useOptimistic`, `React.use`), APIs (`React.lazy`, `React.Suspense`, `React.createContext`, `React.startTransition`), and types (`React.ReactNode`, `React.ComponentProps<'button'>`, `React.Ref<HTMLInputElement>`). In a file that only uses types, write `import type * as React from 'react'`.
- Why: the import line never changes when you add a hook. React APIs stand out from your own hooks (`React.useState` next to `useCart`). The same form works for both values and types.
- JSX needs no import (automatic runtime). Only import React when the file uses `React.*`.
- Other packages use normal named imports, for example `import { useQuery } from '@tanstack/react-query'` or `import { useFormStatus } from 'react-dom'`.

## 2. Two import blocks: third-party, then internal

```tsx
import { useSuspenseQuery } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import * as React from 'react'
import { z } from 'zod'

import { Button } from '@/common/components/button'
import { formatCurrency } from '@/common/utils/formatCurrency'
import { Card } from '@acme/ui'
import type { CartItem } from './types'
import { useCartTotals } from './useCartTotals'

import './cart.css'
```

- **Third-party block:** `node:` built-ins and packages, alphabetical.
- **Internal block:** app aliases (`@/…`), then workspace packages (`@scope/…`), then relative paths. No blank lines inside the block.
- **Style block:** side-effect CSS imports, last.
- Type-only imports use a separate top-level `import type` line. _Lint: `typescript/consistent-type-imports`, `import/consistent-type-specifier-style`._ No duplicate imports (`import/no-duplicates`).
- The formatter's `sortImports` produces this order, so you don't sort by hand.
- Code outside the current feature folder goes through the `@/` alias. Inside a feature, use relative imports. _Lint: features cannot import other features (`no-restricted-imports`, see `react-architecture`)._

## 3. Components

- Write components as arrow functions assigned to a `const`, with a named export: `export const InvoiceTable = (…) => …`. _Lint: `react/function-component-definition`, `func-style`, `import/no-default-export`._
- Default exports are allowed only where a framework requires them, such as Next.js `page.tsx`/`layout.tsx`/`error.tsx` and config files. The lint config already exempts those.
- Destructure props in the signature and put defaults there. Spread `...rest` last.
- Give each component an explicit `interface <Name>Props`. Never `any`. Use `React.ComponentProps<'button'>` to extend native elements. _Lint: `typescript/no-explicit-any`, `typescript/consistent-type-definitions`._
- More than 5 props is a warning: split the component, group related props into one object, or use composition. _Lint: `react-style/max-props`._ A `.tsx` file over 150 lines is also a warning: extract hooks or child components. _Lint: `max-lines`._
- Use React 19 APIs: `ref` is a regular prop, not `forwardRef`; read context with `React.use(Context)`; provide it with `<Context value={…}>`, not `.Provider`. Type props on the parameter, not with `React.FC`. _Lint: `react-style/no-legacy-apis`._
- Never export a Context object. Export a provider and a `useX()` hook instead. _Lint: `react-style/no-exported-context`._
- Don't define components inside components. _Lint: `react/no-unstable-nested-components`, `react/static-components`._
- Files that export components should export only components (plus constants), so Fast Refresh works. _Lint: `react/only-export-components`._

## 4. JSX

- No nested ternaries. Use early returns, a lookup object, or a child component. _Lint: `no-nested-ternary`._
- Use guard clauses for loading, error, and empty states, and render the happy path last.
- List keys must be stable IDs, never array indexes. _Lint: `react/no-array-index-key`._
- With `cond && <X />`, `cond` must be a real boolean (`items.length > 0 && …`), so a `0` is never rendered.
- `<button>` always gets an explicit `type`. _Lint: `react/button-has-type`._
- Use `<>…</>` for fragments, no useless fragments, self-close empty elements, write `disabled` rather than `disabled={true}`, and don't wrap string literals in braces. _Lint: `react/jsx-fragments`, `react/jsx-no-useless-fragment`, `react/self-closing-comp`, `react/jsx-boolean-value`, `react/jsx-curly-brace-presence`._
- Accessibility basics are errors, not reviews: labels tied to inputs, alt text, no click handlers on static elements, valid ARIA. _Lint: `jsx-a11y/*`._

## 5. Naming

| Thing                  | Convention                                             | Enforced by                                      |
| ---------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| Component and its file | PascalCase: `InvoiceTable.tsx`                         | `react/jsx-pascal-case`, `unicorn/filename-case` |
| Hook and its file      | `use` + camelCase: `useCartTotals.ts`                  | Rules of Hooks                                   |
| Other modules          | camelCase: `formatCurrency.ts`, `apiClient.ts`         | `unicorn/filename-case`                          |
| Folders                | kebab-case: `payment-profiles/`                        | convention                                       |
| Handlers passed to JSX | `handle` + Event: `handleSubmit`                       | `react/jsx-handler-names`                        |
| Callback props         | `on` + Event: `onSubmit`                               | `react/jsx-handler-names`                        |
| State pairs            | `[value, setValue]`                                    | `react/hook-use-state`                           |
| Booleans               | `is`/`has`/`should`/`can` + noun                       | convention                                       |
| Constant sets          | camelCase object `as const`, plus a derived union type | convention                                       |

Route files in `src/routes/` and `src/app/` follow the framework's naming (`$id.tsx`, `[id]/page.tsx`, `__root.tsx`) and are exempt from the filename rule.

## 6. File layout, top to bottom

1. Imports
2. Types and interfaces
3. Module-level constants, config arrays, and pure helpers. Anything that doesn't close over props or state lives outside the component.
4. The component: hooks, then derived values, then `handle*` handlers, then guard clauses, then JSX.
5. Small private subcomponents. Move them to sibling files when the file gets long.

## 7. TypeScript and JavaScript

- `strict`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, and `noImplicitOverride`.
- No non-null assertions (`!`): narrow the value instead. Use `??` rather than `||` for defaults. Always await or handle promises. `switch` statements over unions must be exhaustive. _Lint: `typescript/no-non-null-assertion`, `prefer-nullish-coalescing`, `no-floating-promises`, `switch-exhaustiveness-check`._
- Use `interface` for object shapes and `type` for unions. Write `T[]`, not `Array<T>`.
- Use `const`, template literals, object shorthand, and `===` (but `== null` is allowed for null/undefined checks). Don't reassign parameters. Use `node:` imports for built-ins. _Lint: `prefer-const`, `prefer-template`, `object-shorthand`, `eqeqeq: smart`, `no-param-reassign`, `unicorn/prefer-node-protocol`._
- Model finite sets of strings as `as const` objects:

```ts
export const orderStatus = {
  pending: 'PENDING',
  shipped: 'SHIPPED',
  cancelled: 'CANCELLED',
} as const
export type OrderStatus = (typeof orderStatus)[keyof typeof orderStatus]
```

- At trust boundaries, derive types from Zod schemas (`z.infer<typeof User>`) instead of writing them twice.

## Before finishing a file

Run `vp check --fix`. If a lint rule fires, fix the code rather than disabling the rule. The rules encode these conventions, and a disable comment needs a written reason (`// oxlint-disable-next-line rule -- why`).
