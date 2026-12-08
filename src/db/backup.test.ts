import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { builtInExerciseIds, createBackup, restoreBackup } from './backup'
import { loadDemoData } from './demo'
import { createCustomExercise } from './exercises'
import { checkMilestones } from './milestones'
import { updateSettings } from './settings'
import { validateBackup } from '@/lib/backup'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
  await ensureSeed()
})

async function snapshot() {
  return {
    workouts: await db.workouts.count(),
    sets: await db.sets.count(),
    templates: await db.templates.count(),
    bodyWeights: await db.bodyWeights.count(),
    measurements: await db.measurements.count(),
    prs: await db.personalRecords.count(),
    custom: await db.exercises.filter((e) => e.isCustom).count(),
  }
}

describe('backup round trip', () => {
  it('restores exactly what was backed up, through JSON', async () => {
    await loadDemoData(new Date(2026, 11, 8))
    await createCustomExercise({
      name: 'Landmine Press',
      primaryMuscle: 'shoulders',
      equipment: 'barbell',
    })
    await updateSettings({ unit: 'lb' })
    const before = await snapshot()
    const json = JSON.stringify(await createBackup())

    // Change everything, then restore.
    await db.workouts.clear()
    await db.bodyWeights.clear()
    await createCustomExercise({ name: 'Other', primaryMuscle: 'chest', equipment: 'cable' })
    await updateSettings({ unit: 'kg' })

    const result = validateBackup(JSON.parse(json), await builtInExerciseIds())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.summary.orphansDropped).toBe(0)
    await restoreBackup(result.backup)

    expect(await snapshot()).toEqual(before)
    expect((await db.settings.get('settings'))?.unit).toBe('lb')
    expect(await db.exercises.filter((e) => e.name === 'Other').count()).toBe(0)
    // Restored history doesn't re-announce old milestones.
    expect(await checkMilestones()).toEqual([])
  })
})
