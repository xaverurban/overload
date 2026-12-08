import { expect, test } from '@playwright/test'

test('demo data fills the Progress tab and exercise drill-down', async ({ page }) => {
  await page.goto('./settings?demo')
  await page.getByRole('button', { name: 'Load demo data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
  await expect(page).toHaveURL(/progress/)

  await expect(page.getByRole('heading', { name: 'Weekly volume' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sets per muscle group' })).toBeVisible()

  await page.getByRole('radio', { name: '1Y' }).click()
  await expect(page).toHaveURL(/range=1Y/)

  await page
    .getByRole('link', { name: /Bench Press \(Barbell\)/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Estimated 1RM' })).toBeVisible()
  await page.getByRole('radio', { name: 'Volume' }).click()
  await expect(page.getByRole('heading', { name: 'Volume per session' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Personal records' })).toBeVisible()
})
