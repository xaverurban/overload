import { describe, expect, it } from 'vitest'
import { daysSinceBackup, parseBackupText, shouldNudgeBackup, validateBackup } from './backup'

const t = '2026-01-01T10:00:00.000Z'
const row = { createdAt: t, updatedAt: t }

function sample() {
  return {
    app: 'overload',
    format: 1,
    schemaVersion: 1,
    appVersion: '0.1.0',
    exportedAt: t,
    tables: {
      exercises: [
        {
          id: 'custom-1',
          name: 'Landmine Press',
          primaryMuscle: 'shoulders',
          secondaryMuscles: [],
          equipment: 'barbell',
          isCustom: true,
          notes: '',
          ...row,
        },
      ],
      templates: [{ id: 'tp', name: 'Push', colour: '#fff', exercises: [], ...row }],
      workouts: [
        { id: 'w1', name: 'Push', startedAt: t, finishedAt: t, notes: '', status: 'done', ...row },
      ],
      workoutExercises: [
        { id: 'we1', workoutId: 'w1', exerciseId: 'seed-bench', order: 0, notes: '', ...row },
        { id: 'we2', workoutId: 'w1', exerciseId: 'custom-1', order: 1, notes: '', ...row },
      ],
      sets: [
        {
          id: 's1',
          workoutExerciseId: 'we1',
          order: 0,
          type: 'working',
          weightKg: 60,
          reps: 8,
          completed: true,
          ...row,
        },
        {
          id: 's2',
          workoutExerciseId: 'gone',
          order: 0,
          type: 'working',
          weightKg: 60,
          reps: 8,
          completed: true,
          ...row,
        },
      ],
      bodyWeights: [{ id: 'b1', date: '2026-01-01', weightKg: 80, note: '', ...row }],
      measurements: [],
      settings: [{ id: 'settings', unit: 'kg', weeklyWorkoutGoal: 3 }],
    },
  }
}

describe('validateBackup', () => {
  it('accepts a good file, dropping orphans and counting what is in it', () => {
    const r = validateBackup(sample(), new Set(['seed-bench']))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.summary).toEqual({
      exportedAt: t,
      workouts: 1,
      sets: 1,
      templates: 1,
      bodyWeights: 1,
      customExercises: 1,
      orphansDropped: 1,
    })
    expect(r.backup.tables.sets.map((s) => s.id)).toEqual(['s1'])
  })

  it('drops exercise rows whose exercise is unknown', () => {
    const r = validateBackup(sample())
    expect(r.ok && r.backup.tables.workoutExercises.map((w) => w.id)).toEqual(['we2'])
  })

  it('rejects other files, other formats and damaged rows', () => {
    expect(validateBackup({ hello: 1 })).toMatchObject({ ok: false })
    expect(validateBackup({ ...sample(), format: 2 })).toMatchObject({
      ok: false,
      error: expect.stringContaining('format 2'),
    })
    const bad = sample()
    ;(bad.tables.bodyWeights[0] as { weightKg: unknown }).weightKg = '80'
    expect(validateBackup(bad)).toEqual({
      ok: false,
      error: 'Row 1 of "bodyWeights" is damaged or incomplete.',
    })
    const dup = sample()
    dup.tables.templates.push({ ...dup.tables.templates[0]! })
    expect(validateBackup(dup)).toMatchObject({
      ok: false,
      error: '"templates" has duplicate ids.',
    })
  })

  it('keeps only the newest active workout', () => {
    const s = sample()
    s.tables.workouts.push(
      { ...s.tables.workouts[0]!, id: 'a1', status: 'active', startedAt: '2026-01-02T00:00:00Z' },
      { ...s.tables.workouts[0]!, id: 'a2', status: 'active', startedAt: '2026-01-03T00:00:00Z' },
    )
    const r = validateBackup(s)
    expect(
      r.ok && r.backup.tables.workouts.filter((w) => w.status === 'active').map((w) => w.id),
    ).toEqual(['a2'])
  })

  it('parses text and explains bad JSON', () => {
    expect(parseBackupText('{nope')).toMatchObject({
      ok: false,
      error: expect.stringContaining('JSON'),
    })
    expect(parseBackupText(JSON.stringify(sample())).ok).toBe(true)
  })
})

describe('backup reminder', () => {
  const now = new Date('2026-02-01T12:00:00Z')
  it('counts days since the last backup', () => {
    expect(daysSinceBackup(undefined, now)).toBeNull()
    expect(daysSinceBackup('2026-01-18T13:00:00Z', now)).toBe(13)
  })

  it('nudges after 14 days, or never backed up, once there are a few workouts', () => {
    expect(shouldNudgeBackup({ workouts: 2, now })).toBe(false)
    expect(shouldNudgeBackup({ workouts: 3, now })).toBe(true)
    expect(shouldNudgeBackup({ workouts: 9, lastBackupAt: '2026-01-25T00:00:00Z', now })).toBe(
      false,
    )
    expect(shouldNudgeBackup({ workouts: 9, lastBackupAt: '2026-01-10T00:00:00Z', now })).toBe(true)
    expect(shouldNudgeBackup({ workouts: 9, snoozedUntil: '2026-02-05T00:00:00Z', now })).toBe(
      false,
    )
  })
})
