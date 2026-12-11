import { localDateKey } from './dates'
import { LB_PER_KG, parseDecimal, unitToKg, type Unit } from './units'
import type { WeighIn } from './body'

/** RFC 4180-ish parser: quoted fields, "" escapes, CRLF/LF, and a delimiter sniffed from line 1. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const delimiter = sniffDelimiter(src)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.map((r) => r.map((f) => f.trim())).filter((r) => r.some((f) => f !== ''))
}

function sniffDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const counts = [',', ';', '\t'].map((d) => [d, firstLine.split(d).length - 1] as const)
  const best = counts.reduce((a, b) => (b[1] > a[1] ? b : a))
  return best[1] > 0 ? best[0] : ','
}

export type DateOrder = 'dmy' | 'mdy'

/**
 * Parses the date part of common export formats: ISO (2026-01-31, 2026-01-31T07:10:00Z,
 * 2026/01/31 07:10), numeric day-first or month-first (31/01/2026, 01-31-26, 31.01.2026)
 * and textual months ("Jan 31, 2026", "31 January 2026"). Returns "yyyy-MM-dd" or null.
 */
export function parseDateCell(raw: string, order: DateOrder): string | null {
  const s = raw.trim()
  if (!s) return null
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s)
  if (m) return ymd(+m[1]!, +m[2]!, +m[3]!)
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?!\d)/.exec(s)
  if (m) {
    const a = +m[1]!
    const b = +m[2]!
    let y = +m[3]!
    if (y < 100) y += 2000
    return order === 'dmy' ? ymd(y, b, a) : ymd(y, a, b)
  }
  if (/[a-z]/i.test(s)) {
    const t = Date.parse(s)
    if (!Number.isNaN(t)) return localDateKey(new Date(t))
  }
  return null
}

function ymd(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null
  const date = new Date(y, mo - 1, d)
  if (date.getMonth() !== mo - 1) return null // e.g. 31 Feb
  return localDateKey(date)
}

/**
 * Guesses whether numeric dates are day-first or month-first from the values themselves:
 * a first part over 12 means day-first, a second part over 12 means month-first.
 * Null when ambiguous (every value could be either) or when dates aren't numeric.
 */
export function detectDateOrder(values: string[]): DateOrder | null {
  let dmy = false
  let mdy = false
  for (const v of values) {
    const m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(v.trim())
    if (!m) continue
    if (+m[1]! > 12) dmy = true
    if (+m[2]! > 12) mdy = true
  }
  if (dmy && !mdy) return 'dmy'
  if (mdy && !dmy) return 'mdy'
  return null
}

/** Whether any value is a numeric day/month date, i.e. the order matters. */
export function hasNumericDates(values: string[]): boolean {
  return values.some((v) => /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}/.test(v.trim()))
}

export function parseWeightCell(raw: string): number | null {
  const s = raw
    .trim()
    .replace(/\s*(kgs?|lbs?|pounds?|kilograms?)\.?$/i, '')
    .trim()
  return parseDecimal(s)
}

/** Whether the first row looks like column names rather than data. */
export function looksLikeHeader(row: string[]): boolean {
  return row.some((c) => c !== '' && parseWeightCell(c) === null && !/\d/.test(c))
}

export interface ColumnGuess {
  date: number
  weight: number
  /** Unit read from a header like "Weight (lb)", if any. */
  unit: Unit | null
}

