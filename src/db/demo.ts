import { addMinutes } from 'date-fns'
import { db } from './db'
import { markMilestonesSeen } from './milestones'
import { recomputeAllPRs } from './prs'
import { updateSettings } from './settings'
import type { Template, Workout, WorkoutExercise, WorkoutSet } from './types'
import { DEMO_TEMPLATES, generateDemo } from '@/lib/demo'
import { newId, nowIso } from '@/lib/ids'
import { localDateKey } from '@/lib/dates'

/** Training + body tables that demo data replaces. Settings and exercises are kept. */
export const USER_DATA_TABLES = [
  'templates',
  'workouts',
  'workoutExercises',
  'sets',
  'bodyWeights',
  'measurements',
  'exerciseNotes',
  'personalRecords',
] as const

/** Replaces all workouts, templates and weigh-ins with a realistic 16-week history. */
export async function loadDemoData(now = new Date()): Promise<void> {
  const demo = generateDemo(now)
  const ts = nowIso()
  const templateIds = new Map<string, string>()
  const templates: Template[] = DEMO_TEMPLATES.map((t) => {
    const id = newId()
    templateIds.set(t.key, id)
    return {
      id,
      name: t.name,
      emoji: t.emoji,
      colour: t.colour,
      exercises: t.exercises.map((e, order) => ({
        exerciseId: e.exerciseId,
        order,
        targetSets: e.sets,
        repRangeMin: e.min,
        repRangeMax: e.max,
      })),
      createdAt: ts,
      updatedAt: ts,
    }
  })
  const workouts: Workout[] = []
  const wes: WorkoutExercise[] = []
  const sets: WorkoutSet[] = []
  for (const w of demo.workouts) {
    const id = newId()
    const finished = addMinutes(w.startedAt, w.durationMin)
    workouts.push({
      id,
      name: w.name,
      templateId: templateIds.get(w.templateKey),
      startedAt: w.startedAt.toISOString(),
      finishedAt: finished.toISOString(),
      notes: '',
      status: 'done',
      createdAt: ts,
      updatedAt: ts,
    })
    const tpl = DEMO_TEMPLATES.find((t) => t.key === w.templateKey)!
    w.exercises.forEach((e, order) => {
      const te = tpl.exercises.find((x) => x.exerciseId === e.exerciseId)
      const weId = newId()
      wes.push({
        id: weId,
        workoutId: id,
        exerciseId: e.exerciseId,
        order,
        notes: '',
        repRangeMin: te?.min,
        repRangeMax: te?.max,
        createdAt: ts,
        updatedAt: ts,
      })
      e.sets.forEach((s, i) =>
        sets.push({
          id: newId(),
          workoutExerciseId: weId,
          order: i,
          type: s.type,
          weightKg: s.weightKg,
          reps: s.reps,
          completed: true,
          completedAt: addMinutes(w.startedAt, 3 + order * 10 + i * 3).toISOString(),
          createdAt: ts,
          updatedAt: ts,
        }),
      )
    })
  }
  for (const t of templates) {
    const last = workouts.filter((w) => w.templateId === t.id).at(-1)
    if (last) t.lastUsedAt = last.startedAt
  }

  await db.transaction('rw', [...USER_DATA_TABLES, 'meta'], async () => {
    for (const t of USER_DATA_TABLES) await db.table(t).clear()
    await db.meta.delete('restTimer')
    await db.templates.bulkAdd(templates)
    await db.workouts.bulkAdd(workouts)
    await db.workoutExercises.bulkAdd(wes)
    await db.sets.bulkAdd(sets)
    await db.bodyWeights.bulkAdd(
      demo.bodyWeights.map((b) => ({
        id: newId(),
        date: b.date,
        weightKg: b.weightKg,
        note: '',
        createdAt: ts,
        updatedAt: ts,
      })),
    )
    // Weekly waist readings that follow the weight trend (about 1 cm per kg).
    await db.measurements.bulkAdd(
      demo.bodyWeights
        .filter((_, i) => i % 7 === 0)
        .map((b) => ({
          id: newId(),
          type: 'waist' as const,
          date: b.date,
          valueCm: Math.round((88 + (b.weightKg - 84)) * 10) / 10,
          createdAt: ts,
          updatedAt: ts,
        })),
    )
  })
  await updateSettings({
    heightCm: 180,
    goalStartDate: localDateKey(demo.start),
    goalStartWeightKg: 84,
    goalWeightKg: 78,
    targetRateKgPerWeek: 0.25,
  })
  await recomputeAllPRs()
  await markMilestonesSeen()
}
