import { describe, expect, it } from 'vitest'
import { mergeTemplate, supersetsChanged, templateChanged, templateUpdate } from './template-diff'

const t = [
  { exerciseId: 'a', order: 0, targetSets: 4, repRangeMin: 6, repRangeMax: 8 },
  { exerciseId: 'b', order: 1, targetSets: 3 },
]

describe('templateChanged', () => {
  it('detects adds, removes and reorders', () => {
    expect(templateChanged(t, ['a', 'b'])).toBe(false)
    expect(templateChanged(t, ['a'])).toBe(true)
    expect(templateChanged(t, ['a', 'b', 'c'])).toBe(true)
    expect(templateChanged(t, ['b', 'a'])).toBe(true)
  })
})

describe('mergeTemplate', () => {
  it('keeps settings for retained exercises and adds new ones', () => {
    expect(
      mergeTemplate(t, [
        { exerciseId: 'c', workingSets: 2, restSec: 60 },
        { exerciseId: 'a', workingSets: 5 },
      ]),
    ).toEqual([
      { exerciseId: 'c', order: 0, targetSets: 2, restSec: 60 },
      { exerciseId: 'a', order: 1, targetSets: 4, repRangeMin: 6, repRangeMax: 8 },
    ])
  })
})

describe('supersets in templates', () => {
  const t = [
    { exerciseId: 'a', order: 0, targetSets: 3 },
    { exerciseId: 'b', order: 1, targetSets: 3, supersetId: 'x' },
    { exerciseId: 'c', order: 2, targetSets: 3, supersetId: 'x' },
  ]

  it('compares grouping, not ids', () => {
    expect(supersetsChanged(t, [{}, { supersetId: 'q' }, { supersetId: 'q' }])).toBe(false)
    expect(supersetsChanged(t, [{}, {}, {}])).toBe(true)
    expect(supersetsChanged(t, [{ supersetId: 'q' }, { supersetId: 'q' }, {}])).toBe(true)
  })

  it('carries the workout’s supersets into the merged template', () => {
    const merged = mergeTemplate(t, [
      { exerciseId: 'a', workingSets: 3, supersetId: 'n' },
      { exerciseId: 'b', workingSets: 3, supersetId: 'n' },
      { exerciseId: 'c', workingSets: 3 },
    ])
    expect(merged.map((m) => m.supersetId)).toEqual(['n', 'n', undefined])
  })
})

describe('templateUpdate', () => {
  const tpl = [
    { exerciseId: 'a', order: 0, targetSets: 4 },
    { exerciseId: 'b', order: 1, targetSets: 3 },
    { exerciseId: 'c', order: 2, targetSets: 3 },
    { exerciseId: 'd', order: 3, targetSets: 3 },
  ]
  const done = (id: string, supersetId?: string) => ({
    exerciseId: id,
    workingSets: 1,
    ...(supersetId ? { supersetId } : {}),
  })

  it('does not treat a session cut short as a change', () => {
    const u = templateUpdate(tpl, [done('a')])
    expect(u.changed).toBe(false)
  })

  it('keeps skipped exercises in place when adding one', () => {
    const u = templateUpdate(tpl, [done('a'), done('x'), done('c')])
    expect(u.added).toEqual(['x'])
    expect(u.reordered).toBe(false)
    expect(u.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b', 'x', 'c', 'd'])
    expect(u.exercises.find((e) => e.exerciseId === 'b')?.targetSets).toBe(3)
  })

  it('detects a new order among the exercises done', () => {
    const u = templateUpdate(tpl, [done('c'), done('a')])
    expect(u.reordered).toBe(true)
    expect(u.exercises.map((e) => e.exerciseId)).toEqual(['c', 'd', 'a', 'b'])
  })

  it('keeps a superset whole when one partner was skipped', () => {
    const ss = [
      { exerciseId: 'a', order: 0, targetSets: 3, supersetId: 's' },
      { exerciseId: 'b', order: 1, targetSets: 3, supersetId: 's' },
    ]
    const u = templateUpdate(ss, [done('a', 'w1')])
    expect(u.changed).toBe(false)
    expect(u.exercises.map((e) => e.supersetId)).toEqual(['w1', 'w1'])
  })
})
