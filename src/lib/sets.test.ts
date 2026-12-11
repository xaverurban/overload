import { describe, expect, it } from 'vitest'
import {
  nextSet,
  canComplete,
  formatSetShort,
  matchPrevious,
  prefillFor,
  setLabels,
  type SetLike,
} from './sets'

const s = (type: SetLike['type'], weightKg: number | null, reps: number | null): SetLike => ({
  type,
  weightKg,
  reps,
})

describe('setLabels', () => {
  it('numbers working sets and letters the rest', () => {
    expect(
      setLabels([s('warmup', 20, 10), s('working', 60, 8), s('working', 60, 8), s('drop', 40, 12)]),
    ).toEqual(['W', '1', '2', 'D'])
  })
})

describe('matchPrevious', () => {
  const previous = [s('warmup', 20, 10), s('working', 60, 10), s('working', 60, 9)]

  it('matches by position within warm-up / working lanes', () => {
    const current = [s('working', null, null), s('working', null, null), s('working', null, null)]
    expect(matchPrevious(current, previous)).toEqual([previous[1], previous[2], null])
  })

  it('is not shifted by an extra warm-up', () => {
    const current = [s('warmup', null, null), s('warmup', null, null), s('working', null, null)]
    expect(matchPrevious(current, previous)).toEqual([previous[0], null, previous[1]])
  })

  it('handles a first-ever session', () => {
    expect(matchPrevious([s('working', null, null)], [])).toEqual([null])
  })
})

describe('prefillFor', () => {
  const previous = [s('working', 60, 10), s('working', 62.5, 8)]

  it('uses the same-position set from last time', () => {
    expect(prefillFor('working', 1, previous, [])).toEqual({
      weightKg: 62.5,
      reps: 8,
      fromPrevious: true,
    })
  })

  it('falls back to the last set above in this session', () => {
    expect(prefillFor('working', 2, previous, [s('working', 65, 6)])).toEqual({
      weightKg: 65,
      reps: 6,
      fromPrevious: false,
    })
  })

  it('returns blanks with no history at all', () => {
    expect(prefillFor('working', 0, [], [])).toEqual({
      weightKg: null,
      reps: null,
      fromPrevious: false,
    })
  })
})

describe('canComplete / formatSetShort', () => {
  it('needs reps but not weight', () => {
    expect(canComplete({ reps: 10 })).toBe(true)
    expect(canComplete({ reps: null })).toBe(false)
    expect(canComplete({ reps: 0 })).toBe(false)
  })

  it('formats sets', () => {
    const f = (kg: number) => String(kg)
    expect(formatSetShort(s('working', 60, 10), f)).toBe('60 × 10')
    expect(formatSetShort(s('working', null, 12), f)).toBe('BW × 12')
    expect(formatSetShort(null, f)).toBe('—')
  })
})

describe('nextSet', () => {
  const set = (completed: boolean) => ({ completed })
  const items = [
    { id: 'a', sets: [set(true), set(true)] },
    { id: 'b', supersetId: 's', sets: [set(true), set(false)] },
    { id: 'c', supersetId: 's', sets: [set(true), set(false)] },
    { id: 'd', sets: [set(false)] },
  ]

  it('goes back to the start of a superset round', () => {
    expect(nextSet(items, 'c')?.item.id).toBe('b')
  })

  it('moves on when an exercise is done, wrapping to the top', () => {
    expect(nextSet(items, 'a')?.item.id).toBe('b')
    const done = items.map((i) => (i.id === 'd' ? i : { ...i, sets: [set(true)] }))
    expect(nextSet(done, 'a')?.item.id).toBe('d')
    expect(nextSet([{ id: 'x', sets: [set(true)] }], 'x')).toBeNull()
  })
})
