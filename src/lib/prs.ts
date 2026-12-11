import type { PRType } from '@/db/types'
import { e1rm, isWorkingSet, setVolume, type CalcSet } from './calc'

export interface PRSet extends CalcSet {
  id: string
}

export interface PRSession {
  workoutId: string
  startedAt: string
  sets: PRSet[]
}

export interface PREvent {
  type: PRType
  value: number
  /** For reps-at-weight. */
  weightKg?: number
  setId: string
  workoutId: string
  achievedAt: string
}

/** Weight and e1RM PRs get confetti; reps-at-weight and volume get a quieter badge. */
export const MAJOR_PR_TYPES: PRType[] = ['weight', 'e1rm']

const EPS = 1e-6
/** Map key for a weight, tolerant of float noise from lb ↔ kg conversion. */
export const weightKey = (kg: number) => Math.round(kg * 100)

export interface Bests {
  hasHistory: boolean
  weight: number
  e1rm: number
  volume: number
  repsAt: Map<number, number>
  /** Timed and distance sets (no reps). */
  duration: number
  distance: number
}

export function emptyBests(): Bests {
  return {
    hasHistory: false,
    weight: 0,
    e1rm: 0,
    volume: 0,
    repsAt: new Map(),
    duration: 0,
    distance: 0,
  }
}

/** Working sets logged by time or distance instead of reps. */
function untimed(s: CalcSet): boolean {
  return (s.reps ?? 0) <= 0
}
const timedWork = (sets: CalcSet[]) =>
  sets.filter(
    (s) => isWorkingSet(s) && untimed(s) && ((s.durationSec ?? 0) > 0 || (s.distanceM ?? 0) > 0),
  )

function usable(sets: PRSet[]): PRSet[] {
  return sets.filter((s) => isWorkingSet(s) && (s.reps ?? 0) > 0)
}

/** Folds a session (or some sets) into the running bests. Mutates and returns `b`. */
export function foldBests(b: Bests, sets: CalcSet[], countAsSession = true): Bests {
  const timed = timedWork(sets)
  for (const s of timed) {
    // Cardio (distance and time) PRs are by distance; holds by time.
    if ((s.distanceM ?? 0) > 0) b.distance = Math.max(b.distance, s.distanceM ?? 0)
    else b.duration = Math.max(b.duration, s.durationSec ?? 0)
  }
  if (timed.length > 0 && countAsSession) b.hasHistory = true
  const work = sets.filter((s) => isWorkingSet(s) && (s.reps ?? 0) > 0)
  if (work.length === 0) return b
  let vol = 0
  for (const s of work) {
    const w = s.weightKg ?? 0
    const r = s.reps ?? 0
    b.weight = Math.max(b.weight, w)
    b.e1rm = Math.max(b.e1rm, e1rm(w, r) ?? 0)
    const k = weightKey(w)
    b.repsAt.set(k, Math.max(b.repsAt.get(k) ?? 0, r))
    vol += setVolume(s)
  }
  if (countAsSession) {
    b.volume = Math.max(b.volume, vol)
    b.hasHistory = true
  }
  return b
}

/**
 * PR events for one exercise across its sessions, oldest first.
 * - The first session is the baseline: nothing is a PR the first time you do something.
 * - Ties are not PRs.
 * - Reps-at-weight only counts at a weight you've lifted before (a brand-new weight is
 *   a weight PR instead, if it's your heaviest).
 * - One event per type per session (the best set), except reps-at-weight: one per weight.
 */
