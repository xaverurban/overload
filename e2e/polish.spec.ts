import { expect, test } from '@playwright/test'

async function loadDemo(page: import('@playwright/test').Page) {
  await page.goto('./settings?demo')
  await page.getByRole('button', { name: 'Load demo data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
  await expect(page.getByText(/Demo data loaded/i)).toBeVisible()
}

test('swap an exercise, fold a finished one, cut the session short safely', async ({ page }) => {
  await loadDemo(page)
  await page.goto('./train')
  await page.getByRole('button', { name: 'Push options' }).click()
  await expect(page.getByText('3 × 6–10').first()).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  // Swap: the picker opens on the same muscle group; one tap swaps in place.
  await page.getByRole('button', { name: 'Overhead Press (Barbell) options' }).click()
  await page.getByRole('menuitem', { name: 'Swap exercise' }).click()
  await page.getByRole('button', { name: /^Arnold Press \(Dumbbell\)/ }).click()
  await expect(page.getByRole('region', { name: 'Arnold Press (Dumbbell)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Overhead Press (Barbell)' })).toHaveCount(0)

  // Tick every bench set: the card folds to one line and "Next:" names the next set.
  for (const n of ['W', '1', '2', '3'])
    await page
      .getByRole('region', { name: 'Bench Press (Barbell)' })
      .getByRole('button', { name: `Complete set ${n}` })
      .click()
  await expect(page.getByText('4 sets · best 65 × 9')).toBeVisible()
  await expect(page.getByText(/^Next: Arnold Press \(Dumbbell\)/)).toBeVisible()

  // Finishing early doesn't offer to drop the skipped exercises from the template.
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText('Workout complete')).toBeVisible()
  await expect(page.getByText('Update “Push”?')).toHaveCount(0)
  await expect(page.getByText(/set for set where you did fewer sets/)).toHaveCount(0)
})

test('log a timed plank and a farmer’s walk by distance', async ({ page }) => {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByLabel('Search exercises').fill('plank')
  await page.getByRole('button', { name: /^Plank/ }).click()
  await page.getByLabel('Search exercises').fill('farmer')
  await page.getByRole('button', { name: /^Farmer's Walk/ }).click()
  await page.getByRole('button', { name: 'Add 2 exercises' }).click()

  const plank = page.getByRole('region', { name: 'Plank' })
  await expect(plank.getByText('Sec', { exact: true })).toBeVisible()
  // Nothing to tick until there's a time.
  await plank.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(plank.getByRole('button', { name: 'Untick set 1' })).toHaveCount(0)
  await plank.getByLabel('Seconds, set 1, Plank').fill('45')
  await plank.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(plank.getByRole('button', { name: 'Untick set 1' })).toBeVisible()

  const walk = page.getByRole('region', { name: "Farmer's Walk" })
  await walk.getByLabel("Weight in kg, set 1, Farmer's Walk").fill('24')
  await walk.getByLabel("Metres, set 1, Farmer's Walk").fill('40')
  await walk.getByRole('button', { name: 'Complete set 1' }).click()

  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText('Workout complete')).toBeVisible()
  await page.getByRole('link', { name: 'Done' }).click()

  await page.getByRole('link', { name: 'History' }).click()
  await page
    .getByRole('link', { name: /workout/i })
    .first()
    .click()
  await expect(page.getByText('45 s')).toBeVisible()
  await expect(page.getByText('24 kg · 40 m')).toBeVisible()
})
