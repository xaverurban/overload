import { describe, expect, it } from 'vitest'
import { bestRecentE1rm, repMaxTable } from './rep-max'

describe('repMaxTable', () => {
  it('inverts Epley for 1–12 reps', () => {
    const t = repMaxTable(100)
    expect(t).toHaveLength(12)
    expect(t[0]).toEqual({ reps: 1, weightKg: 100 })
    expect(t[9]!.weightKg).toBeCloseTo(75) // 100 / (1 + 10/30)
    expect(repMaxTable(0)).toEqual([])
  })
})

describe('bestRecentE1rm', () => {
  const sessions = [
    { startedAt: '2026-01-01T10:00:00Z', sets: [{ type: 'working', weightKg: 100, reps: 5 }] },
    {
      startedAt: '2026-03-01T10:00:00Z',
      sets: [
        { type: 'warmup', weightKg: 120, reps: 5 },
        { type: 'working', weightKg: 90, reps: 5 },
        { type: 'working', weightKg: 80, reps: 8 },
      ],
    },
  ]

  it('prefers recent sets and ignores warm-ups', () => {
    const r = bestRecentE1rm(sessions, '2026-02-01T00:00:00Z')
    // 90 × 5 (≈105) beats 80 × 8 (≈101); the heavier warm-up is ignored.
    expect(r?.from).toEqual({ weightKg: 90, reps: 5, startedAt: '2026-03-01T10:00:00Z' })
    expect(r?.e1rmKg).toBeCloseTo(105, 1)
  })

  it('falls back to all history', () => {
    expect(bestRecentE1rm(sessions, '2026-06-01T00:00:00Z')?.from.weightKg).toBe(100)
    expect(bestRecentE1rm([], '2026-06-01T00:00:00Z')).toBeNull()
  })
})
