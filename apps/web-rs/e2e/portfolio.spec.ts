import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

test('refreshes both intraday returns from the previous close', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-03-09T15:00:00Z'))
  await page.route('**/api/performance', (route) =>
    route.fulfill({
      json: {
        points: [
          { date: '2026-03-05', portfolio: 1, spy: 100 },
          { date: '2026-03-06', portfolio: 1, spy: 100 },
        ],
        weights: { A: 1 },
        maxCash: 0,
      },
    }),
  )
  let requests = 0
  await page.route('**/api/movers', (route) =>
    route.fulfill({
      json: {
        refreshAfterMs: 60000,
        open: true,
        updated: '2026-03-09T15:00:00Z',
        session: '2026-03-09',
        report: '2025-12-31',
        covered: 1,
        count: 1,
        change: 1,
        ratio: 0.01,
        movers: [],
        sessionReturns: {
          date: '2026-03-09',
          previous: '2026-03-06',
          changes: { A: ++requests * 0.01, SPY: -0.01 },
        },
      },
    }),
  )
  await page.goto('/')
  const slider = page.getByRole('slider', { name: 'Inspect daily performance' })
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    /2026-03-09, portfolio \+1%, SPY -1%/,
  )
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  )
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    /2026-03-09, portfolio \+2%, SPY -1%/,
  )
  await expect(slider).toHaveAttribute('max', '2')
  await expect(
    page.locator('.performance-axes g:first-child > .tick text'),
  ).toHaveText(['Mar 5, 26', 'Mar 6, 26', 'Mar 9, 26'])
})

test('performance compares the same dates for both series and supports keyboard inspection', async ({
  page,
}) => {
  await page.route('**/api/performance', (route) =>
    route.fulfill({
      json: {
        maxCash: 0,
        points: [
          { date: '2024-12-31', portfolio: 1, spy: 1 },
          { date: '2025-12-31', portfolio: 2, spy: 2 },
          { date: '2026-01-30', portfolio: 2.2, spy: 2.1 },
          { date: '2026-02-27', portfolio: 2.4, spy: 2.2 },
        ],
      },
    }),
  )
  await page.goto('/')
  const chart = page.locator('.performance')
  await chart.getByRole('button', { name: 'YTD' }).click()
  await expect(chart.locator('.performance-summary')).toContainText('+10 pp')
  const info = chart.getByRole('button', {
    name: 'How to read portfolio performance',
  })
  await info.click()
  const guide = page.getByRole('dialog')
  await expect(guide).toContainText('$12,000')
  await expect(guide).toContainText('$11,000')
  await page.keyboard.press('Escape')
  await expect(info).toBeFocused()
  const slider = chart.getByRole('slider')
  await slider.press('ArrowLeft')
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    /2026-01-30, portfolio \+10%, SPY \+5%/,
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await chart.getByRole('combobox').selectOption('5Y')
  await info.click()
  await expect(guide).toContainText('$24,000')
  await guide.getByRole('button', { name: 'Close guide' }).click()
  await expect(guide).toBeHidden()
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    /2026-02-27, portfolio \+140%, SPY \+120%/,
  )
})

test('dashboard shows four panels on desktop and stacks charts on mobile', async ({
  page,
}) => {
  await page.goto('/?quarter=2025-12-31')
  await expect(page.locator('.history svg')).toBeVisible({ timeout: 60_000 })
  const cards = page.locator('.dashboard > [data-slot="card"]')
  const positions = await cards.evaluateAll((elements) =>
    elements.map((element) => {
      const { top, left, right, bottom } = element.getBoundingClientRect()
      return { top, left, right, bottom }
    }),
  )
  expect(positions).toHaveLength(4)
  const [left, right, lowerLeft, lowerRight] = positions
  if (!left || !right || !lowerLeft || !lowerRight)
    throw new Error('Missing dashboard card')
  expect(left.top).toBe(right.top)
  expect(right.left).toBeGreaterThan(left.right)
  expect(lowerLeft.top).toBeGreaterThan(left.bottom)
  expect(lowerRight.top).toBe(lowerLeft.top)
  expect(lowerRight.left).toBe(right.left)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(cards.filter({ visible: true })).toHaveCount(4)
  expect(
    await cards.nth(1).evaluate((el) => el.getBoundingClientRect().top),
  ).toBeGreaterThan(
    await cards.first().evaluate((el) => el.getBoundingClientRect().bottom),
  )
  await page.getByRole('button', { name: 'About the data' }).click()
  await expect(page.locator('#sources')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sources')).toBeHidden()
})

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1024, height: 600 },
  { width: 844, height: 390 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
]) {
  test(`dashboard fits ${viewport.width}×${viewport.height} without scrolling`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto('/?quarter=2025-12-31')
    await expect(page.locator('.history svg')).toBeVisible({ timeout: 60_000 })
    expect(
      await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      })),
    ).toEqual(viewport)
    await expect(page.locator('.chart-grid > svg')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.history > svg')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.movers')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.performance')).toBeInViewport({ ratio: 1 })
  })
}

