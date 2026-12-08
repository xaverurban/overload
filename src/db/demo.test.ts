import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { loadDemoData } from './demo'
import { listWorkoutStats } from './history'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('loadDemoData', () => {
  it('writes a coherent history with PRs and weigh-ins', async () => {
    await loadDemoData(new Date(2026, 11, 8))
    expect(await db.templates.count()).toBe(3)
    const stats = await listWorkoutStats()
    expect(stats.length).toBeGreaterThan(35)
    expect(stats.every((s) => s.volume > 0 && s.durationSec > 0)).toBe(true)
    expect(await db.personalRecords.count()).toBeGreaterThan(10)
    expect(await db.bodyWeights.count()).toBeGreaterThan(80)
  })

  it('replaces existing data instead of duplicating it', async () => {
    await loadDemoData(new Date(2026, 11, 8))
    const n = await db.workouts.count()
    await loadDemoData(new Date(2026, 11, 8))
    expect(await db.workouts.count()).toBe(n)
  })
})
