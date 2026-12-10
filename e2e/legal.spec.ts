import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('policy pages open from Settings and work with the service worker', async ({ page }) => {
  await page.goto('./settings')
  await page.getByRole('link', { name: 'Privacy policy', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'urbanworkouttracker@gmail.com' }).first(),
  ).toBeVisible()
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(axe.violations.map((v) => v.id)).toEqual([])

  // Once the service worker controls the site, the pages must not turn into the app's 404.
  await page.goto('./train')
  await page.evaluate(async () => {
    type SW = { ready: Promise<unknown>; controller: unknown }
    await (navigator as unknown as { serviceWorker: SW }).serviceWorker.ready
  })
  for (const [path, heading] of [
    ['./privacy/index.html', 'Privacy policy'],
    ['./terms/index.html', 'Terms of use'],
    ['./delete-account/index.html', 'Delete your data'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  }
})
