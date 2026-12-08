import { describe, expect, it } from 'vitest'
import { newMilestones, reachedMilestones, type MilestoneStats } from './milestones'

const zero: MilestoneStats = { workouts: 0, maxLiftKg: 0, totalVolumeKg: 0, lostKg: null }
const ids = (s: MilestoneStats) => reachedMilestones(s, 'kg').map((m) => m.id)

describe('reachedMilestones', () => {
  it('starts empty', () => {
    expect(ids(zero)).toEqual([])
  })

  it('counts workouts, the first 100 kg lift, volume and weight lost', () => {
    expect(ids({ workouts: 26, maxLiftKg: 100, totalVolumeKg: 12_000, lostKg: 5.2 })).toEqual([
      'workouts-10',
      'workouts-25',
      'lift-100kg',
      'volume-1000',
      'volume-10000',
      'lost-5',
    ])
    expect(ids({ ...zero, maxLiftKg: 99.9, lostKg: 4.9 })).toEqual([])
  })

  it('speaks the display unit', () => {
    const m = reachedMilestones({ ...zero, maxLiftKg: 102, totalVolumeKg: 1000, lostKg: 5 }, 'lb')
    expect(m.map((x) => x.title)).toEqual(['First 220 lb lift', '2,205 lb lifted', '11 lb down'])
  })
})

describe('newMilestones', () => {
  it('returns only the ones not celebrated yet', () => {
    const reached = reachedMilestones({ ...zero, workouts: 25 }, 'kg')
    expect(newMilestones(reached, ['workouts-10']).map((m) => m.id)).toEqual(['workouts-25'])
    expect(newMilestones(reached, ['workouts-10', 'workouts-25'])).toEqual([])
  })
})
