import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('visitor signs the guestbook and sees their message', async ({ page }) => {
  const message = `Hello from Playwright ${Date.now()}`
  await page.goto('/')

  await page.getByLabel('Message').fill(message)
  await page.getByRole('button', { name: 'Sign' }).click()

  await expect(page.getByText(message)).toBeVisible()
})

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()

  expect(violations).toEqual([])
})
