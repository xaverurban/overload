import { expect, test } from '@playwright/test'

test('open an exercise guide during a workout, pin a note and favourite it', async ({ page }) => {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page
    .getByRole('button', { name: /Add exercise/ })
    .first()
    .click()
  const picker = page.getByRole('dialog', { name: 'Add exercises' })
  await picker.getByRole('searchbox', { name: 'Search exercises' }).fill('rdl')
  // Aliases work: "RDL" finds the Romanian deadlift.
  await expect(picker.getByRole('button', { name: /^Romanian Deadlift \(Barbell\)/ })).toBeVisible()
  await picker.getByRole('button', { name: /^Romanian Deadlift \(Barbell\)/ }).click()
  await picker.getByRole('button', { name: 'Add 1 exercise' }).click()

  await page.getByRole('button', { name: 'How to do Romanian Deadlift (Barbell)' }).click()
  const guide = page.getByRole('dialog', { name: 'Romanian Deadlift (Barbell)' })
  await expect(guide.getByRole('heading', { name: 'Form cues' })).toBeVisible()
  await expect(guide.getByText('Push your hips back to lower the bar')).toBeVisible()
  await expect(guide.getByRole('definition').filter({ hasText: 'Hamstrings' })).toBeVisible()
  await expect(
    guide.getByRole('img', { name: /Romanian Deadlift \(Barbell\): Start position/ }),
  ).toBeVisible()

  await guide.getByLabel('Your note').fill('Straps on the top set')
  await guide.getByRole('button', { name: 'Add to favourites' }).click()
  await expect(guide.getByRole('button', { name: 'Remove from favourites' })).toBeVisible()
  await page.keyboard.press('Escape')

  // Still in the workout, with the note pinned to the card.
  await expect(page).toHaveURL(/workout/)
  await expect(
    page.getByRole('button', { name: /Pinned note: Straps on the top set/ }),
  ).toBeVisible()

  // Favourites lead the picker.
  await page
    .getByRole('button', { name: /Add exercise/ })
    .first()
    .click()
  await expect(picker.getByRole('heading', { name: 'Favourites' })).toBeVisible()
})

test('custom exercise with your own steps and muscles', async ({ page }) => {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page
    .getByRole('button', { name: /Add exercise/ })
    .first()
    .click()
  const picker = page.getByRole('dialog', { name: 'Add exercises' })
  await picker.getByRole('button', { name: 'Create custom exercise' }).click()
  await picker.getByLabel('Name').fill('Landmine Press')
  await picker.getByLabel('Primary muscle').selectOption('shoulders')
  await picker.getByRole('button', { name: 'Triceps' }).click()
  await picker
    .getByLabel(/How to do it/)
    .fill('Kneel in front of the bar\nPress it up and forward\nLower slowly')
  await picker.getByRole('button', { name: 'Create' }).click()
  await picker.getByRole('button', { name: 'Add 1 exercise' }).click()

  await page.getByRole('button', { name: 'How to do Landmine Press' }).click()
  const guide = page.getByRole('dialog', { name: 'Landmine Press' })
  await expect(guide.getByText('Press it up and forward')).toBeVisible()
  await expect(guide.getByRole('definition').filter({ hasText: 'Triceps' })).toBeVisible()
  await guide.getByRole('button', { name: 'Edit exercise' }).click()
  await guide.getByLabel('Name').fill('Landmine Press (Half-Kneeling)')
  await guide.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('heading', { name: 'Landmine Press (Half-Kneeling)' }).first(),
  ).toBeVisible()
})
