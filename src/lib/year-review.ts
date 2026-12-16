import { startOfWeek } from 'date-fns'
import { isWorkingSet, setVolume, type CalcSet } from './calc'
import type { WeekStartsOn } from './dates'
import { muscleGroup, type MuscleGroup } from './muscles'

export interface ReviewWorkout {
  id: string
  name: string
  startedAt: string
  durationSec: number
  /** Completed sets; for volume, bodyweight exercises carry their effective load. */
  exercises: { exerciseId: string; sets: CalcSet[] }[]
}

export interface YearReview {
  year: number
  workouts: number
  sets: number
  reps: number
  volumeKg: number
  hours: number
  activeDays: number
  bestMonth: { month: number; workouts: number } | null
  favouriteWeekday: { weekday: number; workouts: number } | null
  /** Most consecutive weeks with at least one workout. */
  longestWeekStreak: number
  topExercise: { exerciseId: string; sessions: number } | null
  topMuscleGroup: { group: MuscleGroup; sets: number } | null
  prCount: number
  /** Heaviest working set of a weighted exercise (weight as entered). */
  heaviest: { exerciseId: string; weightKg: number; reps: number } | null
  biggestSession: { workoutId: string; name: string; startedAt: string; volumeKg: number } | null
  /** Compared with the year before, when it had any workouts. */
  vsLastYear: { workouts: number; volumeKg: number } | null
}

const HEADLINE_PRS = new Set(['weight', 'e1rm', 'duration', 'distance'])

/** A review needs a few workouts to say anything. */
export const REVIEW_MIN_WORKOUTS = 5

const inYear = (iso: string, year: number) => new Date(iso).getFullYear() === year

/** The year whose review to offer on the home screen: this year in December, last year in January. */
export function reviewYearToShow(now: Date): number | null {
  if (now.getMonth() === 11) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

/** Years with enough workouts for a review, newest first. */
export function reviewYears(startedAts: string[]): number[] {
  const counts = new Map<number, number>()
  for (const s of startedAts) {
    const y = new Date(s).getFullYear()
    counts.set(y, (counts.get(y) ?? 0) + 1)
  }
  return [...counts]
    .filter(([, n]) => n >= REVIEW_MIN_WORKOUTS)
    .map(([y]) => y)
    .sort((a, b) => b - a)
}

function totals(workouts: ReviewWorkout[]) {
  let sets = 0
  let reps = 0
  let volume = 0
  for (const w of workouts)
    for (const e of w.exercises)
      for (const s of e.sets.filter(isWorkingSet)) {
        sets++
        reps += s.reps ?? 0
        volume += setVolume(s)
      }
  return { sets, reps, volume }
}

function argmax<K>(m: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null
  for (const [k, v] of m) if (!best || v > best[1]) best = [k, v]
  return best
}

export function yearReview(
  all: ReviewWorkout[],
  year: number,
  opts: {
    weekStartsOn: WeekStartsOn
    primaryMuscleOf: (exerciseId: string) => string | undefined
    /** True when the weight field is the load lifted (not added to bodyweight or assistance). */
    isWeighted: (exerciseId: string) => boolean
    /** Free-barbell lifts, preferred for the "heaviest lift" (a machine number brags less). */
    isBarbell?: (exerciseId: string) => boolean
    /** PRs set, any type; only headline ones count (heaviest, best e1RM, longest, farthest). */
    prs: { type: string; achievedAt: string }[]
  },
): YearReview {
  const workouts = all
    .filter((w) => inYear(w.startedAt, year))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const t = totals(workouts)

  const days = new Set(workouts.map((w) => new Date(w.startedAt).toDateString()))
  const byMonth = new Map<number, number>()
  const byWeekday = new Map<number, number>()
  const byExercise = new Map<string, number>()
  const byGroup = new Map<MuscleGroup, number>()
  for (const w of workouts) {
    const d = new Date(w.startedAt)
    byMonth.set(d.getMonth(), (byMonth.get(d.getMonth()) ?? 0) + 1)
    byWeekday.set(d.getDay(), (byWeekday.get(d.getDay()) ?? 0) + 1)
    for (const id of new Set(w.exercises.map((e) => e.exerciseId)))
      byExercise.set(id, (byExercise.get(id) ?? 0) + 1)
    for (const e of w.exercises) {
      const g = muscleGroup(opts.primaryMuscleOf(e.exerciseId) ?? '')
      if (g) byGroup.set(g, (byGroup.get(g) ?? 0) + e.sets.filter(isWorkingSet).length)
    }
  }

  // Longest run of consecutive weeks with a workout.
  const weeks = [
    ...new Set(
      workouts.map((w) =>
        startOfWeek(new Date(w.startedAt), { weekStartsOn: opts.weekStartsOn }).getTime(),
      ),
    ),
  ].sort((a, b) => a - b)
  let longest = 0
  let run = 0
  for (let i = 0; i < weeks.length; i++) {
    // 6–8 days apart: the next week (allows for daylight-saving shifts).
    const gapDays = i === 0 ? 0 : (weeks[i]! - weeks[i - 1]!) / 86_400_000
    run = i > 0 && gapDays > 6 && gapDays < 8 ? run + 1 : 1
    longest = Math.max(longest, run)
  }

  let biggest: YearReview['biggestSession'] = null
  for (const w of workouts) {
    const vol = totals([w]).volume
    if (vol > 0 && (!biggest || vol > biggest.volumeKg))
      biggest = { workoutId: w.id, name: w.name, startedAt: w.startedAt, volumeKg: vol }
  }
  const heaviestOf = (pick: (id: string) => boolean) => {
    let heaviest: YearReview['heaviest'] = null
    for (const w of workouts)
      for (const e of w.exercises) {
        if (!opts.isWeighted(e.exerciseId) || !pick(e.exerciseId)) continue
        for (const s of e.sets.filter(isWorkingSet)) {
          const kg = s.weightKg ?? 0
          if ((s.reps ?? 0) <= 0 || kg <= 0) continue
          if (
            !heaviest ||
            kg > heaviest.weightKg ||
            (kg === heaviest.weightKg && (s.reps ?? 0) > heaviest.reps)
          )
            heaviest = { exerciseId: e.exerciseId, weightKg: kg, reps: s.reps ?? 0 }
        }
      }
    return heaviest
  }
  const heaviest = (opts.isBarbell && heaviestOf(opts.isBarbell)) || heaviestOf(() => true)

  const last = all.filter((w) => inYear(w.startedAt, year - 1))
  const month = argmax(byMonth)
  const weekday = argmax(byWeekday)
  const top = argmax(byExercise)
  const group = argmax(byGroup)
  return {
    year,
    workouts: workouts.length,
    sets: t.sets,
    reps: t.reps,
    volumeKg: t.volume,
    hours: Math.round((workouts.reduce((s, w) => s + w.durationSec, 0) / 3600) * 10) / 10,
    activeDays: days.size,
    bestMonth: month && { month: month[0], workouts: month[1] },
    favouriteWeekday: weekday && { weekday: weekday[0], workouts: weekday[1] },
    longestWeekStreak: longest,
    topExercise: top && { exerciseId: top[0], sessions: top[1] },
    topMuscleGroup: group && group[1] > 0 ? { group: group[0], sets: group[1] } : null,
    prCount: opts.prs.filter((p) => HEADLINE_PRS.has(p.type) && inYear(p.achievedAt, year)).length,
    heaviest,
    biggestSession: biggest,
    vsLastYear: last.length > 0 ? { workouts: last.length, volumeKg: totals(last).volume } : null,
  }
}
