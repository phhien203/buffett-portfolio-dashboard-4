---
name: react-testing
description: >-
  Testing React apps with an integration-first strategy. Covers what to test and what not to, two Vitest projects through `vp test` (jsdom with Testing Library for most component, hook, and page tests; Vitest browser mode with Playwright and vitest-browser-react for components that need real layout, CSS, observers, focus, or pointer behavior), `vite-plus/test` imports, a custom render with app providers, MSW 3 network mocking, deterministic tests, unit tests for reducers/hooks/schemas, testing TanStack Start server functions and Next Server Actions, Playwright E2E for critical flows, axe accessibility gates, and the lint rules that enforce test conventions. Use this skill whenever writing, fixing, or reviewing tests for React components, hooks, forms, data fetching, or user flows, deciding between jsdom and browser mode, setting up a test runner or E2E, or when the user asks "how should I test this".
---

# React Testing

Test what the user does, not which functions ran. A test that survives a refactor is worth keeping. A test that breaks when you rename a handler was testing wiring.

## Strategy

- **Integration tests are most of the suite.** Render a feature page or a meaningful component tree with real providers, real hooks, and the real data layer, and mock only the network (MSW). They catch the bugs users hit, at a fraction of E2E cost.
- **Unit tests** for pure logic with many cases: formatters, reducers, business rules, Zod schemas, server-function logic.
- **Browser-mode component tests** for UI whose behavior depends on a real rendering engine (see "jsdom or browser?").
- **E2E (Playwright)** for the 3–5 flows that would cost money or trust if broken: sign-up/login, checkout, the core create/edit flow. Run against a production build.
- `vp check` (types + lint) runs first in CI and catches a whole class of bugs for free.
- Write the happy path first, then empty and edge states, then errors (API failure, validation errors, not found).

## Setup (from `react-project-setup`)

Each app's `vite.config.ts` defines two Vitest projects that share the app's plugins and aliases:

| Project   | Files                  | Environment                         | Render with                                                      |
| --------- | ---------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| `unit`    | `*.test.ts(x)`         | jsdom                               | `@testing-library/react` + `user-event`, through `@/test/render` |
| `browser` | `*.browser.test.ts(x)` | real Chromium (Playwright provider) | `vitest-browser-react` (`render`, locators, `expect.element`)    |

- `vp run -r test` runs everything. While developing: `vp -C apps/web test watch`, or `--project unit` / `--project browser`.
- Import test APIs from `vite-plus/test` (`describe`, `it`, `expect`, `vi`). In browser tests, import browser APIs (`page`, `userEvent`) from `vite-plus/test/browser`.
- DOM matchers (`toBeInTheDocument`, `toBeVisible`, `toHaveAttribute`, `toBeDisabled`, `toHaveValue`, …) are typed once, for both projects, through `vite-plus/test/matchers`. They are registered for jsdom in `src/test/setup.ts`. Assert text through queries (`getByRole(…, { name })`, `getByText(/…/i)`), or use `toHaveTextContent('exact text')`.
- MSW 3: `import { http, HttpResponse } from 'msw/http'`. Default handlers live in `src/mocks/handlers.ts` and the Node server in `src/mocks/server.ts`. `onUnhandledFrame: 'error'` makes an unmocked request fail loudly.
- Tests sit next to the code: `InvoiceTable.tsx`, `InvoiceTable.test.tsx`, `InvoiceTable.browser.test.tsx`.
- Lint enforces the conventions below: Testing Library rules (`prefer-screen-queries`, `prefer-user-event`, `prefer-find-by`, `no-node-access`, `no-container`, `await-async-queries`, `no-wait-for-side-effects`) and Vitest rules (`it` not `test`, no `.only`, every test asserts).

## jsdom or browser?

jsdom is fast, but it has no layout engine and no real CSS. Use **browser mode** when correctness depends on any of these:

