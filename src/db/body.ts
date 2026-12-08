import { db, recordDeletions } from './db'
import type { BodyWeight, Measurement, MeasurementType } from './types'
import { newId, nowIso } from '@/lib/ids'
import type { WeighIn } from '@/lib/body'

/** Logs a weigh-in. One per local date: logging the same date again overwrites it. */
export async function logWeight(date: string, weightKg: number, note = ''): Promise<void> {
  await db.transaction('rw', db.bodyWeights, async () => {
    const existing = await db.bodyWeights.where('date').equals(date).first()
    const now = nowIso()
    if (existing) await db.bodyWeights.update(existing.id, { weightKg, note, updatedAt: now })
    else
      await db.bodyWeights.add({
        id: newId(),
        date,
        weightKg,
        note,
        createdAt: now,
        updatedAt: now,
      })
  })
}

export async function deleteWeight(id: string): Promise<void> {
  await db.transaction('rw', db.bodyWeights, db.deletions, async () => {
    await db.bodyWeights.delete(id)
    await recordDeletions('bodyWeights', [id])
  })
}

export interface ImportResult {
  added: number
  updated: number
  /** Days that already had a weigh-in and were left alone. */
  kept: number
}

/** Bulk import (e.g. from CSV). Existing days are overwritten only when `overwrite` is set. */
export async function importWeights(entries: WeighIn[], overwrite: boolean): Promise<ImportResult> {
  return db.transaction('rw', db.bodyWeights, async () => {
    const existing = new Map(
      (
        await db.bodyWeights
          .where('date')
          .anyOf(entries.map((e) => e.date))
          .toArray()
      ).map((b) => [b.date, b]),
    )
    const now = nowIso()
    const adds: BodyWeight[] = []
    const updates: BodyWeight[] = []
    let kept = 0
    for (const e of entries) {
      const prev = existing.get(e.date)
      if (!prev)
        adds.push({
          id: newId(),
          date: e.date,
          weightKg: e.weightKg,
          note: '',
          createdAt: now,
          updatedAt: now,
        })
      else if (overwrite) updates.push({ ...prev, weightKg: e.weightKg, updatedAt: now })
      else kept++
    }
    await db.bodyWeights.bulkAdd(adds)
    await db.bodyWeights.bulkPut(updates)
    return { added: adds.length, updated: updates.length, kept }
  })
}

/** Logs a measurement (e.g. waist). One per type per date; re-logging overwrites. */
export async function logMeasurement(
  type: MeasurementType,
  date: string,
  valueCm: number,
): Promise<void> {
  await db.transaction('rw', db.measurements, async () => {
    const existing = await db.measurements.where('[type+date]').equals([type, date]).first()
    const now = nowIso()
    if (existing) await db.measurements.update(existing.id, { valueCm, updatedAt: now })
    else
      await db.measurements.add({
        id: newId(),
        type,
        date,
        valueCm,
        createdAt: now,
        updatedAt: now,
      } satisfies Measurement)
  })
}

export async function deleteMeasurement(id: string): Promise<void> {
  await db.transaction('rw', db.measurements, db.deletions, async () => {
    await db.measurements.delete(id)
    await recordDeletions('measurements', [id])
  })
}
