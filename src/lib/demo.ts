/**
 * Deterministic demo history: ~16 weeks of a push/pull/legs routine with gradual progression,
 * occasional missed sessions, and a slowly falling body weight. Pure: returns plain rows;
 * src/db/demo.ts writes them.
 */
import { addDays, setHours, setMinutes, startOfDay } from 'date-fns'
import { localDateKey } from './dates'

export interface DemoSet {
  weightKg: number
  reps: number
  type: 'warmup' | 'working'
}
export interface DemoWorkout {
  name: string
  templateKey: string
  startedAt: Date
  durationMin: number
  exercises: { exerciseId: string; sets: DemoSet[] }[]
}
export interface DemoTemplate {
  key: string
  name: string
  emoji: string
  colour: string
  exercises: {
    exerciseId: string
    sets: number
    min: number
    max: number
    startKg: number
    stepKg: number
  }[]
}

export const DEMO_TEMPLATES: DemoTemplate[] = [
  {
    key: 'push',
    name: 'Push',
    emoji: '🔥',
    colour: '#f97316',
    exercises: [
      {
        exerciseId: 'seed-bench-press-barbell',
        sets: 3,
        min: 6,
        max: 10,
        startKg: 60,
        stepKg: 2.5,
      },
      {
        exerciseId: 'seed-overhead-press-barbell',
        sets: 3,
        min: 6,
        max: 10,
        startKg: 35,
        stepKg: 2.5,
      },
      {
        exerciseId: 'seed-incline-bench-press-dumbbell',
        sets: 3,
        min: 8,
        max: 12,
        startKg: 20,
        stepKg: 2,
      },
      {
        exerciseId: 'seed-triceps-pushdown-rope',
        sets: 3,
        min: 10,
        max: 15,
        startKg: 20,
        stepKg: 2.5,
      },
      {
        exerciseId: 'seed-lateral-raise-dumbbell',
        sets: 3,
        min: 12,
        max: 15,
        startKg: 8,
        stepKg: 1,
      },
    ],
  },
  {
    key: 'pull',
    name: 'Back & Biceps',
    emoji: '🦍',
    colour: '#38bdf8',
    exercises: [
      { exerciseId: 'seed-deadlift-barbell', sets: 3, min: 3, max: 6, startKg: 100, stepKg: 5 },
      { exerciseId: 'seed-lat-pulldown-cable', sets: 3, min: 8, max: 12, startKg: 50, stepKg: 2.5 },
      { exerciseId: 'seed-seated-cable-row', sets: 3, min: 8, max: 12, startKg: 45, stepKg: 2.5 },
      { exerciseId: 'seed-face-pull-cable', sets: 3, min: 12, max: 15, startKg: 15, stepKg: 2.5 },
      { exerciseId: 'seed-bicep-curl-ez-bar', sets: 3, min: 8, max: 12, startKg: 25, stepKg: 2.5 },
    ],
  },
  {
    key: 'legs',
    name: 'Legs',
    emoji: '🦵',
    colour: '#c6f432',
    exercises: [
      { exerciseId: 'seed-back-squat-barbell', sets: 3, min: 5, max: 8, startKg: 80, stepKg: 2.5 },
      {
        exerciseId: 'seed-romanian-deadlift-barbell',
        sets: 3,
        min: 8,
        max: 10,
        startKg: 70,
        stepKg: 2.5,
      },
      { exerciseId: 'seed-leg-press-machine', sets: 3, min: 10, max: 15, startKg: 120, stepKg: 10 },
      {
        exerciseId: 'seed-seated-leg-curl-machine',
        sets: 3,
        min: 10,
        max: 12,
        startKg: 35,
        stepKg: 2.5,
      },
      {
        exerciseId: 'seed-standing-calf-raise-machine',
        sets: 3,
        min: 10,
        max: 15,
        startKg: 60,
        stepKg: 5,
      },
    ],
  },
]

/** Small deterministic PRNG so demo data is the same every time. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export function generateDemo(now: Date, weeks = 16) {
  const rand = rng(42)
  const start = startOfDay(addDays(now, -weeks * 7))
  // Double progression state per exercise: [weightKg, reps]
  const state = new Map<string, { kg: number; reps: number }>()
  for (const t of DEMO_TEMPLATES)
    for (const e of t.exercises) state.set(e.exerciseId, { kg: e.startKg, reps: e.min })

  const workouts: DemoWorkout[] = []
  let rotation = 0
  // Mon / Wed / Fri (+ the odd Saturday), skipping ~10% of sessions.
  for (let day = 0; day < weeks * 7; day++) {
    const date = addDays(start, day)
    const dow = date.getDay()
    const planned = dow === 1 || dow === 3 || dow === 5 || (dow === 6 && rand() < 0.25)
    if (!planned || rand() < 0.1 || date >= startOfDay(now)) continue
    const t = DEMO_TEMPLATES[rotation++ % DEMO_TEMPLATES.length]!
    const startedAt = setMinutes(
      setHours(date, 17 + Math.floor(rand() * 3)),
      Math.floor(rand() * 60),
    )
    const exercises = t.exercises.map((e) => {
      const st = state.get(e.exerciseId)!
      const sets: DemoSet[] = []
      if (e.exerciseId.includes('barbell'))
        sets.push({
          type: 'warmup',
          weightKg: Math.max(20, Math.round((st.kg * 0.5) / 2.5) * 2.5),
          reps: 8,
        })
      let allTop = true
      for (let i = 0; i < e.sets; i++) {
        const fatigue = i === e.sets - 1 && rand() < 0.5 ? 1 : 0
        const reps = Math.max(e.min - 1, st.reps - fatigue + (rand() < 0.15 ? 1 : 0))
        if (reps < e.max) allTop = false
        sets.push({ type: 'working', weightKg: st.kg, reps: Math.min(reps, e.max) })
      }
      // progress for next time
      if (allTop) state.set(e.exerciseId, { kg: st.kg + e.stepKg, reps: e.min })
      else state.set(e.exerciseId, { kg: st.kg, reps: Math.min(e.max, st.reps + 1) })
      return { exerciseId: e.exerciseId, sets }
    })
    workouts.push({
      name: t.name,
      templateKey: t.key,
      startedAt,
      durationMin: 50 + Math.floor(rand() * 30),
      exercises,
    })
  }

  // Body weight: 84 kg drifting down ~0.3 kg/week with daily noise; most days logged.
  const bodyWeights: { date: string; weightKg: number }[] = []
  for (let day = 0; day < weeks * 7; day++) {
    if (rand() < 0.2) continue
    const date = addDays(start, day)
    const trend = 84 - (0.3 * day) / 7
    const noise = (rand() - 0.5) * 1.4 + Math.sin(day / 3) * 0.3
    bodyWeights.push({ date: localDateKey(date), weightKg: Math.round((trend + noise) * 10) / 10 })
  }
  return { workouts, bodyWeights, start }
}
