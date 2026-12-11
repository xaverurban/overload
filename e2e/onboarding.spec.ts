import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.use({ storageState: { cookies: [], origins: [] } })

test('first run: units, training, weight goal, then a starter plan', async ({ page }) => {
  await page.goto('./train')
  await expect(page).toHaveURL(/welcome/)
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()
  await expect(page.getByText(/isn’t medical advice/)).toBeVisible()
  const axe = () =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect((await axe()).violations.map((v) => v.id)).toEqual([])
  await page.getByRole('radio', { name: 'lb / ft' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'Your training' })).toBeVisible()
  await page.getByRole('radio', { name: /Lose fat/ }).click()
  await page.getByRole('radio', { name: '4', exact: true }).click()
  expect((await axe()).violations.map((v) => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Continue' }).click()

  // A fat-loss goal asks for a weigh-in.
  await expect(page.getByRole('heading', { name: 'Body weight' })).toBeVisible()
  await page.getByLabel('Today (lb)').fill('180')
  await page.getByLabel('Goal (lb)').fill('170')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'Pick a plan' })).toBeVisible()
  await expect(page.getByText('Recommended for you')).toBeVisible()
  expect((await axe()).violations.map((v) => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Use Upper / Lower' }).click()

  // Straight to Train with the first workout of the plan up next.
  await expect(page).toHaveURL(/train/)
  const upNext = page.getByRole('region', { name: 'Up next' })
  await expect(upNext.getByRole('heading', { name: 'Upper' })).toBeVisible()
  await expect(page.getByText('4 more to hit your goal')).toBeVisible()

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
