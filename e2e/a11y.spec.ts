import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const PAGES = [
  ['Train', './train'],
  ['History', './history'],
  ['Progress', './progress'],
  ['Exercise progress', './progress/exercise/seed-bench-press-barbell'],
  ['Body', './body'],
  ['Settings', './settings'],
] as const

test('main screens have no detectable accessibility violations (dark and light)', async ({
  page,
}) => {
  await page.goto('./settings?demo')
  await page.getByRole('button', { name: 'Load demo data' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
  await expect(page).toHaveURL(/progress/)

  const all: string[] = []
  for (const theme of ['Dark', 'Light'] as const) {
    await page.goto('./settings')
    await page.getByRole('radio', { name: theme }).click()
    await expect(page.getByRole('radio', { name: theme })).toBeChecked()
    for (const [name, url] of PAGES) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(700) // charts settle
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const summary = results.violations.map(
        (v) =>
          `${theme} ${name}: ${v.id} (${v.impact}) ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 4)
            .join(' | ')}`,
      )
      all.push(...summary)
    }
  }
  // The exercise guide sheet (body map, steps, stats) in both themes.
  for (const theme of ['Dark', 'Light'] as const) {
    await page.goto('./settings')
    await page.getByRole('radio', { name: theme }).click()
    await page.goto('./progress/exercise/seed-bench-press-barbell')
    await page.getByRole('button', { name: 'How to' }).click()
    await page.getByRole('dialog').getByText('How to do it').waitFor()
    await page.waitForTimeout(800)
    const guide = await new AxeBuilder({ page })
      .include('[role=dialog]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    all.push(
      ...guide.violations.map(
        (v) =>
          `${theme} Guide: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
      ),
    )
  }

  // The active workout screen, with a set ticked (badges, rest timer bar).
  await page.goto('./train')
  await page.getByRole('button', { name: /^Start Push/ }).click()
  await expect(page).toHaveURL(/workout/)
  await page
    .getByRole('button', { name: /^Complete set 1/ })
    .first()
    .click()
  await page.waitForTimeout(500)
  const workout = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  all.push(
    ...workout.violations.map(
      (v) =>
        `Light Workout: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
    ),
  )
  expect(all, all.join('\n')).toEqual([])
})
