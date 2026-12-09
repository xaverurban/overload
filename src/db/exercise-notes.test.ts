import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, OverloadDB } from './db'
import { favouriteIds, setExerciseNote, toggleFavourite } from './exercise-notes'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
})

describe('exercise notes', () => {
  it('saves a trimmed note and keeps the favourite flag separate', async () => {
    await setExerciseNote('seed-leg-press-machine', '  seat 4, pin 7  ')
    expect(await toggleFavourite('seed-leg-press-machine')).toBe(true)
    const row = await db.exerciseNotes.get('seed-leg-press-machine')
    expect(row).toMatchObject({ note: 'seat 4, pin 7', favourite: true })
    expect(await favouriteIds()).toEqual(new Set(['seed-leg-press-machine']))
    expect(await toggleFavourite('seed-leg-press-machine')).toBe(false)
    expect((await db.exerciseNotes.get('seed-leg-press-machine'))?.note).toBe('seat 4, pin 7')
  })
})

describe('schema upgrade', () => {
  it('moves v1 exercise notes into the v2 notes table', async () => {
    const name = 'overload-upgrade-test'
    await Dexie.delete(name)
    const v1 = new Dexie(name)
    v1.version(1).stores({ exercises: 'id, name, primaryMuscle, isCustom, updatedAt' })
    await v1.table('exercises').bulkAdd([
      { id: 'a', name: 'A', notes: 'pin 7', isCustom: false },
      { id: 'b', name: 'B', notes: '', isCustom: false },
    ])
    v1.close()

    const v2 = new OverloadDB(name)
    await v2.open()
    expect((await v2.exerciseNotes.toArray()).map((n) => [n.id, n.note])).toEqual([['a', 'pin 7']])
    v2.close()
    await Dexie.delete(name)
  })
})
