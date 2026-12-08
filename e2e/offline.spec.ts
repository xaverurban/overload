import { expect, test } from '@playwright/test'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./train')
  await expect(page.getByRole('heading', { name: 'Train' })).toBeVisible()
  // Wait for the service worker to install and take control.
  await page.evaluate(async () => {
    type SW = {
      ready: Promise<unknown>
      controller: unknown
      addEventListener: (type: string, cb: () => void) => void
    }
    const sw = (navigator as unknown as { serviceWorker: SW }).serviceWorker
    await sw.ready
    if (!sw.controller) await new Promise<void>((r) => sw.addEventListener('controllerchange', r))
  })

  await context.setOffline(true)
  // A cold navigation to a deep link is served from the precache.
  await page.goto('./history')
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
  await context.setOffline(false)
})
