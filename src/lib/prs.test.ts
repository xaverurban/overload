import { describe, expect, it } from 'vitest'
import { bestsFromSessions, detectPRs, livePR, type PRSession, type PRSet } from './prs'

let n = 0
const set = (weightKg: number, reps: number, type: PRSet['type'] = 'working'): PRSet => ({
  id: `s${n++}`,
  type,
  weightKg,
  reps,
})
const session = (day: number, sets: PRSet[]): PRSession => ({
  workoutId: `w${day}`,
  startedAt: `2026-01-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  sets,
})

describe('detectPRs', () => {
  it('never awards PRs on the first session', () => {
    expect(detectPRs([session(1, [set(60, 10), set(60, 10)])])).toEqual([])
  })

  it('awards weight + e1rm for a heavier lift', () => {
    const ev = detectPRs([session(1, [set(60, 10)]), session(3, [set(65, 8)])])
    expect(ev.map((e) => e.type).sort()).toEqual(['e1rm', 'weight'])
    expect(ev.find((e) => e.type === 'weight')?.value).toBe(65)
  })

  it('awards reps-at-weight only at a weight lifted before', () => {
    const ev = detectPRs([session(1, [set(60, 8)]), session(2, [set(60, 10)])])
    expect(ev.map((e) => e.type).sort()).toEqual(['e1rm', 'reps-at-weight', 'volume'])
    const r = ev.find((e) => e.type === 'reps-at-weight')
    expect(r).toMatchObject({ value: 10, weightKg: 60, workoutId: 'w2' })
  })

  it('does not award reps-at-weight at a new lighter weight', () => {
    const ev = detectPRs([session(1, [set(60, 8)]), session(2, [set(55, 12)])])
    expect(ev.filter((e) => e.type === 'reps-at-weight')).toEqual([])
  })

  it('ignores ties and warm-ups', () => {
    const ev = detectPRs([
      session(1, [set(60, 10)]),
      session(2, [set(100, 5, 'warmup'), set(60, 10)]),
    ])
    expect(ev).toEqual([])
  })

  it('awards volume PRs for more total work', () => {
    const ev = detectPRs([session(1, [set(60, 10)]), session(2, [set(60, 10), set(50, 10)])])
    expect(ev.map((e) => e.type)).toEqual(['volume'])
  })

  it('orders sessions chronologically regardless of input order', () => {
    const ev = detectPRs([session(5, [set(70, 5)]), session(1, [set(60, 5)])])
    expect(ev.find((e) => e.type === 'weight')?.workoutId).toBe('w5')
  })

  it('handles bodyweight exercises via reps-at-weight', () => {
    const ev = detectPRs([session(1, [set(0, 8)]), session(2, [set(0, 10)])])
    expect(ev.map((e) => e.type)).toEqual(['reps-at-weight'])
  })
})

describe('livePR', () => {
  const history = bestsFromSessions([{ sets: [set(60, 10), set(60, 8)] }])

  it('needs history', () => {
    expect(livePR(set(200, 1), bestsFromSessions([]), [])).toBeNull()
  })

  it('flags heavier weight', () => {
    expect(livePR(set(62.5, 6), history, [])).toBe('weight')
  })

  it('flags more reps at the same weight', () => {
    expect(livePR(set(60, 11), history, [])).toBe('e1rm')
    expect(livePR(set(60, 10), history, [])).toBeNull()
  })

  it('only the set that moves the mark gets the badge', () => {
    const earlier = [set(62.5, 6)]
    expect(livePR(set(62.5, 5), history, earlier)).toBeNull()
    expect(livePR(set(65, 3), history, earlier)).toBe('weight')
  })

  it('ignores warm-ups', () => {
    expect(livePR(set(100, 5, 'warmup'), history, [])).toBeNull()
  })
})

describe('timed and distance PRs', () => {
  const held = (sec: number): PRSet => ({
    id: `t${n++}`,
    type: 'working',
    weightKg: null,
    reps: null,
    durationSec: sec,
  })
  const carried = (m: number): PRSet => ({
    id: `d${n++}`,
    type: 'working',
    weightKg: 24,
    reps: null,
    distanceM: m,
  })

  it('awards the longest hold and the farthest carry, not on the first session', () => {
    const events = detectPRs([
      session(1, [held(45), held(40)]),
      session(2, [held(50)]),
      session(3, [held(50)]),
    ])
    expect(events.map((e) => [e.type, e.value])).toEqual([['duration', 50]])
    const carries = detectPRs([session(1, [carried(30)]), session(2, [carried(40)])])
    expect(carries.map((e) => [e.type, e.value])).toEqual([['distance', 40]])
  })

  it('flags a live time PR', () => {
    const b = bestsFromSessions([{ sets: [held(45)] }])
    expect(livePR(held(50), b, [])).toBe('duration')
    expect(livePR(held(45), b, [])).toBeNull()
    expect(livePR(held(55), b, [held(60)])).toBeNull()
  })
})