/** Picks date and weight columns from header names, falling back to the data's shape. */
export function guessColumns(rows: string[][], hasHeader: boolean): ColumnGuess {
  const header = hasHeader ? (rows[0] ?? []) : []
  const data = rows.slice(hasHeader ? 1 : 0, hasHeader ? 21 : 20)
  const width = Math.max(0, ...rows.map((r) => r.length))
  const cols = Array.from({ length: width }, (_, i) => i)
  const sample = (i: number) => data.map((r) => r[i] ?? '').filter(Boolean)
  const name = (i: number) => (header[i] ?? '').toLowerCase()

  const isDateCol = (i: number) => {
    const s = sample(i)
    return s.length > 0 && s.every((v) => parseDateCell(v, 'dmy') || parseDateCell(v, 'mdy'))
  }
  const isWeightCol = (i: number) => {
    const s = sample(i).map(parseWeightCell)
    return s.length > 0 && s.every((v) => v !== null && v >= 20 && v <= 900)
  }

  const date =
    cols.find((i) => /date|day|time/.test(name(i)) && isDateCol(i)) ?? cols.find(isDateCol) ?? 0
  const weight =
    cols.find((i) => i !== date && /weight|mass|kg|lb/.test(name(i)) && isWeightCol(i)) ??
    cols.find((i) => i !== date && isWeightCol(i)) ??
    (date === 0 ? 1 : 0)
  const h = name(weight)
  const unit: Unit | null = /(^|[^a-z])lbs?([^a-z]|$)|pound/.test(h)
    ? 'lb'
    : /(^|[^a-z])kgs?([^a-z]|$)|kilo/.test(h)
      ? 'kg'
      : null
  return { date, weight, unit }
}

export interface CsvMapping {
  hasHeader: boolean
  dateCol: number
  weightCol: number
  unit: Unit
  dateOrder: DateOrder
}

export interface MappedCsv {
  entries: WeighIn[]
  /** Rows that could not be read (bad date, bad or implausible weight). */
  skipped: number
  /** Extra weigh-ins on a day that already had one in the file (the first one is kept). */
  duplicates: number
}

/** Applies a column mapping. Keeps one weigh-in per day: the first in the file. */
export function mapCsv(rows: string[][], m: CsvMapping): MappedCsv {
  const byDate = new Map<string, number>()
  let skipped = 0
  let duplicates = 0
  for (const row of rows.slice(m.hasHeader ? 1 : 0)) {
    const date = parseDateCell(row[m.dateCol] ?? '', m.dateOrder)
    const value = parseWeightCell(row[m.weightCol] ?? '')
    const kg = value === null ? null : unitToKg(value, m.unit)
    if (!date || kg === null || kg < 20 || kg > 400) {
      skipped++
      continue
    }
    if (byDate.has(date)) {
      duplicates++
      continue
    }
    byDate.set(date, Math.round(kg * 100) / 100)
  }
  const entries = [...byDate.entries()]
    .map(([date, weightKg]) => ({ date, weightKg }))
    .sort((a, b) => a.date.localeCompare(b.date))
  return { entries, skipped, duplicates }
}

export function csvField(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** Export: date, weight in kg and lb, note. Readable back by the importer. */
export function weightsToCsv(rows: { date: string; weightKg: number; note?: string }[]): string {
  const lines = ['date,weight_kg,weight_lb,note']
  for (const r of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    const lb = r.weightKg * LB_PER_KG
    lines.push(
      [r.date, String(Math.round(r.weightKg * 100) / 100), lb.toFixed(1), csvField(r.note ?? '')]
        .map(String)
        .join(','),
    )
  }
  return lines.join('\n') + '\n'
}

export interface WorkoutCsvRow {
  startedAt: string
  workout: string
  exercise: string
  setIndex: number
  type: string
  weightKg: number | null
  reps: number | null
  rir?: number | null
  durationSec?: number | null
  distanceM?: number | null
  notes: string
}

const round2 = (v: number | null | undefined) =>
  v === null || v === undefined ? '' : String(Math.round(v * 100) / 100)

/** Every logged set, one row each: opens in any spreadsheet. */
export function workoutsToCsv(rows: WorkoutCsvRow[]): string {
  const lines = [
    'date,workout,exercise,set,set_type,weight_kg,reps,rir,duration_seconds,distance_m,notes',
  ]
  for (const r of rows)
    lines.push(
      [
        r.startedAt,
        csvField(r.workout),
        csvField(r.exercise),
        String(r.setIndex),
        r.type,
        round2(r.weightKg),
        r.reps === null ? '' : String(r.reps),
        r.rir == null ? '' : String(r.rir),
        r.durationSec == null ? '' : String(r.durationSec),
        round2(r.distanceM),
        csvField(r.notes),
      ].join(','),
    )
  return lines.join('\n') + '\n'
}
