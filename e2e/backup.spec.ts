import { expect, test } from '@playwright/test'

test('back up, delete everything, restore', async ({ page }, testInfo) => {
  await page.goto('./settings?demo')
  await page.getByRole('button', { name: 'Load demo data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
  await expect(page).toHaveURL(/progress/)

  // With history and no backup, Train nudges.
  await page.goto('./train')
  await expect(page.getByRole('region', { name: 'Backup reminder' })).toBeVisible()

  await page.goto('./settings')
  await expect(page.getByText('Never backed up')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up now' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^urban-workout-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const path = testInfo.outputPath('backup.json')
  await file.saveAs(path)
  await expect(page.getByText('Last backup: today')).toBeVisible()

  // Delete all: two confirmations, the second needs DELETE typed.
  await page.getByRole('button', { name: 'Delete all data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Continue' }).click()
  const really = page.getByRole('alertdialog', { name: 'Are you absolutely sure?' })
  await expect(really.getByRole('button', { name: 'Delete everything' })).toBeDisabled()
  await really.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('delete')
  await really.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('heading', { name: 'Pick a plan or build your own' })).toBeVisible()
  await page.goto('./history')
  await expect(page.getByRole('heading', { name: 'No sessions yet' })).toBeVisible()

  // Restore shows what's in the file, then brings it all back.
  await page.goto('./settings')
  await page.locator('input[type=file][accept*="json"]').setInputFiles(path)
  const confirm = page.getByRole('alertdialog', { name: 'Replace everything with this backup?' })
  await expect(
    confirm.getByRole('listitem').filter({ hasText: /^\d+ workouts, \d+ sets$/ }),
  ).toBeVisible()
  await confirm.getByRole('button', { name: 'Restore' }).click()
  await expect(page).toHaveURL(/train/)
  await expect(page.getByRole('button', { name: /^Start Push/ })).toBeVisible()
  await page.goto('./history')
  await expect(page.getByRole('link', { name: /Push/ }).first()).toBeVisible()

  // Garbage is rejected with a reason.
  await page.goto('./settings')
  await page.locator('input[type=file][accept*="json"]').setInputFiles({
    name: 'nope.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": 1}'),
  })
  await expect(page.getByText("This isn't an Urban Workout backup file.")).toBeVisible()
})
