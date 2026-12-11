import type { Unit } from './units'

/**
 * What a set records besides weight:
 * - reps: weight × reps (the default)
 * - time: a hold, with optional added weight (plank, dead hang)
 * - distance: a carry or push, with optional weight (farmer's walk, sled)
 * - cardio: distance and time (run, row, bike)
 */
export type TrackType = 'reps' | 'time' | 'distance' | 'cardio'

export const TRACK_TYPES: { value: TrackType; label: string; hint: string }[] = [
  { value: 'reps', label: 'Weight & reps', hint: 'Most lifts' },
  { value: 'time', label: 'Time', hint: 'Planks, holds' },
  { value: 'distance', label: 'Distance', hint: 'Carries, sled' },
  { value: 'cardio', label: 'Distance & time', hint: 'Run, row, bike' },
]

export type SetField = 'weightKg' | 'reps' | 'durationSec' | 'distanceM'

/** One input column of a set row, with conversion between what's typed and what's stored. */
export interface FieldDef {
  key: SetField
  /** Column header, e.g. "KG", "REPS", "SEC". */
  header: string
  /** Spoken unit for labels, e.g. "seconds". */
  spoken: string
  /** Typed value → stored value. */
  toStored: (v: number) => number
  /** Stored value → typed value. */
  fromStored: (v: number) => number
  step: number
  decimal: boolean
}

const identity = (v: number) => v
const scale = (k: number) => ({
  toStored: (v: number) => v * k,
  fromStored: (v: number) => v / k,
})

const M_PER = { m: 1, yd: 0.9144, km: 1000, mi: 1609.344 } as const

export function repsField(): FieldDef {
  return {
    key: 'reps',
    header: 'Reps',
    spoken: 'reps',
    toStored: (v) => Math.round(v),
    fromStored: identity,
    step: 1,
    decimal: false,
  }
}

function secondsField(): FieldDef {
  return {
    key: 'durationSec',
    header: 'Sec',
    spoken: 'seconds',
    toStored: (v) => Math.round(v),
    fromStored: identity,
    step: 5,
    decimal: false,
  }
}

function minutesField(): FieldDef {
  return {
    key: 'durationSec',
    header: 'Min',
    spoken: 'minutes',
    toStored: (v) => Math.round(v * 60),
    fromStored: (v) => Math.round((v / 60) * 100) / 100,
    step: 1,
    decimal: true,
  }
}

function distanceField(unit: Unit, long: boolean): FieldDef {
  const u = long ? (unit === 'kg' ? 'km' : 'mi') : unit === 'kg' ? 'm' : 'yd'
  return {
    key: 'distanceM',
    header: u,
    spoken: { m: 'metres', yd: 'yards', km: 'kilometres', mi: 'miles' }[u],
    ...scale(M_PER[u]),
    step: long ? 0.5 : 5,
    decimal: long,
  }
}

/**
 * The second input column (after weight) for a track type, or for cardio both columns (cardio
 * has no weight column).
 */
export function trackFields(track: TrackType | undefined, unit: Unit): FieldDef[] {
  switch (track) {
    case 'time':
      return [secondsField()]
    case 'distance':
      return [distanceField(unit, false)]
    case 'cardio':
      return [distanceField(unit, true), minutesField()]
    default:
      return [repsField()]
  }
}

/** Whether sets of this type have a weight column. */
export function hasWeight(track: TrackType | undefined): boolean {
  return track !== 'cardio'
}

/** "45 s", "1:30", "25:00", "1:02:05". */
export function formatSeconds(sec: number): string {
  const s = Math.round(sec)
  if (s < 60) return `${s} s`
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

/** "40 m" / "44 yd", or with `long` (cardio, or 1 km and over) "5.2 km" / "3.1 mi". */
export function formatDistance(metres: number, unit: Unit, long = false): string {
  if (long || metres >= 1000) {
    const u = unit === 'kg' ? 'km' : 'mi'
    return `${Math.round((metres / M_PER[u]) * 100) / 100} ${u}`
  }
  const u = unit === 'kg' ? 'm' : 'yd'
  return `${Math.round(metres / M_PER[u])} ${u}`
}

/** Target shown on a card or template for a time exercise: "30–60 s". */
export function targetLabel(
  track: TrackType | undefined,
  min: number | undefined,
  max: number | undefined,
): string | undefined {
  if (!min || !max) return undefined
  const range = min === max ? `${min}` : `${min}–${max}`
  if (track === 'time') return `${range} s`
  if (track === 'distance' || track === 'cardio') return undefined
  return `${range} reps`
}
