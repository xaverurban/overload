#!/usr/bin/env node
/**
 * Renders the Google Play graphics into docs/play-store/graphics/:
 * - icon-512.png (full-bleed square; Play rounds the corners itself)
 * - feature-graphic-1024x500.png
 * - screenshot-1..8 (1080×1920, captioned), taken from the real app with demo data
 *
 * Needs the production build served locally:
 *   npm run build && npx vite preview --port 4173 &
 *   node scripts/store-graphics.mjs [baseUrl]
 *
 * The clock is set to a fixed mid-October evening so the screens don't depend on the day
 * they're made (and Train doesn't show the December "Year in review" banner).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const out = path.join(root, 'docs', 'play-store', 'graphics')
const BASE = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const CLOCK = new Date('2026-10-14T17:40:00')
const LIME = '#c6f432'
const BG = '#0a0a0b'

await mkdir(out, { recursive: true })
const font = (
  await readFile(
    path.join(root, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'),
  )
).toString('base64')
const FONT_CSS = `@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}`

const browser = await chromium.launch()

// ---- 1. Raw screens from the app ----

const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2.75,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'dark',
})
await ctx.addInitScript(() => localStorage.setItem('overload-onboarded', '1'))
const page = await ctx.newPage()
await page.clock.install({ time: CLOCK })
await page.clock.resume()
const settle = (ms = 900) => page.waitForTimeout(ms)
const raw = {}
const grab = async (name) => {
  await settle()
  raw[name] = (await page.screenshot({ type: 'png' })).toString('base64')
  console.log('captured', name)
}

await page.goto(`${BASE}/settings?demo`)
await page.getByRole('button', { name: 'Load demo data' }).click()
await page.getByRole('alertdialog').getByRole('button', { name: 'Load demo' }).click()
await page.waitForURL(/progress/)
// Pick strength standards so the Progress card shows levels.
await page.getByRole('button', { name: 'Men’s standards', exact: true }).click()

// Train: up next, weekly goal, recovery.
await page.goto(`${BASE}/train`)
await grab('train')

// Recovery body map.
await page.getByRole('button', { name: /Recovery/ }).click()
await page.getByRole('dialog').getByText('Hamstrings').waitFor()
await settle(1500)
await grab('recovery')
await page.keyboard.press('Escape')

// A workout: beat last time on the first sets. It starts 55 minutes before the clock, so the
// summary shows a realistic duration (moving only the wall clock leaves animations alone).
await page.clock.setSystemTime(new Date(CLOCK.getTime() - 55 * 60_000))
await page.getByRole('button', { name: 'Push options' }).click()
await page.getByRole('button', { name: 'Start', exact: true }).click()
const bench = page.getByRole('region', { name: 'Bench Press (Barbell)' })
await bench.getByRole('button', { name: 'Complete set W' }).click()
const w1 = bench.getByLabel('Weight in kg, set 1, Bench Press (Barbell)')
await w1.fill(String(Number(await w1.inputValue()) + 2.5))
await bench.getByRole('button', { name: 'Complete set 1' }).click()
const r2 = bench.getByLabel('Reps, set 2, Bench Press (Barbell)')
await r2.fill(String(Number(await r2.inputValue()) + 1))
await bench.getByRole('button', { name: 'Complete set 2' }).click()
await page.evaluate(() => {
  document.activeElement?.blur?.()
  window.scrollTo(0, 0)
})
await settle(2500) // let the PR toast go
await grab('workout')

// Finish a realistic session (two exercises, ~55 minutes) → summary with PRs.
await bench.getByRole('button', { name: 'Complete set 3' }).click()
const ohp = page.getByRole('region', { name: 'Overhead Press (Barbell)' })
for (const set of ['W', '1', '2', '3'])
  await ohp.getByRole('button', { name: `Complete set ${set}` }).click()
if (await page.getByRole('button', { name: 'Skip' }).count())
  await page.getByRole('button', { name: 'Skip' }).click()
await settle(600)
await page.clock.setSystemTime(CLOCK)
await page.getByRole('button', { name: 'Finish', exact: true }).click()
await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click()
await page.waitForURL(/summary/)
await settle(3500) // confetti
await grab('summary')

// Progress: exercise trends and strength levels.
await page.goto(`${BASE}/progress`)
await page.getByRole('region', { name: 'Strength levels' }).waitFor()
await page.evaluate(() => {
  const el = document.querySelector('section[aria-label="Exercises"]')
  if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70)
})
await grab('progress')

// Exercise guide.
await page.goto(`${BASE}/progress/exercise/seed-bench-press-barbell`)
await page.getByRole('button', { name: 'How to' }).click()
await page.getByRole('dialog').getByText('How to do it').waitFor()
await page.waitForFunction(() =>
  [...document.querySelectorAll('[role=dialog] img')].every((i) => i.complete),
)
await settle(1200)
await grab('guide')
await page.keyboard.press('Escape')

// Body weight trend.
await page.goto(`${BASE}/body`)
await settle(1500)
await grab('body')

// Year in review.
await page.goto(`${BASE}/review/${CLOCK.getFullYear()}`)
await page.getByRole('button', { name: 'Next' }).waitFor()
await page.getByRole('button', { name: 'Next' }).click()
await page.getByRole('button', { name: 'Next' }).click()
await grab('review')
await ctx.close()

// ---- 2. Captioned 1080×1920 screenshots ----

const SHOTS = [
  [
    'train',
    'Know what to train today',
    'Up next, your weekly goal, and which muscles are recovered',
  ],
  ['workout', 'Log a set in one tap', 'Last time is filled in. Beat it by a rep or a plate'],
  ['summary', 'Every PR, celebrated', 'A summary after each session, shareable as an image'],
  ['progress', 'Watch your strength climb', 'Trends for every lift, and your strength level'],
  ['guide', 'Know how to do every lift', '173 exercises with photos, steps and form cues'],
  ['recovery', 'See which muscles are ready', 'A recovery estimate from your last 7 days'],
  ['body', 'Your weight trend, not the noise', 'A smoothed trend line and a plan to your goal'],
  ['review', 'Your year, as a story', 'Workouts, records and your biggest month'],
]

const shotPage = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
for (const [i, [name, title, sub]] of SHOTS.entries()) {
  await shotPage.setContent(`<!doctype html><html><head><style>${FONT_CSS}
    body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${BG};font-family:Geist,sans-serif;color:#f4f4f5;position:relative}
    .glow{position:absolute;inset:-200px -200px auto auto;width:900px;height:900px;border-radius:50%;background:radial-gradient(closest-side,${LIME}22,transparent)}
    h1{margin:0;position:absolute;top:120px;left:90px;right:90px;font-size:84px;line-height:1.05;font-weight:800;letter-spacing:-0.02em}
    h1 span{color:${LIME}}
    p{margin:0;position:absolute;top:330px;left:90px;right:90px;font-size:38px;line-height:1.3;color:#a1a1aa}
    .phone{position:absolute;top:470px;left:100px;width:880px;height:1550px;border-radius:64px;overflow:hidden;border:6px solid #26262b;box-shadow:0 40px 120px #000}
    .phone img{width:100%;display:block}
  </style></head><body><div class="glow"></div>
  <h1>${title.replace(/^(\S+ \S+)/, '<span>$1</span>')}</h1><p>${sub}</p>
  <div class="phone"><img src="data:image/png;base64,${raw[name]}"></div></body></html>`)
  await shotPage.waitForFunction(() => document.querySelector('img').complete)
  await shotPage.evaluate(() => document.fonts.ready)
  const file = `screenshot-${i + 1}-${name}.png`
  await writeFile(path.join(out, file), await shotPage.screenshot({ type: 'png' }))
  console.log('wrote', file)
}

// ---- 3. Feature graphic 1024×500 ----

const svg = await readFile(path.join(here, 'icon.svg'), 'utf8')
const fg = await browser.newPage({ viewport: { width: 1024, height: 500 } })
await fg.setContent(`<!doctype html><html><head><style>${FONT_CSS}
  body{margin:0;width:1024px;height:500px;overflow:hidden;background:${BG};font-family:Geist,sans-serif;color:#f4f4f5;position:relative}
  .glow{position:absolute;left:-160px;top:-220px;width:760px;height:760px;border-radius:50%;background:radial-gradient(closest-side,${LIME}26,transparent)}
  .text{position:absolute;left:64px;top:84px;width:480px}
  .brand{display:flex;align-items:center;gap:18px;font-size:30px;font-weight:800}
  .brand svg{width:64px;height:64px}
  h1{margin:34px 0 0;font-size:62px;line-height:1.02;font-weight:800;letter-spacing:-0.02em}
  h1 span{color:${LIME}}
  .tags{margin-top:26px;font-size:20px;color:#a1a1aa}
  .phone{position:absolute;width:300px;border-radius:34px;overflow:hidden;border:4px solid #26262b;box-shadow:0 24px 70px #000}
  .phone img{width:100%;display:block}
  .a{left:600px;top:70px;transform:rotate(-6deg)}
  .b{left:790px;top:40px;transform:rotate(5deg)}
</style></head><body><div class="glow"></div>
<div class="text"><div class="brand">${svg}<span>Urban Workout</span></div>
<h1>Log fast.<br><span>Beat last time.</span></h1>
<div class="tags">No ads · No account needed · Works offline</div></div>
<div class="phone a"><img src="data:image/png;base64,${raw.workout}"></div>
<div class="phone b"><img src="data:image/png;base64,${raw.train}"></div>
</body></html>`)
await fg.waitForFunction(() => [...document.images].every((i) => i.complete))
await fg.evaluate(() => document.fonts.ready)
await writeFile(
  path.join(out, 'feature-graphic-1024x500.png'),
  await fg.screenshot({ type: 'png' }),
)
console.log('wrote feature-graphic-1024x500.png')

// ---- 4. Store icon 512×512 (full bleed) ----

const square = svg.replace('rx="112"', 'rx="0"')
const ic = await browser.newPage({ viewport: { width: 512, height: 512 } })
await ic.setContent(
  `<!doctype html><html><body style="margin:0;width:512px;height:512px">${square.replace('<svg ', '<svg width="512" height="512" ')}</body></html>`,
)
await writeFile(path.join(out, 'icon-512.png'), await ic.screenshot({ type: 'png' }))
console.log('wrote icon-512.png')

await browser.close()
