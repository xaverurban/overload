import type { SetType } from '@/db/types'

/** Minimal shape the pure helpers need, so they work on DB rows and plain test objects. */
export interface SetLike {
  type: SetType
  weightKg: number | null
  reps: number | null
  completed?: boolean
}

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
): { weightKg: number | null; reps: number | null; fromPrevious: boolean } {
  const lane = previous.filter((s) =>
    type === 'warmup' ? s.type === 'warmup' : s.type !== 'warmup',
  )
  const prev = lane[laneIndex]
  if (prev) return { weightKg: prev.weightKg, reps: prev.reps, fromPrevious: true }
  const above = [...current].reverse().find((s) => (type === 'warmup') === (s.type === 'warmup'))
  if (above) return { weightKg: above.weightKg, reps: above.reps, fromPrevious: false }
  return { weightKg: null, reps: null, fromPrevious: false }
}

/** A set can be ticked once it has reps; weight may be empty (bodyweight) and counts as 0. */
export function canComplete(s: Pick<SetLike, 'reps'>): boolean {
  return s.reps !== null && s.reps > 0
}

/** "60 × 10", "BW × 12", or "—". */
export function formatSetShort(
  s: Pick<SetLike, 'weightKg' | 'reps'> | null,
  formatWeight: (kg: number) => string,
): string {
  if (!s || s.reps === null) return '—'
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
