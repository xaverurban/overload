import { describe, expect, it } from 'vitest'
import { mergeTemplate, templateChanged } from './template-diff'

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
