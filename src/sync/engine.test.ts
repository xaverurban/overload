import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { ensureSeed } from '@/db/seed'
import { deleteWeight, logWeight } from '@/db/body'
import { setExerciseNote } from '@/db/exercise-notes'
import { updateSettings } from '@/db/settings'
import {
  addExercisesToWorkout,
  finishWorkout,
  startWorkout,
  toggleSetComplete,
  updateSet,
} from '@/db/workouts'
import {
  collectPush,
  localCounts,
  mergeWithAccount,
  pull,
  push,
  remoteCountsSummary,
  replaceWithAccount,
  syncNow,
} from './engine'
import { FakeTransport } from './fake-transport'

let server: FakeTransport

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
  await ensureSeed()
  server = new FakeTransport()
})

async function logBench(kg: number, finish = true) {
  const id = await startWorkout()
  await addExercisesToWorkout(id, ['seed-bench-press-barbell'])
  const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
  const set = (await db.sets.where('workoutExerciseId').equals(we.id).first())!
  await updateSet(set.id, { weightKg: kg, reps: 5 })
  await toggleSetComplete(set.id)
  if (finish) await finishWorkout(id)
  return id
}

describe('push', () => {
  it('uploads changed rows without local bookkeeping, then clears their flags', async () => {
    await logWeight('2026-01-01', 80)
    await setExerciseNote('seed-leg-press-machine', 'seat 4')
    expect(await push(server)).toBe(2)
    const [w] = server.live('bodyWeights')
    expect(w!.data).toMatchObject({ date: '2026-01-01', weightKg: 80 })
    expect(w!.data).not.toHaveProperty('_dirty')
    expect(w!.data).not.toHaveProperty('_rev')
    expect(server.live('exerciseNotes')).toHaveLength(1)
    expect((await collectPush()).rows).toHaveLength(0)
  })

  it('never uploads built-in exercises or the PR cache', async () => {
    await logBench(60)
    await push(server)
    expect(server.live('exercises')).toHaveLength(0)
    expect(server.live('personalRecords')).toHaveLength(0)
    expect(server.live('workouts')).toHaveLength(1)
  })

  it('keeps the active workout local until it is finished', async () => {
    const id = await logBench(60, false)
    await push(server)
    expect(server.live('workouts')).toHaveLength(0)
    expect(server.live('sets')).toHaveLength(0)
    await finishWorkout(id)
    await push(server)
    expect(server.live('workouts')).toHaveLength(1)
    expect(server.live('sets').length).toBeGreaterThan(0)
  })

  it('sends deletions as soft deletes', async () => {
    await logWeight('2026-01-01', 80)
    await push(server)
    const row = (await db.bodyWeights.toArray())[0]!
    await deleteWeight(row.id)
    await push(server)
    expect(server.rows.get(`bodyWeights/${row.id}`)?.deleted_at).toBeTruthy()
    expect(await db.deletions.count()).toBe(0)
  })

  it('queues changes while offline and sends them later', async () => {
    await logWeight('2026-01-01', 80)
    server.offline = true
    await expect(push(server)).rejects.toThrow('offline')
    expect((await collectPush()).rows).toHaveLength(1)
    server.offline = false
    expect(await push(server)).toBe(1)
  })
})

