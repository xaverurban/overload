import { describe, expect, it } from 'vitest'
import seed from '@/data/exercises.json'
import { DEMO_TEMPLATES, generateDemo } from './demo'

describe('demo data', () => {
  it('only references seeded exercises', () => {
    const ids = new Set(seed.map((s) => s.id))
    for (const t of DEMO_TEMPLATES) for (const e of t.exercises) expect(ids).toContain(e.exerciseId)
  })

  it('is deterministic and roughly 3 sessions a week', () => {
    const now = new Date(2026, 11, 8)
    const a = generateDemo(now)
    const b = generateDemo(now)
    expect(a.workouts.length).toBe(b.workouts.length)
    expect(a.workouts.length).toBeGreaterThan(35)
    expect(a.workouts.length).toBeLessThan(60)
    expect(a.workouts.every((w) => w.startedAt < now)).toBe(true)
    expect(a.bodyWeights.length).toBeGreaterThan(80)
  })

  it('progresses weights over time', () => {
    const { workouts } = generateDemo(new Date(2026, 11, 8))
    const bench = workouts
      .flatMap((w) => w.exercises)
      .filter((e) => e.exerciseId === 'seed-bench-press-barbell')
      .map((e) => e.sets.find((s) => s.type === 'working')!.weightKg)
    expect(bench.at(-1)!).toBeGreaterThan(bench[0]!)
  })
})
