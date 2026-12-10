import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { ensureSeed } from '@/db/seed'
import { logWeight } from '@/db/body'
import { createCustomExercise, updateExercise } from '@/db/exercises'
import { markRemote, nextRev } from './tracking'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('sync change tracking', () => {
  it('marks adds and updates as dirty with an increasing revision', async () => {
    await logWeight('2026-01-01', 80)
    const a = (await db.bodyWeights.toArray())[0] as unknown as Record<string, number>
    expect(a._dirty).toBe(1)
    await logWeight('2026-01-01', 79.5)
    const b = (await db.bodyWeights.toArray())[0] as unknown as Record<string, number>
    expect(b._rev).toBeGreaterThan(a._rev!)
    expect(await db.bodyWeights.where('_dirty').equals(1).count()).toBe(1)
  })

  it('leaves built-in exercises alone but tracks custom ones', async () => {
    await updateExercise('seed-bench-press-barbell', { defaultRestSec: 90 })
    expect((await db.exercises.get('seed-bench-press-barbell')) as unknown).not.toHaveProperty(
      '_dirty',
    )
    const ex = await createCustomExercise({
      name: 'Landmine Press',
      primaryMuscle: 'shoulders',
      equipment: 'barbell',
    })
    expect((await db.exercises.get(ex.id)) as unknown).toHaveProperty('_dirty', 1)
  })

  it('does not mark writes applied from the server', async () => {
    await db.transaction('rw', db.bodyWeights, async () => {
      markRemote(Dexie.currentTransaction!.idbtrans)
      await db.bodyWeights.put({
        id: 'r1',
        date: '2026-02-01',
        weightKg: 81,
        note: '',
        createdAt: '',
        updatedAt: '',
      })
    })
    expect((await db.bodyWeights.get('r1')) as unknown).not.toHaveProperty('_dirty')
  })

  it('produces strictly increasing revisions', () => {
    const revs = Array.from({ length: 5 }, nextRev)
    expect(revs.every((r, i) => i === 0 || r > revs[i - 1]!)).toBe(true)
  })
})
