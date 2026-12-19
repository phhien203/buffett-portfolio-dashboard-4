import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('visitor explores a reported quarter and returns from an industry', async ({
  page,
}) => {
  await page.goto('/?quarter=2025-12-31', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Reporting quarter')).toHaveValue('2025-12-31')
  const sector = page.locator('svg [role=button]').first()
  await sector.focus()
  await sector.press('Enter')
  await expect(page.getByText('COMPANIES · SHARE OF INDUSTRY')).toBeVisible()
  await sector.press('Enter')
  await expect(page.getByText('INDUSTRIES · SHARE OF PORTFOLIO')).toBeVisible()
  await page.getByLabel('Reporting quarter').selectOption('2025-09-30')
  await page.getByRole('button', { name: 'View report' }).click()
  await expect(page.locator('.metrics')).toContainText('2025-09-30')
})

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})
