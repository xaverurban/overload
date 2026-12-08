import { LB_PER_KG, type Unit } from './units'

export interface MilestoneStats {
  /** Finished workouts. */
  workouts: number
  /** Heaviest completed working set, kg. */
  maxLiftKg: number
  /** All-time volume of completed working sets, kg. */
  totalVolumeKg: number
  /** Trend weight lost since the start (goal start, else first weigh-in); null if not losing. */
  lostKg: number | null
}

export interface Milestone {
  id: string
  title: string
  body: string
  /** Big ones get confetti. */
  big: boolean
}

const WORKOUT_COUNTS = [10, 25, 50, 100, 250, 500]
const VOLUME_KG = [1_000, 10_000, 100_000, 1_000_000]
const LOST_KG = [5, 10, 15, 20]

const fmtKg = (kg: number, unit: Unit) =>
  unit === 'kg'
    ? `${kg.toLocaleString('en-US')} kg`
    : `${Math.round(kg * LB_PER_KG).toLocaleString('en-US')} lb`

/** Every milestone these stats have reached, smallest first. */
export function reachedMilestones(s: MilestoneStats, unit: Unit): Milestone[] {
  const out: Milestone[] = []
  for (const n of WORKOUT_COUNTS)
    if (s.workouts >= n)
      out.push({
        id: `workouts-${n}`,
        title: `${n} workouts`,
        body:
          n === 10
            ? 'Ten sessions logged. This is a habit now.'
            : `${n} sessions in the book. Keep stacking them.`,
        big: n >= 50,
      })
  if (s.maxLiftKg >= 100)
    out.push({
      id: 'lift-100kg',
      title: unit === 'kg' ? 'First 100 kg lift' : 'First 220 lb lift',
      body: 'Triple digits on the bar.',
      big: true,
    })
  for (const v of VOLUME_KG)
    if (s.totalVolumeKg >= v)
      out.push({
        id: `volume-${v}`,
        title: `${fmtKg(v, unit)} lifted`,
        body: 'Total volume across every working set you have logged.',
        big: v >= 100_000,
      })
  for (const l of LOST_KG)
    if (s.lostKg !== null && s.lostKg >= l)
      out.push({
        id: `lost-${l}`,
        title: `${fmtKg(l, unit)} down`,
        body: 'Measured on your trend, not a lucky morning.',
        big: l >= 10,
      })
  return out
}

/** Milestones reached but not yet celebrated. */
export function newMilestones(reached: Milestone[], awarded: readonly string[]): Milestone[] {
  const done = new Set(awarded)
  return reached.filter((m) => !done.has(m.id))
}
