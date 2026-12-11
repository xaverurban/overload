#!/usr/bin/env node
/**
 * Builds src/data/exercises.json from free-exercise-db (public domain / Unlicense).
 * https://github.com/yuhonas/free-exercise-db
 *
 * Usage:
 *   node scripts/build-exercises.mjs                 # downloads the source JSON
 *   node scripts/build-exercises.mjs path/to/exercises.json
 *
 * The output is committed, so normal builds never need the network. Re-run only to change
 * the curated list below. Seed ids are derived from the display name and must stay stable:
 * renaming a display name here changes its id, so don't rename shipped entries.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { CURATED, slug } from './exercise-list.mjs'
import chest from './guide-content/chest.mjs'
import back from './guide-content/back.mjs'
import shoulders from './guide-content/shoulders.mjs'
import arms from './guide-content/arms.mjs'
import legs from './guide-content/legs.mjs'
import core from './guide-content/core.mjs'

const SOURCE_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json'

const EQUIPMENT_FROM_SOURCE = {
  barbell: 'barbell',
  dumbbell: 'dumbbell',
  cable: 'cable',
  machine: 'machine',
  'body only': 'bodyweight',
  kettlebells: 'kettlebell',
  'e-z curl bar': 'ez bar',
  bands: 'band',
  other: 'other',
}

const EQUIPMENT_FROM_SUFFIX = {
  barbell: 'barbell',
  dumbbell: 'dumbbell',
  cable: 'cable',
  machine: 'machine',
  'smith machine': 'smith machine',
  'ez bar': 'ez bar',
  kettlebell: 'kettlebell',
  band: 'band',
  plate: 'plate',
}

/** Source data files these under "other"; they are bodyweight movements in practice. */
const BODYWEIGHT = new Set([
  'Ab Wheel Rollout',
  'Back Extension',
  "Captain's Chair Knee Raise",
  'Chest Dip',
  'Inverted Row',
  'Weighted Pull-Up',
])

function equipmentFor(display, src) {
  if (BODYWEIGHT.has(display)) return 'bodyweight'
  const m = /\(([^)]+)\)\s*$/.exec(display)
  if (m) {
    const key = m[1].toLowerCase()
    if (EQUIPMENT_FROM_SUFFIX[key]) return EQUIPMENT_FROM_SUFFIX[key]
  }
  if (/trap bar/i.test(display)) return 'trap bar'
  if (/farmer/i.test(display)) return 'dumbbell'
  return EQUIPMENT_FROM_SOURCE[src.equipment ?? 'other'] ?? 'other'
}

async function loadSource(arg) {
  if (arg) return JSON.parse(await readFile(arg, 'utf8'))
  const res = await fetch(SOURCE_URL)
  if (!res.ok) throw new Error(`Download failed: ${res.status}`)
  return res.json()
}

const source = await loadSource(process.argv[2])
const byName = new Map(source.map((e) => [e.name, e]))
const missing = CURATED.filter(([name]) => !byName.has(name)).map(([name]) => name)
if (missing.length) {
  console.error('Not found in source:', missing)
  process.exit(1)
}

/** Exercises where the weight field is added to (or assists) bodyweight. Core moves stay 'weighted'. */
const BODYWEIGHT_LOAD = new Set([
  'pull-up',
  'chin-up',
  'weighted-pull-up',
  'chest-dip',
  'triceps-dip',
  'bench-dip',
  'push-up',
  'decline-push-up',
  'close-grip-push-up',
  'handstand-push-up',
  'inverted-row',
  'bodyweight-squat',
  'nordic-hamstring-curl',
  'glute-ham-raise',
  'back-extension',
  'plank',
  'side-plank',
])
const ASSISTED_LOAD = new Set(['assisted-pull-up-band'])
// Logged by time or distance instead of reps.
const TRACK = { plank: 'time', 'side-plank': 'time', 'farmers-walk': 'distance' }

