import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const quarter = '/?quarter=2025-12-31'

const closedMarket = {
  refreshAfterMs: 3_600_000,
  open: false,
  updated: '2026-03-09T21:00:00Z',
  session: '2026-03-09',
  report: '2025-12-31',
  covered: 1,
  count: 2,
  change: -5e6,
  ratio: -0.01,
  movers: [{ name: 'Apple', code: 'technology', value: -5e6 }],
}

const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => value,
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

test('an open sector locks the others until it is pressed again', async ({
  page,
}) => {
  await page.goto(quarter, { waitUntil: 'networkidle' })
  const sectors = page.locator('.legend button')
  await sectors.first().click()
  await expect(sectors.first()).toHaveAttribute('aria-expanded', 'true')
  await expect(sectors.first()).toHaveAttribute('data-active', 'true')
  const companies = page.getByRole('region').getByRole('listitem')
  await expect(companies.first()).toBeVisible()

  await expect(sectors.nth(1)).toHaveAttribute('aria-disabled', 'true')
  await sectors.nth(1).focus()
  await page.keyboard.press('Enter')
  await expect(sectors.nth(1)).toHaveAttribute('aria-expanded', 'false')
  await expect(sectors.first()).toHaveAttribute('aria-expanded', 'true')

  await sectors.first().click()
  await expect(sectors.first()).toHaveAttribute('aria-expanded', 'false')
  await expect(companies).toHaveCount(0)
  await expect(page.locator('svg [role=button]')).toHaveCount(
    await sectors.count(),
  )
})

test('market data waits for reopening and pauses while the tab is hidden', async ({
  page,
}) => {
  await page.clock.install()
  let requests = 0
  await page.route('**/api/movers', (route) => {
    requests++
    return route.fulfill({ json: closedMarket })
  })
  await page.goto(quarter)
  const movers = page.locator('.movers')
  await expect(movers.locator('.refresh-badge')).toHaveText('Paused')
  await expect(movers).toContainText('Checked 21:00 UTC · 1/2 priced')
  await expect(movers.locator('strong')).toHaveText('-$5M (-1%)')
  expect(requests).toBe(1)

  await page.clock.runFor(3_590_000)
  expect(requests).toBe(1)
  await page.clock.runFor(20_000)
  await expect.poll(() => requests).toBe(2)

  await setHidden(page, true)
  await page.clock.runFor(7_200_000)
  expect(requests).toBe(2)
  await setHidden(page, false)
  await expect.poll(() => requests).toBe(3)
})

test('price history can be retried after a failure', async ({ page }) => {
  let fail = true
  await page.route('**/api/performance', (route) =>
    fail
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          json: {
            maxCash: 0,
            points: [
              { date: '2026-01-30', portfolio: 1, spy: 1 },
              { date: '2026-02-27', portfolio: 1.1, spy: 1.2 },
            ],
          },
        }),
  )
  await page.goto(quarter)
  const chart = page.locator('.performance')
  await expect(chart).toContainText('Price history unavailable.')
  fail = false
  await chart.getByRole('button', { name: 'Retry' }).click()
  await expect(chart.locator('.performance-summary')).toContainText('-10 pp')
})

test('the pointer selects the nearest session in a dense chart', async ({
  page,
}) => {
  const start = Date.UTC(2025, 0, 1)
  const points = Array.from({ length: 1000 }, (_, i) => ({
    date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    portfolio: 1 + i / 1000,
    spy: 1,
  }))
  await page.route('**/api/performance', (route) =>
    route.fulfill({ json: { maxCash: 0, points } }),
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(quarter, { waitUntil: 'networkidle' })
  await page.locator('.performance select').selectOption('5Y')
  const slider = page.getByRole('slider')
  const box = await slider.boundingBox()
  if (!box) throw new Error('Missing chart')
  // Sessions are less than half a pixel apart, so whole pixels are too coarse.
  /* oxlint-disable no-await-in-loop -- there is only one pointer. */
  for (const session of [370, 371, 372]) {
    await page.mouse.move(
      box.x + (box.width * session) / 999,
      box.y + box.height / 2,
    )
    await expect(slider).toHaveValue(String(session))
  }
  /* oxlint-enable no-await-in-loop */
})

test('back returns to the previous quarter without reloading', async ({
  page,
}) => {
  await page.goto(quarter, { waitUntil: 'networkidle' })
  await page.evaluate(() => {
    document.body.dataset.kept = 'true'
  })
  const select = page.getByLabel('Reporting quarter')
  await select.selectOption('2020-03-31')
  await expect(page.locator('.metrics')).toContainText('2020-03-31')
  await page.goBack()
  await expect(page.locator('.metrics')).toContainText('2025-12-31')
  await expect(select).toHaveValue('2025-12-31')
  await expect(page.locator('body')).toHaveAttribute('data-kept', 'true')
})

test('Escape hides the history tooltip', async ({ page }) => {
  await page.goto(quarter, { waitUntil: 'networkidle' })
  await page.locator('.history svg').hover()
  await expect(page.getByRole('tooltip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
})

test('unknown quarters and pages explain themselves', async ({ page }) => {
  await page.goto('/?quarter=1999-12-31')
  await expect(page.locator('main')).toContainText(
    'No report is available for that quarter.',
  )
  await page.getByRole('link', { name: 'View latest quarter' }).click()
  await expect(page.locator('.metrics')).toBeVisible()

  const response = await page.goto('/missing')
  expect(response?.status()).toBe(404)
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible()
})

test('the server renders the report before any script runs', async ({
  request,
}) => {
  const html = await (await request.get(quarter)).text()
  expect(html).toContain('American Express')
  expect(html).toContain('$274.16B')
})