- size and position: `getBoundingClientRect`, `scrollHeight`, overflow/truncation, virtualization, sticky elements, popover placement
- `ResizeObserver`, `IntersectionObserver` (infinite scroll, lazy loading), `matchMedia`
- CSS behavior: visibility via classes, `:hover` / `:focus-visible` styles, container queries, animations and transitions
- real focus management and keyboard behavior: focus traps, roving tabindex, `inert`
- pointer events, drag and drop, clipboard, `<canvas>`, `<dialog>`, Web Components

Everything else (rendering data, forms, state transitions, loading/empty/error states, routing logic) goes in jsdom. If a jsdom test needs a stub such as `window.ResizeObserver = …`, move it to browser mode instead of faking the platform. This also applies when a _child_ component needs the platform.

## A jsdom integration test

```tsx
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vite-plus/test'

import { server } from '@/mocks/server'
import { renderWithProviders, screen } from '@/test/render'
import { InvoicesPage } from './InvoicesPage'

describe('InvoicesPage', () => {
  it('user marks an overdue invoice as paid and sees it move to paid', async () => {
    // Arrange
    server.use(
      http.get('*/invoices', () =>
        HttpResponse.json([
          { id: '1', number: 'INV-1', total: 120, status: 'overdue' },
        ]),
      ),
      http.post('*/invoices/1/pay', () =>
        HttpResponse.json({
          id: '1',
          number: 'INV-1',
          total: 120,
          status: 'paid',
        }),
      ),
    )
    const { user } = renderWithProviders(<InvoicesPage />)

    // Act
    await user.click(
      await screen.findByRole('button', { name: /mark inv-1 as paid/i }),
    )

    // Assert
    expect(
      await screen.findByRole('cell', { name: 'Paid' }),
    ).toBeInTheDocument()
  })

  it('shows an error with a retry when loading fails', async () => {
    server.use(
      http.get('*/invoices', () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
    )
    renderWithProviders(<InvoicesPage />)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeVisible()
  })
})
```

## A browser-mode test

```tsx
import { describe, expect, it } from 'vite-plus/test'
import { render } from 'vitest-browser-react'

import { TruncatedText } from './TruncatedText'

const longText = 'The quick brown fox jumps over the lazy dog. '.repeat(30)

describe('TruncatedText', () => {
  it('offers "Show more" only when the text overflows', async () => {
    const screen = await render(
      <div style={{ width: 240 }}>
        <TruncatedText>{longText}</TruncatedText>
      </div>,
    )

    await screen.getByRole('button', { name: 'Show more' }).click()

    await expect
      .element(screen.getByRole('button', { name: 'Show less' }))
      .toHaveAttribute('aria-expanded', 'true')
  })
})
```

- `await render(…)` returns locators scoped to the rendered tree. Cleanup is automatic.
- Locators are lazy and **strict**: they resolve when you act or assert, and throw if several elements match. Disambiguate with `.first()`, `.nth(i)`, or a more specific role or name. Use `.elements()` for counts.
- Use `await expect.element(locator)…` for DOM assertions. It retries until the assertion passes or times out, so you never write `waitFor`. `expect.element(...).toHaveTextContent('x')` matches the whole text. Use `toMatchTextContent('part')` for a substring.
- Interactions are real browser events (`await locator.click()`, `.fill()`, `userEvent.keyboard('{Tab}')` from `vite-plus/test/browser`). Always `await` them. Don't use `@testing-library/user-event` in browser tests.
- Browser tests load the app's global CSS (`src/test/setup.browser.ts`), so Tailwind classes behave as they do in production. Give containers an explicit size when layout matters.
- For network in browser tests, use `setupWorker` from `msw/browser`. Most browser-mode components shouldn't need the network, so pass data as props.
- Don't use browser mode for snapshots or pixels by default. Use `toMatchScreenshot` for a few visual regression checks on design-system components only.

## Writing robust tests (both projects)