test('visitor explores a reported quarter and returns from a sector', async ({
  page,
}) => {
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Reporting quarter')).toHaveValue('2025-12-31')
  const sector = page.locator('svg [role=button]').first()
  await sector.focus()
  const openSectors = page.locator('.legend [aria-expanded=true]')
  await sector.press('Enter')
  await expect(openSectors).toHaveCount(1)
  await expect(page.locator('.legend [data-dimmed]').first()).toBeVisible()
  await sector.press('Enter')
  await expect(openSectors).toHaveCount(0)
  await page.getByLabel('Reporting quarter').selectOption('2025-09-30')
  await expect(page).toHaveURL('/?quarter=2025-09-30')
  await expect(page.locator('.metrics')).toContainText('2025-09-30')
})

// An arc's bounding-box center can fall outside it, so hover a point that
// is inside the slice.
const hoverInside = async (page: Page, slice: Locator) => {
  const point = await slice.evaluate((path: SVGPathElement) => {
    const box = path.getBBox()
    const matrix = path.getScreenCTM()
    for (let i = 1; i < 20; i++)
      for (let j = 1; j < 20; j++) {
        const at = new DOMPoint(
          box.x + (box.width * i) / 20,
          box.y + (box.height * j) / 20,
        )
        if (path.isPointInFill(at))
          return at.matrixTransform(matrix ?? undefined)
      }
    return null
  })
  expect(point).not.toBeNull()
  await page.mouse.move(point?.x ?? 0, point?.y ?? 0)
}

test('both rings highlight the legend without a tooltip', async ({ page }) => {
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  const tooltip = page.getByRole('tooltip')
  const sector = page.locator('svg [role=button]').first()
  const row = page.locator('.legend button').first()

  await hoverInside(page, sector)
  await expect(row).toHaveAttribute('data-active', 'true')
  await expect(tooltip).toBeHidden()

  // The sector's largest company, in the inner ring.
  await hoverInside(page, sector.locator('~ path').first())
  await expect(row).toHaveAttribute('data-active', 'true')
  await expect(tooltip).toBeHidden()
})

test('company hover highlights the same slice and accordion row', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  const sector = page.locator('svg [role=button]').first()
  await sector.press('Enter')
  const slices = sector.locator('~ path')
  const rows = page.locator('.legend li')
  await rows.nth(1).hover()
  await expect(rows.nth(1)).toHaveAttribute('data-active', 'true')
  await expect(slices.first()).toHaveCSS('opacity', '0.27')
  await expect(slices.nth(1)).toHaveCSS('opacity', '1')

  await hoverInside(page, slices.first())
  await expect(rows.first()).toHaveAttribute('data-active', 'true')
  await expect(rows.nth(1)).not.toHaveAttribute('data-active')
  await expect(slices.nth(1)).toHaveCSS('opacity', '0.27')

  await hoverInside(page, sector)
  await expect(page.locator('.legend li[data-active]')).toHaveCount(0)
  await expect(slices.nth(1)).toHaveCSS('opacity', '1')
})

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  await page.goto('/')
  // Wait for the streamed history chart so axe checks it too.
  await expect(
    page.getByRole('heading', { name: 'How has the portfolio changed?' }),
  ).toBeVisible({ timeout: 60_000 })

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})

test('visitor follows the portfolio across quarters and opens one', async ({
  page,
}) => {
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  const history = page.locator('.history svg')
  await expect(history).toBeVisible({ timeout: 60_000 })
  await expect(history.locator('.band').first()).toBeVisible()
  await expect(history.locator('a[aria-current=true]')).toHaveAttribute(
    'aria-label',
    /^Q4 2025:/,
  )

  await expect(page.getByText('Dollar value')).toHaveCount(0)
  await expect(history.locator('.tick text').last()).toHaveText('100%')

  await history.hover()
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toContainText(/Q\d \d{4}/)
  await expect(tooltip).toContainText(/\d+(\.\d+)?%/)
  await expect(tooltip).not.toContainText('$')

  const q1 = history.getByRole('link', { name: /^Q1 2020:/ })
  await q1.focus()
  await expect(tooltip).toContainText('Q1 2020')
  await q1.press('Enter')
  await expect(page).toHaveURL(/quarter=2020-03-31/)
  await expect(page.locator('.metrics')).toContainText('2020-03-31')
  await expect(page.getByLabel('Reporting quarter')).toHaveValue('2020-03-31')
})
