import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('visitor lands on the home page and sees the API status', async ({
  page,
}) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/api status: ok/i)).toBeVisible()
})

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})