describe('pull', () => {
  it('applies rows from another device without marking them for upload', async () => {
    server.seed({
      table_name: 'bodyWeights',
      id: 'b1',
      data: { id: 'b1', date: '2026-02-01', weightKg: 79, note: '', createdAt: '', updatedAt: '' },
      client_updated_at: '2026-02-01T08:00:00Z',
      deleted_at: null,
    })
    expect(await pull(server)).toBe(1)
    expect((await db.bodyWeights.get('b1'))?.weightKg).toBe(79)
    expect((await collectPush()).rows).toHaveLength(0)
    // Pulling again is harmless (the cursor overlaps on purpose).
    await pull(server)
    expect(await db.bodyWeights.count()).toBe(1)
  })

  it('applies soft deletes', async () => {
    await logWeight('2026-01-01', 80)
    await push(server)
    const id = (await db.bodyWeights.toArray())[0]!.id
    server.seed({
      table_name: 'bodyWeights',
      id,
      data: null,
      client_updated_at: new Date(Date.now() + 60_000).toISOString(),
      deleted_at: new Date().toISOString(),
    })
    await pull(server)
    expect(await db.bodyWeights.get(id)).toBeUndefined()
  })

  it('rebuilds PRs from synced history', async () => {
    const other = new FakeTransport()
    // Device A logs two sessions and syncs.
    await logBench(60)
    await logBench(70)
    await push(other)
    // Device B (fresh) pulls them.
    db.close()
    await db.delete()
    await db.open()
    await ensureSeed()
    await pull(other)
    expect(await db.workouts.count()).toBe(2)
    expect(await db.personalRecords.count()).toBeGreaterThan(0)
  })
})

describe('conflicts (last write wins per row)', () => {
  it('a newer local edit beats an older server version', async () => {
    await updateSettings({ weeklyWorkoutGoal: 4 })
    server.seed({
      table_name: 'settings',
      id: 'settings',
      data: { id: 'settings', weeklyWorkoutGoal: 2, unit: 'kg' },
      client_updated_at: '2020-01-01T00:00:00Z',
      deleted_at: null,
    })
    await syncNow(server)
    expect((await db.settings.get('settings'))?.weeklyWorkoutGoal).toBe(4)
    expect(server.rows.get('settings/settings')?.data).toMatchObject({ weeklyWorkoutGoal: 4 })
  })

  it('a newer server version beats an older local edit', async () => {
    await updateSettings({ weeklyWorkoutGoal: 4 })
    server.seed({
      table_name: 'settings',
      id: 'settings',
      data: { id: 'settings', weeklyWorkoutGoal: 5, unit: 'lb' },
      client_updated_at: new Date(Date.now() + 3_600_000).toISOString(),
      deleted_at: null,
    })
    await syncNow(server)
    expect((await db.settings.get('settings'))?.weeklyWorkoutGoal).toBe(5)
    expect(server.rows.get('settings/settings')?.data).toMatchObject({ weeklyWorkoutGoal: 5 })
  })
})

describe('first sign-in', () => {
  it('merge uploads this device and downloads the account, de-duplicated by id', async () => {
    await logWeight('2026-01-01', 80)
    server.seed({
      table_name: 'bodyWeights',
      id: 'remote-1',
      data: {
        id: 'remote-1',
        date: '2026-01-02',
        weightKg: 79.8,
        note: '',
        createdAt: '',
        updatedAt: '',
      },
      client_updated_at: '2026-01-02T08:00:00Z',
      deleted_at: null,
    })
    expect(remoteCountsSummary(await server.counts())).toEqual({
      workouts: 0,
      bodyWeights: 1,
      templates: 0,
    })
    expect((await localCounts()).bodyWeights).toBe(1)
    await mergeWithAccount(server, 'user-1')
    expect(await db.bodyWeights.count()).toBe(2)
    expect(server.live('bodyWeights')).toHaveLength(2)
    await mergeWithAccount(server, 'user-1')
    expect(server.live('bodyWeights')).toHaveLength(2)
    expect((await db.meta.get('syncUserId'))?.value).toBe('user-1')
  })

  it('replace swaps this device’s data for the account’s copy', async () => {
    await logWeight('2026-01-01', 80)
    server.seed({
      table_name: 'bodyWeights',
      id: 'remote-1',
      data: {
        id: 'remote-1',
        date: '2026-01-02',
        weightKg: 79.8,
        note: '',
        createdAt: '',
        updatedAt: '',
      },
      client_updated_at: '2026-01-02T08:00:00Z',
      deleted_at: null,
    })
    await replaceWithAccount(server, 'user-1')
    expect((await db.bodyWeights.toArray()).map((b) => b.id)).toEqual(['remote-1'])
    // Built-in exercises are untouched.
    expect(await db.exercises.get('seed-bench-press-barbell')).toBeDefined()
  })
})
