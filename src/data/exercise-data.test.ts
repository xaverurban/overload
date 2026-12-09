/// <reference types="node" />
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import exercises from './exercises.json'
import guides from './exercise-guides.json'
import aliases from './exercise-aliases.json'
import { bodyMapRegions, type ShoulderFocus } from '@/lib/muscle-map'

type Guide = {
  images: string[]
  steps: string[]
  cues?: string[]
  mistakes?: string[]
  shoulderFocus?: ShoulderFocus
  sourceInstructions: string[]
}
const GUIDES = guides as Record<string, Guide>
const PUBLIC = fileURLToPath(new URL('../../public/exercises', import.meta.url))

describe('built-in exercise data', () => {
  it('has a guide for every exercise and no extras', () => {
    expect(Object.keys(GUIDES).sort()).toEqual(exercises.map((e) => e.id).sort())
  })

  it.each(exercises.map((e) => [e.name, e] as const))('%s is complete', (_, e) => {
    const g = GUIDES[e.id]!
    expect(g.steps.length).toBeGreaterThanOrEqual(3)
    expect(g.steps.length).toBeLessThanOrEqual(6)
    for (const s of g.steps) expect(s.length).toBeLessThanOrEqual(140)
    if (g.cues) expect(g.mistakes?.length).toBeGreaterThanOrEqual(2)
    // A few source entries have no instructions at all; ours are always present.
    expect(Array.isArray(g.sourceInstructions)).toBe(true)
    expect(g.images).toHaveLength(2)
    for (const img of g.images) {
      const file = path.join(PUBLIC, img)
      expect(existsSync(file), img).toBe(true)
      expect(statSync(file).size).toBeLessThanOrEqual(40 * 1024)
    }
    const regions = bodyMapRegions([e.primaryMuscle], e.secondaryMuscles, g.shoulderFocus)
    expect(regions.primary.length).toBeGreaterThan(0)
  })

  it('has cues and mistakes for the common lifts', () => {
    expect(Object.values(GUIDES).filter((g) => g.cues).length).toBeGreaterThanOrEqual(60)
  })

  it('only has aliases for real exercises', () => {
    const ids = new Set(exercises.map((e) => e.id))
    for (const id of Object.keys(aliases)) expect(ids.has(id), id).toBe(true)
  })
})
