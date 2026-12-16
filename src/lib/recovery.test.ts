import { describe, expect, it } from 'vitest'
import { groupRecovery, muscleRecovery } from './recovery'

const now = new Date('2026-12-16T18:00:00Z')
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString()
const sets = (n: number, h: number, primary: string, secondary: string[] = []) =>
  Array.from({ length: n }, () => ({ at: hoursAgo(h), primary, secondary }))

describe('muscleRecovery', () => {
  it('drops after hard training and comes back over days', () => {
    expect(muscleRecovery(sets(10, 0, 'chest'), now).get('chest')).toBe(0)
    expect(muscleRecovery(sets(10, 48, 'chest'), now).get('chest')).toBe(74)
    expect(muscleRecovery(sets(10, 72, 'chest'), now).get('chest')).toBe(86)
    expect(muscleRecovery(sets(10, 24 * 8, 'chest'), now).has('chest')).toBe(false)
  })

  it('counts secondary muscles at half', () => {
    const r = muscleRecovery(sets(10, 0, 'chest', ['triceps']), now)
    expect(r.get('triceps')).toBe(50)
  })
})

describe('groupRecovery', () => {
  it('rates groups by their least recovered muscle, least recovered first', () => {
    const r = groupRecovery(
      muscleRecovery([...sets(6, 2, 'lats'), ...sets(10, 48, 'quadriceps')], now),
    )
    expect(r[0]).toMatchObject({ group: 'Back', level: 'recovering' })
    expect(r[1]).toMatchObject({ group: 'Quads', level: 'nearly' })
    expect(r.at(-1)?.level).toBe('fresh')
  })
})
