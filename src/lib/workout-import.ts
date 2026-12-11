import type { SetType } from '@/db/types'
import { parseCsv } from './csv'
import { parseDecimal, unitToKg, type Unit } from './units'
import type { TrackType } from './track'
import type { Muscle } from './muscles'

/**
 * Reads workout history exported from Strong or Hevy (CSV, one row per set) into plain
 * workouts. Column names as those apps write them (checked against the open-source Ryot
 * importers); both are matched case-insensitively and with or without units in the header.
 */

export type ImportSource = 'strong' | 'hevy'

export interface ImportedSet {
  type: SetType
  weightKg: number | null
  reps: number | null
  durationSec: number | null
  distanceM: number | null
  rir: number | null
}

export interface ImportedExercise {
  name: string
  notes: string
  /** Exercises sharing a key were a superset. */
  supersetKey?: string
  sets: ImportedSet[]
}

export interface ImportedWorkout {
  name: string
  startedAt: string
  finishedAt: string
  notes: string
  exercises: ImportedExercise[]
}

export type ParseResult =
  | {
      ok: true
      source: ImportSource
      workouts: ImportedWorkout[]
      /** True when the file doesn't say whether weights are kg or lb (the `unit` given was used). */
      unitAssumed: boolean
      skippedRows: number
    }
  | { ok: false; error: string }

const MILE = 1609.344

export function parseWorkoutExport(text: string, fallbackUnit: Unit): ParseResult {
  const rows = parseCsv(text)
  if (rows.length < 2) return { ok: false, error: 'The file has no workout rows.' }
  const header = rows[0]!.map((h) => h.toLowerCase().trim())
  const col = (...names: string[]) => {
    for (const n of names) {
      const i = header.indexOf(n)
      if (i !== -1) return i
    }
    return -1
  }
  if (col('exercise_title') !== -1 && col('start_time') !== -1) return parseHevy(rows.slice(1), col)
  if (col('exercise name') !== -1 && col('set order') !== -1)
    return parseStrong(rows.slice(1), col, fallbackUnit)
  return {
    ok: false,
    error: 'This doesn’t look like a Strong or Hevy workout export.',
  }
}

type Col = (...names: string[]) => number

const cell = (row: string[], i: number) => (i === -1 ? '' : (row[i] ?? '').trim())
const num = (row: string[], i: number): number | null => {
  const v = parseDecimal(cell(row, i))
  return v === null || !Number.isFinite(v) ? null : v
}
const positive = (v: number | null) => (v !== null && v > 0 ? v : null)
/** RPE 10 = no reps left; RIR is stored 0–5. */
const rirFromRpe = (rpe: number | null) =>
  rpe === null || rpe <= 0 ? null : Math.min(5, Math.max(0, Math.round(10 - rpe)))

function setValues(
  weightKg: number | null,
  reps: number | null,
  durationSec: number | null,
  distanceM: number | null,
): Omit<ImportedSet, 'type' | 'rir'> {
  const r = positive(reps)
  return {
    weightKg: weightKg ?? 0,
    reps: r !== null ? Math.round(r) : null,
    // A set with reps keeps them as the measure; time and distance only for the others.
    durationSec: r === null ? (positive(durationSec) ? Math.round(durationSec!) : null) : null,
    distanceM: r === null ? positive(distanceM) : null,
  }
}

interface Group {
  key: string
  workout: ImportedWorkout
  byExercise: Map<string, ImportedExercise>
}

function groupInto(groups: Map<string, Group>, key: string, make: () => ImportedWorkout) {
  let g = groups.get(key)
  if (!g) {
    g = { key, workout: make(), byExercise: new Map() }
    groups.set(key, g)
  }
  return g
}

function exerciseIn(g: Group, name: string, notes: string, supersetKey?: string) {
  let e = g.byExercise.get(name)
  if (!e) {
    e = { name, notes, ...(supersetKey ? { supersetKey } : {}), sets: [] }
    g.byExercise.set(name, e)
    g.workout.exercises.push(e)
  } else if (notes && !e.notes.includes(notes)) e.notes = e.notes ? `${e.notes}\n${notes}` : notes
  return e
}

