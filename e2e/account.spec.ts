import { expect, test, type Page, type Route } from '@playwright/test'

const SUPABASE = 'https://e2e-test.supabase.co'

test('no account: the app works fully and never contacts the sync server', async ({ page }) => {
  const calls: string[] = []
  await page.route(`${SUPABASE}/**`, (route) => {
    calls.push(route.request().url())
    return route.abort()
  })
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page
    .getByRole('button', { name: /Add exercise/ })
    .first()
    .click()
  const picker = page.getByRole('dialog', { name: 'Add exercises' })
  await picker.getByRole('searchbox', { name: 'Search exercises' }).fill('bench press barbell')
  await picker
    .getByRole('button', { name: /^Bench Press \(Barbell\)/ })
    .first()
    .click()
  await picker.getByRole('button', { name: 'Add 1 exercise' }).click()
  const card = page.getByRole('region', { name: /^Bench Press \(Barbell\)/ })
  await card.getByLabel(/Weight in kg, set 1/).fill('60')
  await card.getByLabel(/Reps, set 1/).fill('5')
  await card.getByRole('button', { name: 'Complete set 1' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page).toHaveURL(/summary/)
  await page.goto('./settings')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await expect(page.getByText('The app works fully without an account.')).toBeVisible()
  expect(calls).toEqual([])
})

/** A minimal fake of the Supabase endpoints the app uses. */
async function fakeSupabase(page: Page) {
  const uploaded: { table_name: string; id: string }[] = []
  const user = {
    id: '11111111-1111-1111-1111-111111111111',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'lifter@example.com',
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
  }
  const session = {
    access_token: 'e2e-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'e2e-refresh',
    user,
  }
  const json = (route: Route, body: unknown, headers: Record<string, string> = {}) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*', ...headers },
      body: JSON.stringify(body),
    })
  await page.route(`${SUPABASE}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      })
    if (url.pathname === '/auth/v1/otp') return json(route, {})
    if (url.pathname === '/auth/v1/verify') return json(route, session)
    if (url.pathname === '/auth/v1/user') return json(route, user)
    if (url.pathname === '/rest/v1/sync_rows') {
      if (req.method() === 'HEAD') return json(route, null, { 'content-range': '*/0' })
      if (req.method() === 'POST') {
        uploaded.push(...(JSON.parse(req.postData() ?? '[]') as typeof uploaded))
        return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' } })
      }
      return json(route, [], { 'content-range': '*/0' })
    }
    return route.fulfill({ status: 404, body: 'not faked' })
  })
  return { uploaded }
}

test('sign in with an email code, upload this device, and stay signed in', async ({ page }) => {
  const server = await fakeSupabase(page)
  await page.goto('./body')
  await page.getByRole('textbox', { name: 'Weight in kg' }).fill('81.2')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(/Logged 81.2 kg/)).toBeVisible()

  await page.goto('./settings')
  await page.getByLabel('Or use your email').fill('lifter@example.com')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Enter the 6-digit code/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // First sign-in on a device with data, and an empty account: offer to upload it.
  const choice = page.getByRole('dialog', { name: 'Upload this device’s data?' })
  await expect(choice.getByText('0 workouts, 1 weigh-in, 0 templates')).toBeVisible()
  await choice.getByRole('button', { name: 'Upload and keep in sync' }).click()
  await expect(page.getByText('lifter@example.com', { exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /Synced/ })).toBeVisible()
  expect(server.uploaded.some((r) => r.table_name === 'bodyWeights')).toBe(true)

  // Still signed in after a reload.
  await page.reload()
  await expect(page.getByText('lifter@example.com', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
})
