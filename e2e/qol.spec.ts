import { expect, test, type Page } from '@playwright/test'

async function workoutWith(page: Page, names: RegExp[]) {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page
    .getByRole('button', { name: /Add exercise/ })
    .first()
    .click()
  const picker = page.getByRole('dialog', { name: 'Add exercises' })
  for (const n of names) {
    const text = n.source
      .replace(/\\/g, '')
      .replace(/^\^/, '')
      .replace(/ \(.*$/, '')
    await picker.getByRole('searchbox', { name: 'Search exercises' }).fill(text)
    await picker.getByRole('button', { name: n }).first().click()
  }
  await picker.getByRole('button', { name: /^Add \d+ exercises?$/ }).click()
}

test('supersets rest only after the round', async ({ page }) => {
  await workoutWith(page, [/^Bench Press \(Barbell\)/, /^Bent-Over Row \(Barbell\)/])
  await page.getByRole('button', { name: 'Bench Press (Barbell) options' }).click()
  await page.getByRole('menuitem', { name: 'Superset with next' }).click()
  await expect(
    page.getByRole('region', { name: 'Bench Press (Barbell), superset A' }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Bent-Over Row (Barbell), superset A' }),
  ).toBeVisible()

  const bench = page.getByRole('region', { name: /^Bench Press \(Barbell\)/ })
  await bench.getByLabel(/Weight in kg, set 1/).fill('60')
  await bench.getByLabel(/Reps, set 1/).fill('8')
  await bench.getByRole('button', { name: 'Complete set 1' }).click()
  // First exercise of the round: no rest timer yet.
  await expect(page.getByRole('button', { name: /Skip/ })).toHaveCount(0)

  const row = page.getByRole('region', { name: /^Bent-Over Row \(Barbell\)/ })
  await row.getByLabel(/Weight in kg, set 1/).fill('50')
  await row.getByLabel(/Reps, set 1/).fill('10')
  await row.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(page.getByRole('button', { name: /Skip/ })).toBeVisible()
})

test('undo a deleted set and a removed exercise', async ({ page }) => {
  await workoutWith(page, [/^Bench Press \(Barbell\)/])
  const card = page.getByRole('region', { name: /^Bench Press \(Barbell\)/ })
  const completeButtons = card.getByRole('button', { name: /^Complete set/ })
  await expect(completeButtons.first()).toBeVisible()
  const before = await completeButtons.count()
  await card.getByRole('button', { name: /^Set 1, .*Change set type/ }).click()
  await page.getByRole('menuitem', { name: 'Delete set' }).click()
  await expect(completeButtons).toHaveCount(before - 1)
  await page
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Set deleted' })
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(completeButtons).toHaveCount(before)

  await page.getByRole('button', { name: 'Bench Press (Barbell) options' }).click()
  await page.getByRole('menuitem', { name: 'Remove exercise' }).click()
  await expect(card).toHaveCount(0)
  await page
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'removed' })
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(card).toBeVisible()
})

test('plate calculator and generated warm-ups', async ({ page }) => {
  await workoutWith(page, [/^Back Squat \(Barbell\)/])
  const card = page.getByRole('region', { name: /^Back Squat \(Barbell\)/ })
  const weight = card.getByLabel(/Weight in kg, set 1/)
  await weight.fill('100')
  await page.getByRole('button', { name: 'Plates' }).click()
  const plates = page.getByRole('dialog', { name: '100 kg' })
  await expect(plates.getByText('1 × 25 kg')).toBeVisible()
  await expect(plates.getByText('1 × 15 kg')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Back Squat (Barbell) options' }).click()
  await page.getByRole('menuitem', { name: 'Generate warm-ups' }).click()
  await expect(page.getByText('4 warm-up sets added')).toBeVisible()
  const warmups = card.getByLabel(/Weight in kg, set W,/)
  await expect(warmups).toHaveCount(4)
  await expect(warmups.first()).toHaveValue('20')
  await expect(warmups.last()).toHaveValue('85')
})

test('repeat the last workout and see it on the calendar', async ({ page }) => {
  await workoutWith(page, [/^Deadlift \(Barbell\)/])
  const card = page.getByRole('region', { name: /^Deadlift \(Barbell\)/ })
  await card.getByLabel(/Weight in kg, set 1/).fill('140')
  await card.getByLabel(/Reps, set 1/).fill('3')
  await card.getByRole('button', { name: 'Complete set 1' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page).toHaveURL(/summary/)

  await page.goto('./history?view=calendar')
  await expect(page.getByRole('region', { name: 'Training calendar' })).toBeVisible()
  await expect(page.getByText('1 workout', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /workout/i }).first()).toBeVisible()

  await page.goto('./train')
  await page.getByRole('button', { name: /Repeat last workout/ }).click()
  await expect(page).toHaveURL(/workout/)
  await expect(
    page.getByRole('region', { name: /^Deadlift \(Barbell\)/ }).getByLabel(/Weight in kg, set 1/),
  ).toHaveValue('140')
})