const finished = (groups: Map<string, Group>) =>
  [...groups.values()]
    .map((g) => g.workout)
    .map((w) => ({ ...w, exercises: w.exercises.filter((e) => e.sets.length > 0) }))
    .filter((w) => w.exercises.length > 0)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))

// ---- Strong ----

function parseStrong(rows: string[][], col: Col, fallbackUnit: Unit): ParseResult {
  const c = {
    date: col('date'),
    name: col('workout name'),
    durSec: col('duration (sec)'),
    dur: col('duration'),
    exercise: col('exercise name'),
    order: col('set order'),
    wKg: col('weight (kg)'),
    wLb: col('weight (lbs)', 'weight (lb)'),
    w: col('weight'),
    wUnit: col('weight unit'),
    reps: col('reps'),
    dM: col('distance (m)', 'distance (meters)', 'distance (metres)'),
    dKm: col('distance (km)'),
    dMi: col('distance (mi)', 'distance (miles)'),
    d: col('distance'),
    dUnit: col('distance unit'),
    sec: col('seconds'),
    rpe: col('rpe'),
    notes: col('notes'),
    wNotes: col('workout notes'),
  }
  const unitAssumed = c.wKg === -1 && c.wLb === -1 && c.wUnit === -1
  const groups = new Map<string, Group>()
  let skipped = 0
  for (const row of rows) {
    const started = strongDate(cell(row, c.date))
    const exercise = cell(row, c.exercise)
    const order = cell(row, c.order)
    if (!started || !exercise || /rest timer/i.test(order)) {
      skipped++
      continue
    }
    const name = cell(row, c.name) || 'Workout'
    const durationSec = num(row, c.durSec) ?? strongDuration(cell(row, c.dur))
    const g = groupInto(groups, `${started}|${name}`, () => ({
      name,
      startedAt: started,
      finishedAt: new Date(Date.parse(started) + (durationSec ?? 0) * 1000).toISOString(),
      notes: cell(row, c.wNotes),
      exercises: [],
    }))
    const weight =
      c.wKg !== -1
        ? num(row, c.wKg)
        : c.wLb !== -1
          ? lbToKg(num(row, c.wLb))
          : toKg(num(row, c.w), unitWord(cell(row, c.wUnit)) ?? fallbackUnit)
    const distance =
      c.dM !== -1
        ? num(row, c.dM)
        : c.dKm !== -1
          ? scale(num(row, c.dKm), 1000)
          : c.dMi !== -1
            ? scale(num(row, c.dMi), MILE)
            : scale(num(row, c.d), metresPer(cell(row, c.dUnit)))
    const type: SetType = /^w/i.test(order)
      ? 'warmup'
      : /^d/i.test(order)
        ? 'drop'
        : /^f/i.test(order)
          ? 'failure'
          : 'working'
    const set: ImportedSet = {
      type,
      ...setValues(weight, num(row, c.reps), num(row, c.sec), distance),
      rir: rirFromRpe(num(row, c.rpe)),
    }
    if (set.reps === null && set.durationSec === null && set.distanceM === null) {
      skipped++
      continue
    }
    exerciseIn(g, exercise, cell(row, c.notes)).sets.push(set)
  }
  return {
    ok: true,
    source: 'strong',
    workouts: finished(groups),
    unitAssumed,
    skippedRows: skipped,
  }
}

