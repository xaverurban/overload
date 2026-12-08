import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { deleteWeight, importWeights, logMeasurement, logWeight } from './body'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
})

describe('body weights', () => {
  it('keeps one weigh-in per date, overwriting on re-log', async () => {
    await logWeight('2026-01-01', 80)
    await logWeight('2026-01-01', 79.6, 'after run')
    await logWeight('2026-01-02', 79.4)
    const all = await db.bodyWeights.orderBy('date').toArray()
    expect(all.map((b) => [b.date, b.weightKg, b.note])).toEqual([
      ['2026-01-01', 79.6, 'after run'],
      ['2026-01-02', 79.4, ''],
    ])
  })

  it('deletes with a tombstone', async () => {
    await logWeight('2026-01-01', 80)
    const row = (await db.bodyWeights.toArray())[0]!
    await deleteWeight(row.id)
    expect(await db.bodyWeights.count()).toBe(0)
    expect((await db.deletions.get(row.id))?.table).toBe('bodyWeights')
  })

  it('imports, keeping or overwriting existing days', async () => {
    await logWeight('2026-01-01', 80)
    const entries = [
      { date: '2026-01-01', weightKg: 81 },
      { date: '2026-01-02', weightKg: 80.5 },
    ]
    expect(await importWeights(entries, false)).toEqual({ added: 1, updated: 0, kept: 1 })
    expect((await db.bodyWeights.where('date').equals('2026-01-01').first())?.weightKg).toBe(80)
    expect(await importWeights(entries, true)).toEqual({ added: 0, updated: 2, kept: 0 })
    expect((await db.bodyWeights.where('date').equals('2026-01-01').first())?.weightKg).toBe(81)
    expect(await db.bodyWeights.count()).toBe(2)
  })
})

describe('measurements', () => {
  it('keeps one value per type per date', async () => {
    await logMeasurement('waist', '2026-01-01', 90)
    await logMeasurement('waist', '2026-01-01', 89.5)
    await logMeasurement('waist', '2026-01-08', 89)
    const all = await db.measurements.toArray()
    expect(all.map((m) => m.valueCm).sort()).toEqual([89, 89.5])
  })
})