export function detectPRs(sessions: PRSession[]): PREvent[] {
  const sorted = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const b = emptyBests()
  const events: PREvent[] = []
  for (const session of sorted) {
    const timed = timedWork(session.sets) as PRSet[]
    if (timed.length > 0) {
      if (b.hasHistory) {
        const far = timed.filter((s) => (s.distanceM ?? 0) > 0)
        const held = timed.filter((s) => !((s.distanceM ?? 0) > 0))
        const best = (list: PRSet[], v: (s: PRSet) => number) =>
          list.reduce<PRSet | null>((m, s) => (!m || v(s) > v(m) ? s : m), null)
        const d = best(far, (s) => s.distanceM ?? 0)
        if (d && (d.distanceM ?? 0) > b.distance + EPS)
          events.push(timedEvent('distance', d.distanceM ?? 0, d, session))
        const h = best(held, (s) => s.durationSec ?? 0)
        if (h && (h.durationSec ?? 0) > b.duration + EPS)
          events.push(timedEvent('duration', h.durationSec ?? 0, h, session))
      }
      foldBests(b, timed)
    }
    const work = usable(session.sets)
    if (work.length === 0) continue
    const ev = (type: PRType, value: number, set: PRSet, weightKg?: number) =>
      events.push({
        type,
        value,
        weightKg,
        setId: set.id,
        workoutId: session.workoutId,
        achievedAt: session.startedAt,
      })

    if (b.hasHistory) {
      // Heaviest weight
      const heaviest = work.reduce((m, s) =>
        (s.weightKg ?? 0) > (m.weightKg ?? 0) ||
        ((s.weightKg ?? 0) === (m.weightKg ?? 0) && (s.reps ?? 0) > (m.reps ?? 0))
          ? s
          : m,
      )
      if ((heaviest.weightKg ?? 0) > b.weight + EPS) ev('weight', heaviest.weightKg ?? 0, heaviest)

      // Estimated 1RM
      let bestE: { v: number; s: PRSet } | null = null
      for (const s of work) {
        const v = e1rm(s.weightKg ?? 0, s.reps ?? 0)
        if (v !== null && (!bestE || v > bestE.v)) bestE = { v, s }
      }
      if (bestE && bestE.v > b.e1rm + EPS) ev('e1rm', bestE.v, bestE.s)

      // Most reps at a weight lifted before
      const byWeight = new Map<number, PRSet>()
      for (const s of work) {
        const k = weightKey(s.weightKg ?? 0)
        const cur = byWeight.get(k)
        if (!cur || (s.reps ?? 0) > (cur.reps ?? 0)) byWeight.set(k, s)
      }
      for (const [k, s] of byWeight) {
        const prev = b.repsAt.get(k)
        if (prev !== undefined && (s.reps ?? 0) > prev)
          ev('reps-at-weight', s.reps ?? 0, s, s.weightKg ?? 0)
      }

      // Session volume
      const vol = work.reduce((sum, s) => sum + setVolume(s), 0)
      if (vol > b.volume + EPS) {
        const top = work.reduce((m, s) => (setVolume(s) > setVolume(m) ? s : m))
        ev('volume', vol, top)
      }
    }
    foldBests(b, work)
  }
  return events
}

function timedEvent(type: PRType, value: number, set: PRSet, session: PRSession): PREvent {
  return {
    type,
    value,
    setId: set.id,
    workoutId: session.workoutId,
    achievedAt: session.startedAt,
  }
}

/** Bests from completed history sessions (before the current workout). */
export function bestsFromSessions(sessions: Pick<PRSession, 'sets'>[]): Bests {
  const b = emptyBests()
  for (const s of sessions) foldBests(b, s.sets)
  return b
}

/**
 * Live PR check for a just-ticked set, against history bests plus the sets already completed
 * earlier in this workout (so only the set that actually moves the mark gets the badge).
 * Returns the most impressive PR type, or null. Volume is judged at the end, not per set.
 */
export function livePR(set: CalcSet, history: Bests, earlierToday: CalcSet[]): PRType | null {
  if (!history.hasHistory || !isWorkingSet(set)) return null
  const b: Bests = {
    ...history,
    repsAt: new Map(history.repsAt),
  }
  foldBests(b, earlierToday, false)
  if ((set.reps ?? 0) <= 0) {
    if ((set.distanceM ?? 0) > 0) return (set.distanceM ?? 0) > b.distance + EPS ? 'distance' : null
    if ((set.durationSec ?? 0) > 0)
      return (set.durationSec ?? 0) > b.duration + EPS ? 'duration' : null
    return null
  }
  const w = set.weightKg ?? 0
  const r = set.reps ?? 0
  if (w > b.weight + EPS) return 'weight'
  const e = e1rm(w, r)
  if (e !== null && e > b.e1rm + EPS) return 'e1rm'
  const prev = history.repsAt.get(weightKey(w))
  const prevToday = b.repsAt.get(weightKey(w))
  if (prev !== undefined && r > (prevToday ?? prev)) return 'reps-at-weight'
  return null
}

export function prLabel(type: PRType): string {
  switch (type) {
    case 'weight':
      return 'Heaviest weight'
    case 'e1rm':
      return 'Best est. 1RM'
    case 'reps-at-weight':
      return 'Most reps'
    case 'volume':
      return 'Best volume'
    case 'duration':
      return 'Longest time'
    case 'distance':
      return 'Farthest'
  }
}
