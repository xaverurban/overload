import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import seed from '@/data/exercises.json'
import { db } from './db'
import { ensureSeed } from './seed'
import { DEFAULT_SETTINGS, getSettings, updateSettings } from './settings'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('seed', () => {
  it('loads the exercise library once', async () => {
    await ensureSeed()
    expect(await db.exercises.count()).toBe(seed.length)
    await ensureSeed()
    expect(await db.exercises.count()).toBe(seed.length)
  })

  it('never overwrites a user edit to a built-in exercise', async () => {
    await ensureSeed()
    const id = seed[0]!.id
    await db.exercises.update(id, { notes: 'elbows tucked' })
    await db.meta.delete('seedVersion')
    await ensureSeed()
    expect((await db.exercises.get(id))?.notes).toBe('elbows tucked')
  })

  it('has unique ids and sane fields', () => {
    expect(new Set(seed.map((s) => s.id)).size).toBe(seed.length)
    expect(seed.length).toBeGreaterThanOrEqual(150)
    for (const s of seed) {
      expect(s.name).toBeTruthy()
      expect(s.primaryMuscle).toBeTruthy()
    }
  })
})

describe('settings', () => {
  it('returns defaults before anything is saved', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('merges partial updates', async () => {
    await updateSettings({ unit: 'lb' })
    await updateSettings({ weeklyWorkoutGoal: 4 })
    const s = await getSettings()
    expect(s.unit).toBe('lb')
    expect(s.weeklyWorkoutGoal).toBe(4)
    expect(s.theme).toBe('dark')
  })
})
