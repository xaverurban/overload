import { expect, test } from '@playwright/test'

test('create a template, log a workout, survive a reload, finish', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await page.goto('/')
  await page.getByRole('link', { name: 'Create your first template' }).click()
  await page.getByLabel('Name').fill('Push Day')
  await page.getByRole('button', { name: 'Add exercises' }).click()
  await page.getByLabel('Search exercises').fill('bench press barbell')
  await page.getByRole('button', { name: /^Bench Press \(Barbell\)/ }).click()
  await page.getByRole('button', { name: 'Add 1 exercise' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await page.getByRole('button', { name: 'Start Push Day' }).click()
  await expect(page.getByLabel('Workout name')).toHaveValue('Push Day')

  const weight1 = page.getByLabel('Weight in kg, set 1, Bench Press (Barbell)')
  const reps1 = page.getByLabel('Reps, set 1, Bench Press (Barbell)')
  await weight1.fill('60')
  await reps1.fill('10')
  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(page.getByRole('timer')).toBeVisible()

  // Everything is saved as you go.
  await page.reload()
  await expect(page.getByLabel('Weight in kg, set 1, Bench Press (Barbell)')).toHaveValue('60')
  await expect(page.getByRole('button', { name: 'Untick set 1' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('timer')).toBeVisible()

  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page).toHaveURL(/summary/)
  await expect(page.getByText('Workout complete')).toBeVisible()
  await page.getByRole('link', { name: 'Done' }).click()

  // Next time the set is pre-filled from last time: one tap to log.
  await page.goto('/train')
  await page.getByRole('button', { name: 'Start Push Day' }).click()
  await expect(page.getByLabel('Weight in kg, set 1, Bench Press (Barbell)')).toHaveValue('60')
  await expect(page.getByLabel('Reps, set 1, Bench Press (Barbell)')).toHaveValue('10')
  await expect(page.getByRole('button', { name: /Previous: 60 × 10/ })).toBeVisible()

  // Beat last time: live PR badge, then PRs on the summary and in history.
  await page.getByLabel('Weight in kg, set 1, Bench Press (Barbell)').fill('65')
  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(page.getByText('PR', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText(/personal record/)).toBeVisible()
  await expect(page.getByText('Heaviest weight')).toBeVisible()
  await page.getByRole('link', { name: 'Done' }).click()

  await page.getByRole('link', { name: 'History' }).click()
  await expect(page.getByText('This week')).toBeVisible()
  await page
    .getByRole('link', { name: /Push Day/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Reps, set 1, Bench Press (Barbell)').fill('12')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('65 kg × 12')).toBeVisible()

  expect(errors).toEqual([])
})