- **Names describe user-visible behavior**: "user submits the form and sees a confirmation", not "calls handleSubmit".
- **One behavior per test**, in Arrange, Act, Assert order. Several `expect`s are fine when they check the same behavior.
- **Query like a user**, in this priority: `getByRole` with `name`, then `getByLabelText`, then `getByText`, then `getByTestId` (last resort; export test IDs from the component). If you can't reach an element by role, you've probably found an accessibility bug.
- jsdom: use `screen` queries, `findBy…` for async appearance, `queryBy…` only to assert absence, and `await user.…` from the render helper's `user`. Never use `fireEvent` or `container.querySelector`.
- **Mock the network, not your modules.** MSW keeps the real API client, serialization, and error handling under test. Use `vi.mock` only for things you don't control that MSW can't reach (a browser SDK, `next/navigation` in unit tests).
- **Deterministic**: fixed fixtures, `vi.useFakeTimers()` + `vi.setSystemTime()` for time-based logic, no real network, no dependence on test order. Fix or delete a flaky test the day it flakes.
- **Don't test libraries.** Don't check that TanStack Query caches or that Zod validates. Test your component's behavior _with_ them.

## The custom render (jsdom)

`src/test/render.tsx` wraps every provider the app needs: a fresh QueryClient per test with `retry: false`, an error boundary, Suspense, and router/theme/auth once they exist. It returns a `user`. When the app gains a provider, add it there once. Accept overrides (`queryClient`, initial route, signed-in user) as options rather than building providers in test files.

For router-dependent components, create a memory-history router in the helper with TanStack Router (`createMemoryHistory({ initialEntries: ['/invoices'] })`). With Next.js, test feature components directly, and mock `next/navigation` only where it's used.

## Logic, hooks, and server code

```ts
import { describe, expect, it } from 'vite-plus/test'

import { filtersReducer } from './useInvoiceFilters'

describe('filtersReducer', () => {
  it('resets to the first page when the status filter changes', () => {
    const next = filtersReducer(
      { status: 'all', query: '', page: 4 },
      { type: 'statusChanged', status: 'paid' },
    )

    expect(next).toEqual({ status: 'paid', query: '', page: 1 })
  })
})
```

- Hooks with real logic: test with `renderHook` (jsdom) or `renderHook` from `vitest-browser-react` (browser). Hooks that are just glue get tested through a component.
- TanStack Start server functions: keep the logic in plain functions (`createProjectForUser(user, input)`) and unit-test those. Cover the RPC wiring with E2E.
- Next Server Actions: call them as async functions (`await createProject(prevState, formData)`) with the data layer mocked or a test database, and assert the returned state. Async Server Components are covered by E2E.

## E2E with Playwright

```ts
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('customer completes checkout with a saved card', async ({ page }) => {
  await page.goto('/cart')
  await page.getByRole('button', { name: 'Checkout' }).click()
  await page.getByLabel('Card number').fill('4242 4242 4242 4242')
  await page.getByRole('button', { name: 'Pay now' }).click()

  await expect(
    page.getByRole('heading', { name: 'Order confirmed' }),
  ).toBeVisible()
})

test('checkout has no detectable a11y violations', async ({ page }) => {
  await page.goto('/checkout')

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})
```

- Use the same query philosophy and web-first assertions (`toBeVisible`), never `waitForTimeout`.
- `webServer` in `playwright.config.ts` builds and starts production: `vp preview`, `node .output/server/index.mjs` (Start), or `next start`. Each test sets up its own data, so tests run in parallel. Reuse auth with `storageState` from a setup project.
- CI uploads the HTML report and traces (`trace: 'on-first-retry'`).

## Accessibility gates

- Run axe in Playwright on every critical page.
- jsx-a11y lint rules are errors. Automated checks find only a fraction of issues, so do a keyboard-only pass and a screen-reader spot-check on new UI.

## Anti-patterns to delete

- Snapshot tests of whole components (they get blindly updated). Small inline snapshots of stable serialized data are fine.
- Coverage targets as goals. Coverage measures execution, not verification.
- Asserting internal state, hook call counts, or child props.
- Mocking `fetch`, `apiClient`, or query hooks instead of the network.
- Platform stubs in jsdom (`ResizeObserver`, `getBoundingClientRect`). Move those tests to browser mode.
- Tests for deleted features.

Before calling a change done, run `vp check` and `vp run -r test`, then click through the change yourself, including on a narrow viewport and with the keyboard.