const seen = new Set()
const out = CURATED.map(([name, display]) => {
  const src = byName.get(name)
  const id = `seed-${slug(display)}`
  if (seen.has(id)) throw new Error(`Duplicate id ${id}`)
  seen.add(id)
  const primaryMuscle = src.primaryMuscles[0]
  const equipment = equipmentFor(display, src)
  return {
    id,
    name: display,
    primaryMuscle,
    secondaryMuscles: src.secondaryMuscles.filter((m) => m !== primaryMuscle),
    equipment,
    ...(BODYWEIGHT_LOAD.has(slug(display)) ? { loadType: 'bodyweight' } : {}),
    ...(ASSISTED_LOAD.has(slug(display)) ? { loadType: 'assisted' } : {}),
    ...(TRACK[slug(display)] ? { trackType: TRACK[slug(display)] } : {}),
  }
}).sort((a, b) => a.name.localeCompare(b.name))

const here = path.dirname(fileURLToPath(import.meta.url))
const dest = path.join(here, '..', 'src', 'data', 'exercises.json')
await writeFile(dest, JSON.stringify(out, null, 2) + '\n')
console.log(`Wrote ${out.length} exercises to ${path.relative(process.cwd(), dest)}`)

// ---- Guides: steps, cues, mistakes and images (loaded on demand by the app) ----

/** Front or rear shoulders, so the body map doesn't light up both for every shoulder exercise. */
function shoulderFocus(display, src) {
  if (![...src.primaryMuscles, ...src.secondaryMuscles].includes('shoulders')) return null
  if (/lateral raise|upright row/i.test(display)) return null
  if (
    /rear|reverse fly|reverse pec|face pull|row|pulldown|pull-up|chin-up|shrug|external rotation/i.test(
      display,
    )
  )
    return 'rear'
  if (/press|front raise|bench|fly|dip|push-up|crossover|pullover|clean/i.test(display))
    return 'front'
  return null
}

const CONTENT = { ...chest, ...back, ...shoulders, ...arms, ...legs, ...core }
const problems = []
const guides = {}
const aliases = {}
for (const [name, display] of CURATED) {
  const key = slug(display)
  const id = `seed-${key}`
  const src = byName.get(name)
  const c = CONTENT[key]
  if (!c) {
    problems.push(`${key}: no guide content`)
    continue
  }
  if (c.steps.length < 3 || c.steps.length > 6) problems.push(`${key}: ${c.steps.length} steps`)
  for (const list of ['cues', 'mistakes'])
    if (c[list] && (c[list].length < 2 || c[list].length > 3))
      problems.push(`${key}: ${c[list].length} ${list}`)
  const images = [0, 1].map((i) => `${key}-${i}.webp`)
  for (const img of images)
    if (!existsSync(path.join(here, '..', 'public', 'exercises', img)))
      problems.push(`${key}: missing image ${img} (run scripts/build-exercise-images.mjs)`)
  guides[id] = {
    level: src.level,
    mechanic: src.mechanic ?? null,
    force: src.force ?? null,
    category: src.category,
    ...(shoulderFocus(display, src) ? { shoulderFocus: shoulderFocus(display, src) } : {}),
    images,
    steps: c.steps,
    ...(c.cues ? { cues: c.cues } : {}),
    ...(c.mistakes ? { mistakes: c.mistakes } : {}),
    sourceInstructions: src.instructions,
  }
  if (c.aliases?.length) aliases[id] = c.aliases
}
const unknown = Object.keys(CONTENT).filter((k) => !CURATED.some(([, d]) => slug(d) === k))
if (unknown.length) problems.push(`content for unknown ids: ${unknown.join(', ')}`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
const guidesDest = path.join(here, '..', 'src', 'data', 'exercise-guides.json')
await writeFile(guidesDest, JSON.stringify(guides) + '\n')
const aliasDest = path.join(here, '..', 'src', 'data', 'exercise-aliases.json')
await writeFile(aliasDest, JSON.stringify(aliases, null, 1) + '\n')
const withCues = Object.values(guides).filter((g) => g.cues).length
console.log(
  `Wrote ${Object.keys(guides).length} guides (${withCues} with cues and mistakes) and ${Object.keys(aliases).length} alias lists`,
)
