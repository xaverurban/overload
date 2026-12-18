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

  // Tap a title to fold the card to one line, and again to open it.
  await page.getByRole('button', { name: 'Arnold Press (Dumbbell), hide sets' }).click()
  const arnold = page.getByRole('region', { name: 'Arnold Press (Dumbbell)' })
  await expect(arnold.getByText(/^0\/3 done/)).toBeVisible()
  await expect(arnold.getByRole('button', { name: /Complete set/ })).toHaveCount(0)
  await arnold.getByRole('button', { name: /Show sets/ }).click()
  await expect(arnold.getByRole('button', { name: 'Complete set 1' })).toBeVisible()

  // Tick every bench set: the card folds to one line and "Next:" names the next set.
  for (const n of ['W', '1', '2', '3'])
    await page
      .getByRole('region', { name: 'Bench Press (Barbell)' })
      .getByRole('button', { name: `Complete set ${n}` })
      .click()
  // Demo data depends on today's date, so match the shape, not the numbers.
  await expect(page.getByText(/^4 sets · best \d/)).toBeVisible()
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

test('import history from Hevy, then export every set as CSV', async ({ page }) => {
  const csv = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Bench Press (Barbell)","","","0","normal","60","10","","",""
"Upper","30 Nov 2023, 18:32","30 Nov 2023, 19:40","","Bench Press (Barbell)","","","0","normal","65","10","","",""
"Upper","30 Nov 2023, 18:32","30 Nov 2023, 19:40","","Landmine Twist","","","0","normal","20","12","","",""
`
  await page.goto('./settings')
  await page.getByLabel('Import workouts from Strong or Hevy').setInputFiles({
    name: 'hevy.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
  const sheet = page.getByRole('dialog', { name: 'Import from Hevy' })
  await expect(sheet.getByText(/2\s*workouts,\s*3\s*sets/)).toBeVisible()
  await expect(sheet.getByText(/1\s*added as custom exercises/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Import' }).click()
  await expect(page).toHaveURL(/history/)
  await expect(page.getByText('Upper').first()).toBeVisible()

  // Importing the same file again adds nothing.
  await page.goto('./settings')
  await page.getByLabel('Import workouts from Strong or Hevy').setInputFiles({
    name: 'hevy.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
  await expect(page.getByText('All 2 workouts in this file are already in your log.')).toBeVisible()
  await page.keyboard.press('Escape')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const file = await download
  const text = await (await file.createReadStream()).toArray()
  const body = Buffer.concat(text).toString()
  expect(body.split('\n')[0]).toContain('date,workout,exercise,set,set_type,weight_kg,reps')
  expect(body).toContain('Landmine Twist')
})

test('year in review: a story of the year, ending in a shareable summary', async ({ page }) => {
  await loadDemo(page)
  await page.goto('./progress')
  await page.getByRole('region', { name: 'Year in review' }).getByRole('link').first().click()
  await expect(page).toHaveURL(/review\/\d{4}/)
  await expect(page.getByText(/workouts? logged/)).toBeVisible()
  for (let i = 0; i < 12 && (await page.getByRole('button', { name: 'Next' }).count()); i++)
    await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('Personal records', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share as an image' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/progress/)
})

test('recovery: a hard chest session shows chest as recovering', async ({ page }) => {
  await page.goto('./train')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByLabel('Search exercises').fill('bench press barbell')
  await page.getByRole('button', { name: /^Bench Press \(Barbell\)/ }).click()
  await page.getByRole('button', { name: 'Add 1 exercise' }).click()
  const bench = page.getByRole('region', { name: 'Bench Press (Barbell)' })
  for (let i = 0; i < 5; i++) await bench.getByRole('button', { name: 'Add set' }).click()
  for (let i = 1; i <= 8; i++) {
    await bench.getByLabel(`Weight in kg, set ${i}, Bench Press (Barbell)`).fill('60')
    await bench.getByLabel(`Reps, set ${i}, Bench Press (Barbell)`).fill('8')
    await bench.getByRole('button', { name: `Complete set ${i}` }).click()
    // The last tick folds the card, so there's no Untick button to wait for.
    if (i < 8) await expect(bench.getByRole('button', { name: `Untick set ${i}` })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('link', { name: 'Done' }).click()

  const card = page.getByRole('button', { name: /Recovery/ })
  await expect(card).toContainText('Recovering: Chest')
  await card.click()
  const sheet = page.getByRole('dialog', { name: 'Muscle recovery' })
  await expect(sheet.getByText(/^Recovering · \d+%$/).first()).toBeVisible()
  await expect(sheet.getByText('Fresh · 100%').first()).toBeVisible()
})

test('strength levels: pick standards once, see each lift’s level, or turn it off', async ({
  page,
}) => {
  await loadDemo(page)
  await page.goto('./progress')
  const card = page.getByRole('region', { name: 'Strength levels' })
  await card.getByRole('button', { name: 'Men’s standards', exact: true }).click()
  await expect(card.getByText(/× bodyweight/).first()).toBeVisible()
  await expect(
    card.getByText(/^(Starting out|Beginner|Novice|Intermediate|Advanced|Elite)$/).first(),
  ).toBeVisible()
  await card.getByRole('radio', { name: 'Off' }).click()
  await expect(page.getByText('Strength levels are off.')).toBeVisible()
  await page.getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByRole('button', { name: 'Women’s standards' })).toBeVisible()
})

test('template icons are muscle maps of what each template trains, not emoji', async ({ page }) => {
  await loadDemo(page)
  await page.goto('./train')
  const push = page.getByRole('button', { name: /^Start Push/ })
  await expect(push.locator('svg polygon').first()).toBeAttached()
  await expect(push).not.toContainText('🔥')
  // A new template with no exercises yet shows the 3D lifter.
  await page.goto('./templates/new')
  await expect(page.locator('img[src*="lifter"]')).toBeAttached()
})
