import type { SetType } from '@/db/types'
import { formatDistance, formatSeconds, type TrackType } from './track'
import type { Unit } from './units'

/** Minimal shape the pure helpers need, so they work on DB rows and plain test objects. */
export interface SetLike {
  type: SetType
  weightKg: number | null
  reps: number | null
  durationSec?: number | null
  distanceM?: number | null
  completed?: boolean
}

/** The values a set carries over to the next session. */
export interface SetValues {
  weightKg: number | null
  reps: number | null
  durationSec?: number | null
  distanceM?: number | null
}

const valuesOf = (s: SetLike): SetValues => ({
  weightKg: s.weightKg,
  reps: s.reps,
  ...(s.durationSec != null ? { durationSec: s.durationSec } : {}),
  ...(s.distanceM != null ? { distanceM: s.distanceM } : {}),
})

export const SET_TYPE_LABEL: Record<SetType, string> = {
  warmup: 'Warm-up',
  working: 'Working',
  drop: 'Drop set',
  failure: 'To failure',
}

/**
 * Index of each set within its "lane". Warm-ups are matched against warm-ups and everything
 * else against non-warm-ups, so adding a warm-up never shifts which previous set a working set
 * is compared with.
 */
export function laneIndexes(sets: Pick<SetLike, 'type'>[]): number[] {
  let warm = 0
  let work = 0
  return sets.map((s) => (s.type === 'warmup' ? warm++ : work++))
}

/** The label shown in the Set column: "W", "1", "2", "D", "F". Numbers count non-warm-ups. */
export function setLabels(sets: Pick<SetLike, 'type'>[]): string[] {
  const idx = laneIndexes(sets)
  return sets.map((s, i) =>
    s.type === 'warmup'
      ? 'W'
      : s.type === 'drop'
        ? 'D'
        : s.type === 'failure'
          ? 'F'
          : String(idx[i]! + 1),
  )
}

/**
 * For each current set, the set done in the same position last time (or null).
 * `previous` should be the completed sets of the last session, in order.
 */
export function matchPrevious<T extends Pick<SetLike, 'type'>>(
  current: Pick<SetLike, 'type'>[],
  previous: T[],
): (T | null)[] {
  const prevWarm = previous.filter((s) => s.type === 'warmup')
  const prevWork = previous.filter((s) => s.type !== 'warmup')
  const idx = laneIndexes(current)
  return current.map((s, i) => {
    const lane = s.type === 'warmup' ? prevWarm : prevWork
    return lane[idx[i]!] ?? null
  })
}

/** Values to pre-fill a newly added set with: same-position set from last time, else the last set above. */
export function prefillFor(
  type: SetType,
  laneIndex: number,
  previous: SetLike[],
  current: SetLike[],
): SetValues & { fromPrevious: boolean } {
  const lane = previous.filter((s) =>
    type === 'warmup' ? s.type === 'warmup' : s.type !== 'warmup',
  )
  const prev = lane[laneIndex]
  if (prev) return { ...valuesOf(prev), fromPrevious: true }
  const above = [...current].reverse().find((s) => (type === 'warmup') === (s.type === 'warmup'))
  if (above) return { ...valuesOf(above), fromPrevious: false }
  return { weightKg: null, reps: null, fromPrevious: false }
}

/**
 * A set can be ticked once it has its main value: reps, a time, or a distance (cardio needs
 * one of distance and time). Weight may be empty (bodyweight) and counts as 0.
 */
export function canComplete(
  s: Pick<SetLike, 'reps' | 'durationSec' | 'distanceM'>,
  track: TrackType = 'reps',
): boolean {
  const pos = (v: number | null | undefined) => v != null && v > 0
  if (track === 'time') return pos(s.durationSec)
  if (track === 'distance') return pos(s.distanceM)
  if (track === 'cardio') return pos(s.distanceM) || pos(s.durationSec)
  return pos(s.reps)
}

/** "60 × 10", "BW × 12", or "—". */
export function formatSetShort(
  s: Pick<SetLike, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'> | null,
  formatWeight: (kg: number) => string,
  unit: Unit = 'kg',
): string {
  if (!s) return '—'
  if (s.reps === null || s.reps === undefined) {
    // Timed, distance and cardio sets: "40 s", "24 kg · 30 m", "5 km · 25:00".
    const parts: string[] = []
    if (s.weightKg) parts.push(`${formatWeight(s.weightKg)} ${unit}`)
    if (s.distanceM) parts.push(formatDistance(s.distanceM, unit, s.durationSec != null))
    if (s.durationSec) parts.push(formatSeconds(s.durationSec))
    return parts.length > (s.weightKg ? 1 : 0) ? parts.join(' · ') : '—'
  }
  const w = s.weightKg === null || s.weightKg === 0 ? 'BW' : formatWeight(s.weightKg)
  return `${w} × ${s.reps}`
}

export interface NextSetItem {
  id: string
  supersetId?: string
  sets: { completed: boolean }[]
}

/**
 * The set to do next after resting from `fromId`: the first unticked set, searching from that
 * exercise (from the start of its superset, so a round goes back to its first exercise) to the
 * end of the workout, then from the top. Null when everything is ticked.
 */
export function nextSet<T extends NextSetItem>(
  items: T[],
  fromId?: string,
): { item: T; set: T['sets'][number] } | null {
  let start = Math.max(
    0,
    items.findIndex((i) => i.id === fromId),
  )
  const sid = items[start]?.supersetId
  if (sid) start = items.findIndex((i) => i.supersetId === sid)
  for (const item of [...items.slice(start), ...items.slice(0, start)]) {
    const set = item.sets.find((s) => !s.completed)
    if (set) return { item, set }
  }
  return null
}
