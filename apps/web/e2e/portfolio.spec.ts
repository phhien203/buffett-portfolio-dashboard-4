import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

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
  await page.getByRole('button', { name: 'View report' }).click()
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

test('hovering a sector or a company shows its market value in billions', async ({
  page,
}) => {
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  const tooltip = page.getByRole('tooltip')
  const value = /Market value\s*\$[\d,]+\.\d{2}B/
  const sector = page.locator('svg [role=button]').first()
  const name = (await sector.getAttribute('aria-label'))?.split(':')[0] ?? ''

  await hoverInside(page, sector)
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText(name)
  await expect(tooltip).toContainText(value)

  // The sector's largest company, in the inner ring.
  await hoverInside(page, sector.locator('~ path').first())
  await expect(tooltip).not.toContainText(name)
  await expect(tooltip).toContainText(value)

  await page.mouse.move(0, 0)
  await expect(tooltip).toBeHidden()
})

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})
