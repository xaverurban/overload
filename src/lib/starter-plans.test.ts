import { describe, expect, it } from 'vitest'
import exercises from '@/data/exercises.json'
import { planTemplates, recommendPlan, STARTER_PLANS } from './starter-plans'

describe('starter plans', () => {
  const ids = new Set(exercises.map((e) => e.id))

  it('only use built-in exercises, with sane sets and rep ranges', () => {
    for (const plan of STARTER_PLANS) {
      for (const t of planTemplates(plan)) {
        expect(t.exercises.length).toBeGreaterThan(0)
        for (const x of t.exercises) {
          expect(ids.has(x.exerciseId), x.exerciseId).toBe(true)
          expect(x.targetSets).toBeGreaterThan(0)
          expect(x.repRangeMin).toBeLessThanOrEqual(x.repRangeMax)
        }
      }
    }
  })

  it('recommends by days, place and goal', () => {
    expect(recommendPlan(3, 'muscle', 'gym').id).toBe('full-body')
    expect(recommendPlan(3, 'strength', 'gym').id).toBe('strength')
    expect(recommendPlan(4, 'fat-loss', 'gym').id).toBe('upper-lower')
    expect(recommendPlan(6, 'general', 'gym').id).toBe('ppl')
    expect(recommendPlan(5, 'muscle', 'home').id).toBe('dumbbells')
  })
})
