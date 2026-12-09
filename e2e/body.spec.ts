import { expect, test } from '@playwright/test'

test('log weight, set a goal, import and export CSV', async ({ page }) => {
  await page.goto('./body')
  await expect(page.getByRole('heading', { name: 'Your trend starts here' })).toBeVisible()

  const input = page.getByRole('textbox', { name: 'Weight in kg' })
  await input.fill('82.4')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Logged 82.4 kg. Saving again replaces it.')).toBeVisible()

  // Survives a reload, and re-logging the same day overwrites it.
  await page.reload()
  await expect(input).toHaveValue('82.4')
  await page.getByRole('button', { name: 'Increase by 0.1 kg' }).click()
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByText('Logged 82.5 kg.')).toBeVisible()

  // Goal with a too-fast rate shows the guardrail but still saves.
  await page.getByRole('button', { name: 'Set a goal' }).click()
  await page.getByLabel('Goal weight (kg)').fill('76')
  await page.getByRole('radio', { name: '1', exact: true }).click()
  await expect(page.getByText(/faster than about 1% of body weight/)).toBeVisible()
  await page.getByRole('button', { name: 'Save goal' }).click()
  await expect(page.getByText('Goal · 76.0 kg')).toBeVisible()

  // CSV import from a smart-scale style export (semicolons, day-first dates, lb).
  await page.getByRole('button', { name: 'Body options' }).click()
  await page.getByRole('menuitem', { name: 'Import CSV' }).click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'scale.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Date;Weight (lb)\n25/11/2026;181,0\n26/11/2026;180,4\n'),
  })
  await expect(page.getByText('2 weigh-ins', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Import 2 weigh-ins' }).click()
  await expect(page.getByText('Imported: 2 added')).toBeVisible()
  await expect(page.getByRole('button', { name: /Thu 26 Nov 2026.*81\.8 kg/ })).toBeVisible()

  // Export downloads a CSV with every weigh-in.
  await page.getByRole('button', { name: 'Body options' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Export CSV' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^urban-workout-weights-\d{4}-\d{2}-\d{2}\.csv$/)
  const text = await (await file.createReadStream()).toArray()
  const csv = Buffer.concat(text).toString('utf8')
  expect(csv.split('\n')[0]).toBe('date,weight_kg,weight_lb,note')
  expect(csv.trim().split('\n')).toHaveLength(4)
})