/** "2024-03-05 18:30:00", local time. */
function strongDate(raw: string): string | null {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (!m) return null
  const [, y, mo, d, h, mi, s] = m
  const date = new Date(+y!, +mo! - 1, +d!, +h!, +mi!, +(s ?? 0))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** "1h 5m", "45m", "50s" → seconds. */
function strongDuration(raw: string): number | null {
  if (!raw) return null
  let sec = 0
  let any = false
  for (const [, n, u] of raw.matchAll(/(\d+(?:\.\d+)?)\s*([hms])/gi)) {
    any = true
    sec += Number(n) * (u!.toLowerCase() === 'h' ? 3600 : u!.toLowerCase() === 'm' ? 60 : 1)
  }
  return any ? sec : null
}

// ---- Hevy ----

function parseHevy(rows: string[][], col: Col): ParseResult {
  const c = {
    title: col('title'),
    start: col('start_time'),
    end: col('end_time'),
    desc: col('description'),
    exercise: col('exercise_title'),
    superset: col('superset_id'),
    exNotes: col('exercise_notes'),
    setType: col('set_type'),
    wKg: col('weight_kg'),
    wLb: col('weight_lbs'),
    reps: col('reps'),
    dKm: col('distance_km'),
    dMi: col('distance_miles'),
    sec: col('duration_seconds'),
    rpe: col('rpe'),
  }
  const groups = new Map<string, Group>()
  let skipped = 0
  for (const row of rows) {
    const started = hevyDate(cell(row, c.start))
    const exercise = cell(row, c.exercise)
    if (!started || !exercise) {
      skipped++
      continue
    }
    const title = cell(row, c.title) || 'Workout'
    const g = groupInto(groups, `${started}|${title}`, () => ({
      name: title,
      startedAt: started,
      finishedAt: hevyDate(cell(row, c.end)) ?? started,
      notes: cell(row, c.desc),
      exercises: [],
    }))
    const weight = c.wKg !== -1 ? num(row, c.wKg) : lbToKg(num(row, c.wLb))
    const distance = c.dKm !== -1 ? scale(num(row, c.dKm), 1000) : scale(num(row, c.dMi), MILE)
    const t = cell(row, c.setType).toLowerCase()
    const type: SetType =
      t === 'warmup' ? 'warmup' : t === 'dropset' ? 'drop' : t === 'failure' ? 'failure' : 'working'
    const set: ImportedSet = {
      type,
      ...setValues(weight, num(row, c.reps), num(row, c.sec), distance),
      rir: rirFromRpe(num(row, c.rpe)),
    }
    if (set.reps === null && set.durationSec === null && set.distanceM === null) {
      skipped++
      continue
    }
    const ss = cell(row, c.superset)
    exerciseIn(g, exercise, cell(row, c.exNotes), ss ? `${g.key}|${ss}` : undefined).sets.push(set)
  }
  return {
    ok: true,
    source: 'hevy',
    workouts: finished(groups),
    unitAssumed: false,
    skippedRows: skipped,
  }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "26 Nov 2023, 18:32" or "Nov 26, 2023, 6:32 PM" (local time), or an ISO timestamp. */
function hevyDate(raw: string): string | null {
  if (!raw) return null
  let m = raw.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i)
  let day: number, mon: number, year: number, h: number, mi: number, ampm: string | undefined
  if (m) {
    ;[day, mon, year, h, mi, ampm] = [+m[1]!, monthIndex(m[2]!), +m[3]!, +m[4]!, +m[5]!, m[6]]
  } else {
    m = raw.match(/^([A-Za-z]{3})[a-z]* (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i)
    if (!m) {
      const t = Date.parse(raw)
      return Number.isNaN(t) ? null : new Date(t).toISOString()
    }
    ;[mon, day, year, h, mi, ampm] = [monthIndex(m[1]!), +m[2]!, +m[3]!, +m[4]!, +m[5]!, m[6]]
  }
  if (mon < 0) return null
  if (ampm) h = (h % 12) + (ampm.toUpperCase() === 'PM' ? 12 : 0)
  const date = new Date(year, mon, day, h, mi)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase())

// ---- Units ----

const lbToKg = (v: number | null) => (v === null ? null : unitToKg(v, 'lb'))
const toKg = (v: number | null, unit: Unit) => (v === null ? null : unitToKg(v, unit))
const scale = (v: number | null, k: number) => (v === null ? null : v * k)

function unitWord(raw: string): Unit | null {
  const u = raw.toLowerCase()
  if (u.startsWith('kg')) return 'kg'
  if (u.startsWith('lb')) return 'lb'
  return null
}

function metresPer(raw: string): number {
  const u = raw.toLowerCase()
  if (u === 'km') return 1000
  if (u === 'mi' || u.startsWith('mile')) return MILE
  if (u === 'ft' || u === 'feet') return 0.3048
  if (u === 'yd' || u.startsWith('yard')) return 0.9144
  return 1
}

// ---- Matching exercises ----

/** Lower case, no punctuation, single spaces: "Bench Press (Barbell)" → "bench press barbell". */
export function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Maps imported exercise names to exercise ids: the same name (ignoring case and punctuation),
 * else a known alias. Names with no match map to null and become custom exercises.
 */
export function matchExercises(
  names: string[],
  library: { id: string; name: string }[],
  aliases: Record<string, string[]>,
): Map<string, string | null> {
  const byName = new Map<string, string>()
  for (const e of library) byName.set(normaliseName(e.name), e.id)
  for (const [id, list] of Object.entries(aliases))
    for (const a of list) if (!byName.has(normaliseName(a))) byName.set(normaliseName(a), id)
  return new Map(names.map((n) => [n, byName.get(normaliseName(n)) ?? null]))
}

/** What an unknown exercise's sets record, from the sets themselves. */
export function inferTrack(sets: ImportedSet[]): TrackType {
  if (sets.some((s) => s.reps !== null)) return 'reps'
  const dist = sets.some((s) => s.distanceM !== null)
  const time = sets.some((s) => s.durationSec !== null)
  if (dist && time) return 'cardio'
  return dist ? 'distance' : 'time'
}

const EQUIPMENT_WORDS: [RegExp, string][] = [
  [/smith/, 'smith machine'],
  [/barbell|\bbb\b/, 'barbell'],
  [/dumbbell|\bdb\b/, 'dumbbell'],
  [/cable/, 'cable'],
  [/machine|lever|sled/, 'machine'],
  [/kettlebell/, 'kettlebell'],
  [/band/, 'band'],
  [/ez ?bar/, 'ez bar'],
  [/trap bar|hex bar/, 'trap bar'],
  [/bodyweight|assisted|weighted|pull up|chin up|push up|dip|plank/, 'bodyweight'],
]

export function guessEquipment(name: string): string {
  const n = normaliseName(name)
  return EQUIPMENT_WORDS.find(([re]) => re.test(n))?.[1] ?? 'other'
}

const MUSCLE_WORDS: [RegExp, Muscle][] = [
  [/calf|calves/, 'calves'],
  [/shrug/, 'traps'],
  [/wrist|forearm|farmer/, 'forearms'],
  [/crunch|plank|sit up|ab |abs|leg raise|core|twist/, 'abdominals'],
  [/tricep|pushdown|skull|kickback|dip/, 'triceps'],
  [/curl/, 'biceps'],
  [/leg curl|hamstring|romanian|rdl|good morning/, 'hamstrings'],
  [/hip thrust|glute|bridge/, 'glutes'],
  [/squat|leg press|lunge|leg extension|step up|run|bike|cycl|row(ing)? machine|erg/, 'quadriceps'],
  [/deadlift|back extension|hyperextension/, 'lower back'],
  [/pulldown|pull up|chin up|pullover/, 'lats'],
  [/row|face pull/, 'middle back'],
  [/lateral|shoulder|overhead|military|delt|arnold|upright/, 'shoulders'],
  [/bench|chest|fly|flye|push up|pec/, 'chest'],
]

/** A best guess at the main muscle from the name; the user can correct it later. */
export function guessMuscle(name: string): Muscle {
  const n = ` ${normaliseName(name)} `
  // "Leg curl" is hamstrings, not biceps.
  if (/leg curl|hamstring curl/.test(n)) return 'hamstrings'
  return MUSCLE_WORDS.find(([re]) => re.test(n))?.[1] ?? 'abdominals'
}
