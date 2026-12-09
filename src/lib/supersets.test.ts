import { describe, expect, it } from 'vitest'
import {
  nextInSuperset,
  restsAfter,
  supersetGroup,
  supersetLabels,
  supersetPosition,
} from './supersets'

const items = [
  { id: 'a', order: 0 },
  { id: 'b', order: 1, supersetId: 's1' },
  { id: 'c', order: 2, supersetId: 's1' },
  { id: 'd', order: 3, supersetId: 's1' },
  { id: 'e', order: 4, supersetId: 's2' },
]

describe('supersets', () => {
  it('groups exercises in workout order', () => {
    expect(supersetGroup(items, 'c').map((i) => i.id)).toEqual(['b', 'c', 'd'])
    expect(supersetGroup(items, 'a').map((i) => i.id)).toEqual(['a'])
  })

  it('rests only after the last exercise of a round', () => {
    expect(restsAfter(items, 'a')).toBe(true)
    expect(restsAfter(items, 'b')).toBe(false)
    expect(restsAfter(items, 'c')).toBe(false)
    expect(restsAfter(items, 'd')).toBe(true)
    // A superset with only one exercise behaves like a normal exercise.
    expect(restsAfter(items, 'e')).toBe(true)
  })

  it('points to the next exercise in the round', () => {
    expect(nextInSuperset(items, 'b')?.id).toBe('c')
    expect(nextInSuperset(items, 'd')).toBeNull()
  })

  it('positions and labels supersets for display', () => {
    expect(['a', 'b', 'c', 'd', 'e'].map((id) => supersetPosition(items, id))).toEqual([
      null,
      'first',
      'middle',
      'last',
      null,
    ])
    expect([...supersetLabels(items)]).toEqual([['s1', 'A']])
  })
})
