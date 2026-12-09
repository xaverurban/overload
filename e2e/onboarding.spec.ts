import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.use({ storageState: { cookies: [], origins: [] } })

test('first run: welcome, units, weight goal, then a first template', async ({ page }) => {
  await page.goto('./train')
  await expect(page).toHaveURL(/welcome/)
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()
  await expect(page.getByText(/isn’t medical advice/)).toBeVisible()
  const axe = () =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect((await axe()).violations.map((v) => v.id)).toEqual([])
  await page.getByRole('radio', { name: 'lb / ft' }).click()
  await page.getByLabel('Height, feet').fill('5')
  await page.getByLabel('Height, inches').fill('10')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'Body weight' })).toBeVisible()
  expect((await axe()).violations.map((v) => v.id)).toEqual([])
  await page.getByLabel('Today (lb)').fill('180')
  await page.getByLabel('Goal (lb)').fill('170')
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.getByRole('button', { name: 'Create my first template' }).click()
  await expect(page).toHaveURL(/templates\/new/)

  // Saved: the weigh-in and goal show on Body, and the welcome doesn't come back.
  await page.goto('./body')
  await expect(page.getByText('Goal · 170.0 lb')).toBeVisible()
  await page.goto('./train')
  await expect(page.getByRole('heading', { name: 'Train' })).toBeVisible()
  await expect(page).toHaveURL(/train/)
})

test('the welcome can be skipped', async ({ page }) => {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page).toHaveURL(/train/)
  await page.reload()
  await expect(page).toHaveURL(/train/)
})
