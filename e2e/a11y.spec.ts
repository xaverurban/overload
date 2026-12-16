import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const PAGES = [
  ['Train', './train'],
  ['History', './history'],
  ['History calendar', './history?view=calendar'],
  ['Progress', './progress'],
  ['Exercise progress', './progress/exercise/seed-bench-press-barbell'],
  ['Body', './body'],
  ['Settings', './settings'],
] as const

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

// Each test scans many screens; CI machines are slower than a laptop.
test.describe.configure({ timeout: 120_000 })

async function scan(page: Page, label: string, include?: string): Promise<string[]> {
  const builder = new AxeBuilder({ page }).withTags(TAGS)
  if (include) builder.include(include)
  const results = await builder.analyze()
  return results.violations.map(
    (v) =>
      `${label}: ${v.id} (${v.impact}) ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 4)
        .join(' | ')}`,
  )
}

async function setUp(page: Page, theme: 'Dark' | 'Light') {
  await page.goto('./settings?demo')
  await page.getByRole('button', { name: 'Load demo data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
  await expect(page).toHaveURL(/progress/)
  await page.goto('./settings')
  await page.getByRole('radio', { name: theme }).click()
  await expect(page.getByRole('radio', { name: theme })).toBeChecked()
}

for (const theme of ['Dark', 'Light'] as const) {
  test(`${theme} theme: no detectable accessibility violations`, async ({ page }) => {
    await setUp(page, theme)
    const all: string[] = []

    for (const [name, url] of PAGES) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(600) // charts settle
      all.push(...(await scan(page, `${theme} ${name}`)))
    }

    // Muscle recovery sheet on Train.
    await page.goto('./train')
    await page.getByRole('button', { name: /Recovery/ }).click()
    await page.getByRole('dialog').getByText('Hamstrings').waitFor()
    await page.waitForTimeout(600)
    all.push(...(await scan(page, `${theme} Recovery`, '[role=dialog]')))
    await page.keyboard.press('Escape')

    // Year in review: a story slide and the summary.
    await page.goto('./progress')
    await page.getByRole('region', { name: 'Year in review' }).getByRole('link').first().click()
    await page.getByRole('button', { name: 'Next' }).waitFor()
    all.push(...(await scan(page, `${theme} Year in review`)))

    // The exercise guide sheet (body map, steps, stats).
    await page.goto('./progress/exercise/seed-bench-press-barbell')
    await page.getByRole('button', { name: 'How to' }).click()
    await page.getByRole('dialog').getByText('How to do it').waitFor()
    await page.waitForTimeout(600)
    all.push(...(await scan(page, `${theme} Guide`, '[role=dialog]')))
    await page.keyboard.press('Escape')

    // The active workout screen, with a set ticked (badges, rest timer bar).
    await page.goto('./train')
    await page.getByRole('button', { name: /^Start Push/ }).click()
    await expect(page).toHaveURL(/workout/)
    await page
      .getByRole('button', { name: /^Complete set 1/ })
      .first()
      .click()
    await page.waitForTimeout(400)
    all.push(...(await scan(page, `${theme} Workout`)))

    // The plate calculator sheet.
    await page.getByLabel(/Weight in kg, set 1, Bench Press/).focus()
    await page.getByRole('button', { name: 'Plates' }).click()
    await page.getByRole('dialog').getByText('Each side').waitFor()
    all.push(...(await scan(page, `${theme} Plates`, '[role=dialog]')))

    expect(all, all.join('\n')).toEqual([])
  })
}
