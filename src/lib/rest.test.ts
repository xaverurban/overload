import { describe, expect, it } from 'vitest'
import { adjustRest, remainingSec, restProgress, startRest } from './rest'

const t0 = new Date('2026-12-08T10:00:00Z')
const at = (sec: number) => new Date(t0.getTime() + sec * 1000)

describe('rest timer', () => {
  it('counts down from the stored end time', () => {
    const t = startRest(90, t0)
    expect(remainingSec(t, t0)).toBe(90)
    expect(remainingSec(t, at(30.2))).toBe(60)
    expect(remainingSec(t, at(200))).toBe(0)
    expect(restProgress(t, at(45))).toBeCloseTo(0.5)
  })

  it('adds and removes time without ending in the past', () => {
    const t = startRest(60, t0)
    expect(remainingSec(adjustRest(t, 15, at(10)), at(10))).toBe(65)
    expect(remainingSec(adjustRest(t, -15, at(10)), at(10))).toBe(35)
    expect(remainingSec(adjustRest(t, -120, at(10)), at(10))).toBe(0)
  })
})

describe('resolveRestSec', () => {
  it('prefers template, then exercise, then the default', async () => {
    const { resolveRestSec } = await import('./rest')
    expect(resolveRestSec(60, 90, 120)).toBe(60)
    expect(resolveRestSec(undefined, 90, 120)).toBe(90)
    expect(resolveRestSec(undefined, undefined, 120)).toBe(120)
  })
})
