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

const SOURCE_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json'

/** [source name in free-exercise-db, display name] */
const CURATED = [
  // Chest
  ['Barbell Bench Press - Medium Grip', 'Bench Press (Barbell)'],
  ['Wide-Grip Barbell Bench Press', 'Wide-Grip Bench Press (Barbell)'],
  ['Barbell Incline Bench Press - Medium Grip', 'Incline Bench Press (Barbell)'],
  ['Decline Barbell Bench Press', 'Decline Bench Press (Barbell)'],
  ['Dumbbell Bench Press', 'Bench Press (Dumbbell)'],
  ['Incline Dumbbell Press', 'Incline Bench Press (Dumbbell)'],
  ['Decline Dumbbell Bench Press', 'Decline Bench Press (Dumbbell)'],
  ['Smith Machine Bench Press', 'Bench Press (Smith Machine)'],
  ['Smith Machine Incline Bench Press', 'Incline Bench Press (Smith Machine)'],
  ['Machine Bench Press', 'Chest Press (Machine)'],
  ['Leverage Incline Chest Press', 'Incline Chest Press (Machine)'],
  ['Dumbbell Flyes', 'Chest Fly (Dumbbell)'],
  ['Incline Dumbbell Flyes', 'Incline Chest Fly (Dumbbell)'],
  ['Butterfly', 'Pec Deck (Machine)'],
  ['Cable Crossover', 'Cable Crossover'],
  ['Low Cable Crossover', 'Low-to-High Cable Fly'],
  ['Incline Cable Flye', 'Incline Cable Fly'],
  ['Dips - Chest Version', 'Chest Dip'],
  ['Pushups', 'Push-Up'],
  ['Push-Ups With Feet Elevated', 'Decline Push-Up'],
  ['Straight-Arm Dumbbell Pullover', 'Pullover (Dumbbell)'],

  // Back
  ['Barbell Deadlift', 'Deadlift (Barbell)'],
  ['Sumo Deadlift', 'Sumo Deadlift (Barbell)'],
  ['Trap Bar Deadlift', 'Trap Bar Deadlift'],
  ['Deficit Deadlift', 'Deficit Deadlift (Barbell)'],
  ['Rack Pulls', 'Rack Pull (Barbell)'],
  ['Pullups', 'Pull-Up'],
  ['Weighted Pull Ups', 'Weighted Pull-Up'],
  ['Chin-Up', 'Chin-Up'],
  ['Band Assisted Pull-Up', 'Assisted Pull-Up (Band)'],
  ['Wide-Grip Lat Pulldown', 'Lat Pulldown (Cable)'],
  ['Close-Grip Front Lat Pulldown', 'Close-Grip Lat Pulldown (Cable)'],
  ['V-Bar Pulldown', 'V-Bar Lat Pulldown (Cable)'],
  ['Underhand Cable Pulldowns', 'Reverse-Grip Lat Pulldown (Cable)'],
  ['One Arm Lat Pulldown', 'Single-Arm Lat Pulldown (Cable)'],
  ['Straight-Arm Pulldown', 'Straight-Arm Pulldown (Cable)'],
  ['Bent Over Barbell Row', 'Bent-Over Row (Barbell)'],
  ['Reverse Grip Bent-Over Rows', 'Underhand Row (Barbell)'],
  ['Bent Over Two-Dumbbell Row', 'Bent-Over Row (Dumbbell)'],
  ['One-Arm Dumbbell Row', 'Single-Arm Row (Dumbbell)'],
  ['Dumbbell Incline Row', 'Chest-Supported Row (Dumbbell)'],
  ['Smith Machine Bent Over Row', 'Bent-Over Row (Smith Machine)'],
  ['Seated Cable Rows', 'Seated Cable Row'],
  ['Seated One-arm Cable Pulley Rows', 'Single-Arm Cable Row'],
  ['T-Bar Row with Handle', 'T-Bar Row'],
  ['Lying T-Bar Row', 'Chest-Supported T-Bar Row'],
  ['Leverage Iso Row', 'Iso-Lateral Row (Machine)'],
  ['Leverage High Row', 'High Row (Machine)'],
  ['Inverted Row with Straps', 'Inverted Row'],
  ['Hyperextensions (Back Extensions)', 'Back Extension'],
  ['Good Morning', 'Good Morning (Barbell)'],
  ['Barbell Shrug', 'Shrug (Barbell)'],
  ['Dumbbell Shrug', 'Shrug (Dumbbell)'],
  ['Cable Shrugs', 'Shrug (Cable)'],
  ['Leverage Shrug', 'Shrug (Machine)'],

  // Shoulders
  ['Standing Military Press', 'Overhead Press (Barbell)'],
  ['Seated Barbell Military Press', 'Seated Overhead Press (Barbell)'],
  ['Push Press', 'Push Press (Barbell)'],
  ['Dumbbell Shoulder Press', 'Shoulder Press (Dumbbell)'],
  ['Standing Dumbbell Press', 'Standing Shoulder Press (Dumbbell)'],
  ['Arnold Dumbbell Press', 'Arnold Press (Dumbbell)'],
  ['Machine Shoulder (Military) Press', 'Shoulder Press (Machine)'],
  ['Smith Machine Overhead Shoulder Press', 'Overhead Press (Smith Machine)'],
  ['Side Lateral Raise', 'Lateral Raise (Dumbbell)'],
  ['Seated Side Lateral Raise', 'Seated Lateral Raise (Dumbbell)'],
  ['Cable Seated Lateral Raise', 'Lateral Raise (Cable)'],
  ['Front Dumbbell Raise', 'Front Raise (Dumbbell)'],
  ['Front Cable Raise', 'Front Raise (Cable)'],
  ['Front Plate Raise', 'Front Raise (Plate)'],
  ['Reverse Flyes', 'Reverse Fly (Dumbbell)'],
  ['Seated Bent-Over Rear Delt Raise', 'Seated Rear Delt Raise (Dumbbell)'],
  ['Reverse Machine Flyes', 'Reverse Pec Deck (Machine)'],
  ['Cable Rear Delt Fly', 'Rear Delt Fly (Cable)'],
  ['Face Pull', 'Face Pull (Cable)'],
  ['Upright Barbell Row', 'Upright Row (Barbell)'],
  ['Upright Cable Row', 'Upright Row (Cable)'],
  ['External Rotation with Cable', 'External Rotation (Cable)'],
  ['Handstand Push-Ups', 'Handstand Push-Up'],

  // Biceps
  ['Barbell Curl', 'Bicep Curl (Barbell)'],
  ['EZ-Bar Curl', 'Bicep Curl (EZ Bar)'],
  ['Dumbbell Bicep Curl', 'Bicep Curl (Dumbbell)'],
  ['Dumbbell Alternate Bicep Curl', 'Alternating Bicep Curl (Dumbbell)'],
  ['Standing Biceps Cable Curl', 'Bicep Curl (Cable)'],
  ['Machine Bicep Curl', 'Bicep Curl (Machine)'],
  ['Hammer Curls', 'Hammer Curl (Dumbbell)'],
  ['Cable Hammer Curls - Rope Attachment', 'Hammer Curl (Cable)'],
  ['Incline Dumbbell Curl', 'Incline Curl (Dumbbell)'],
  ['Concentration Curls', 'Concentration Curl (Dumbbell)'],
  ['Preacher Curl', 'Preacher Curl (Barbell)'],
  ['One Arm Dumbbell Preacher Curl', 'Preacher Curl (Dumbbell)'],
  ['Machine Preacher Curls', 'Preacher Curl (Machine)'],
  ['Cable Preacher Curl', 'Preacher Curl (Cable)'],
  ['Spider Curl', 'Spider Curl'],
  ['Reverse Barbell Curl', 'Reverse Curl (Barbell)'],
  ['Zottman Curl', 'Zottman Curl'],
  ['Drag Curl', 'Drag Curl (Barbell)'],
  ['Overhead Cable Curl', 'Overhead Cable Curl'],

  // Triceps
  ['Triceps Pushdown', 'Triceps Pushdown (Bar)'],
  ['Triceps Pushdown - Rope Attachment', 'Triceps Pushdown (Rope)'],
  ['Triceps Pushdown - V-Bar Attachment', 'Triceps Pushdown (V-Bar)'],
  ['Reverse Grip Triceps Pushdown', 'Reverse-Grip Triceps Pushdown'],
  ['Cable One Arm Tricep Extension', 'Single-Arm Triceps Pushdown'],
  ['Cable Rope Overhead Triceps Extension', 'Overhead Triceps Extension (Cable)'],
  ['Standing Dumbbell Triceps Extension', 'Overhead Triceps Extension (Dumbbell)'],
  ['EZ-Bar Skullcrusher', 'Skull Crusher (EZ Bar)'],
  ['Lying Dumbbell Tricep Extension', 'Skull Crusher (Dumbbell)'],
  ['Close-Grip Barbell Bench Press', 'Close-Grip Bench Press (Barbell)'],
  ['JM Press', 'JM Press (Barbell)'],
  ['Dips - Triceps Version', 'Triceps Dip'],
  ['Bench Dips', 'Bench Dip'],
  ['Dip Machine', 'Seated Dip (Machine)'],
  ['Machine Triceps Extension', 'Triceps Extension (Machine)'],
  ['Tricep Dumbbell Kickback', 'Triceps Kickback (Dumbbell)'],
  ['Push-Ups - Close Triceps Position', 'Close-Grip Push-Up'],

  // Quads / glutes / hamstrings / calves
  ['Barbell Squat', 'Back Squat (Barbell)'],
  ['Front Barbell Squat', 'Front Squat (Barbell)'],
  ['Box Squat', 'Box Squat (Barbell)'],
  ['Zercher Squats', 'Zercher Squat (Barbell)'],
  ['Smith Machine Squat', 'Squat (Smith Machine)'],
  ['Goblet Squat', 'Goblet Squat'],
  ['Bodyweight Squat', 'Bodyweight Squat'],
  ['Hack Squat', 'Hack Squat (Machine)'],
  ['Leg Press', 'Leg Press (Machine)'],
  ['Barbell Lunge', 'Lunge (Barbell)'],
  ['Dumbbell Lunges', 'Lunge (Dumbbell)'],
  ['Barbell Walking Lunge', 'Walking Lunge (Barbell)'],
  ['Dumbbell Rear Lunge', 'Reverse Lunge (Dumbbell)'],
  ['Split Squat with Dumbbells', 'Split Squat (Dumbbell)'],
  ['Dumbbell Step Ups', 'Step-Up (Dumbbell)'],
  ['Leg Extensions', 'Leg Extension (Machine)'],
  ['Romanian Deadlift', 'Romanian Deadlift (Barbell)'],
  ['Stiff-Legged Dumbbell Deadlift', 'Romanian Deadlift (Dumbbell)'],
  ['Stiff-Legged Barbell Deadlift', 'Stiff-Leg Deadlift (Barbell)'],
  ['Kettlebell One-Legged Deadlift', 'Single-Leg Romanian Deadlift (Kettlebell)'],
  ['Lying Leg Curls', 'Lying Leg Curl (Machine)'],
  ['Seated Leg Curl', 'Seated Leg Curl (Machine)'],
  ['Standing Leg Curl', 'Standing Leg Curl (Machine)'],
  ['Glute Ham Raise', 'Glute-Ham Raise'],
  ['Natural Glute Ham Raise', 'Nordic Hamstring Curl'],
  ['Barbell Hip Thrust', 'Hip Thrust (Barbell)'],
  ['Barbell Glute Bridge', 'Glute Bridge (Barbell)'],
  ['One-Legged Cable Kickback', 'Glute Kickback (Cable)'],
  ['Pull Through', 'Cable Pull-Through'],
  ['Thigh Abductor', 'Hip Abduction (Machine)'],
  ['Thigh Adductor', 'Hip Adduction (Machine)'],
  ['Standing Calf Raises', 'Standing Calf Raise (Machine)'],
  ['Seated Calf Raise', 'Seated Calf Raise (Machine)'],
  ['Calf Press On The Leg Press Machine', 'Leg Press Calf Raise (Machine)'],
  ['Standing Dumbbell Calf Raise', 'Calf Raise (Dumbbell)'],
  ['Smith Machine Calf Raise', 'Calf Raise (Smith Machine)'],

  // Core
  ['Plank', 'Plank'],
  ['Side Bridge', 'Side Plank'],
  ['Crunches', 'Crunch'],
  ['Decline Crunch', 'Decline Crunch'],
  ['Reverse Crunch', 'Reverse Crunch'],
  ['Sit-Up', 'Sit-Up'],
  ['Cable Crunch', 'Cable Crunch'],
  ['Ab Crunch Machine', 'Ab Crunch (Machine)'],
  ['Hanging Leg Raise', 'Hanging Leg Raise'],
  ['Knee/Hip Raise On Parallel Bars', "Captain's Chair Knee Raise"],
  ['Ab Roller', 'Ab Wheel Rollout'],
  ['Russian Twist', 'Russian Twist'],
  ['Pallof Press', 'Pallof Press (Cable)'],
  ['Standing Cable Wood Chop', 'Cable Woodchop'],
  ['Dead Bug', 'Dead Bug'],
  ['Dumbbell Side Bend', 'Side Bend (Dumbbell)'],

  // Forearms, full body, carries
  ['Palms-Up Barbell Wrist Curl Over A Bench', 'Wrist Curl (Barbell)'],
  ['Palms-Down Wrist Curl Over A Bench', 'Reverse Wrist Curl (Barbell)'],
  ['Wrist Roller', 'Wrist Roller'],
  ["Farmer's Walk", "Farmer's Walk"],
  ['Power Clean', 'Power Clean (Barbell)'],
  ['Clean and Press', 'Clean and Press (Barbell)'],
  ['One-Arm Kettlebell Swings', 'Kettlebell Swing'],
]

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

function slug(s) {
  return s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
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

function restFor(src, equipment, primary) {
  if (primary === 'abdominals') return 60
  if (src.mechanic === 'compound' && ['barbell', 'trap bar'].includes(equipment)) return 180
  if (src.mechanic === 'compound') return 120
  return 90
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
    defaultRestSec: restFor(src, equipment, primaryMuscle),
  }
}).sort((a, b) => a.name.localeCompare(b.name))

const here = path.dirname(fileURLToPath(import.meta.url))
const dest = path.join(here, '..', 'src', 'data', 'exercises.json')
await writeFile(dest, JSON.stringify(out, null, 2) + '\n')
console.log(`Wrote ${out.length} exercises to ${path.relative(process.cwd(), dest)}`)
