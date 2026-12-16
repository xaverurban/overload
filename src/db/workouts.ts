import { db, recordDeletions } from './db'
import type { SetType, Workout, WorkoutExercise, WorkoutSet } from './types'
import { newId, nowIso } from '@/lib/ids'
import { prefillFor, type SetValues } from '@/lib/sets'
import { recomputePRs } from './prs'
import { getActiveWorkout } from './active-workout'

const DEFAULT_SET_COUNT = 3

/** The carried-over values of a pre-fill, without its bookkeeping. */
function setValues(p: SetValues) {
  return {
    weightKg: p.weightKg,
    reps: p.reps,
    ...(p.durationSec != null ? { durationSec: p.durationSec } : {}),
    ...(p.distanceM != null ? { distanceM: p.distanceM } : {}),
  }
}
const hasValues = (p: SetValues) =>
  p.weightKg !== null || p.reps !== null || p.durationSec != null || p.distanceM != null

export { getActiveWorkout } from './active-workout'

export interface PreviousPerformance {
  workout: Workout
  workoutExercise: WorkoutExercise
  /** Completed sets, in order. */
  sets: WorkoutSet[]
}

/**
 * The last finished session that included this exercise (excluding `excludeWorkoutId`),
 * optionally only sessions that started before `beforeIso`.
 */
export async function previousPerformance(
  exerciseId: string,
  opts: { excludeWorkoutId?: string; beforeIso?: string } = {},
): Promise<PreviousPerformance | null> {
  const wes = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray()
  if (wes.length === 0) return null
  const workouts = await db.workouts.bulkGet([...new Set(wes.map((we) => we.workoutId))])
  const candidates = workouts
    .filter((w): w is Workout => !!w && w.status === 'done' && w.id !== opts.excludeWorkoutId)
    .filter((w) => !opts.beforeIso || w.startedAt < opts.beforeIso)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  for (const w of candidates) {
    const we = wes.filter((x) => x.workoutId === w.id).sort((a, b) => a.order - b.order)[0]
    if (!we) continue
    const sets = (await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')).filter(
      (s) => s.completed,
    )
    if (sets.length) return { workout: w, workoutExercise: we, sets }
  }
  return null
}

function buildSets(
  workoutExerciseId: string,
  previous: WorkoutSet[],
  workingCount: number,
): WorkoutSet[] {
  const now = nowIso()
  const warmups = previous.filter((s) => s.type === 'warmup')
  const types: SetType[] = [
    ...warmups.map(() => 'warmup' as const),
    ...Array<SetType>(workingCount).fill('working'),
  ]
  const out: WorkoutSet[] = []
  let warm = 0
  let work = 0
  for (const [order, type] of types.entries()) {
    const lane = type === 'warmup' ? warm++ : work++
    const p = prefillFor(type, lane, previous, out)
    out.push({
      id: newId(),
      workoutExerciseId,
      order,
      type,
      ...setValues(p),
      completed: false,
      prefilled: hasValues(p),
      createdAt: now,
      updatedAt: now,
    })
  }
  return out
}

async function createWorkoutExercise(
  workoutId: string,
  exerciseId: string,
  order: number,
  extra: {
    targetSets?: number
    repRangeMin?: number
    repRangeMax?: number
    restSec?: number
    supersetId?: string
  } = {},
): Promise<void> {
  const now = nowIso()
  const we: WorkoutExercise = {
    id: newId(),
    workoutId,
    exerciseId,
    order,
    notes: '',
    repRangeMin: extra.repRangeMin,
    repRangeMax: extra.repRangeMax,
    restSec: extra.restSec,
    ...(extra.supersetId ? { supersetId: extra.supersetId } : {}),
    createdAt: now,
    updatedAt: now,
  }
  const prev = await previousPerformance(exerciseId, { excludeWorkoutId: workoutId })
  const prevSets = prev?.sets ?? []
  const workingCount =
    extra.targetSets ?? (prevSets.filter((s) => s.type !== 'warmup').length || DEFAULT_SET_COUNT)
  await db.workoutExercises.add(we)
  await db.sets.bulkAdd(buildSets(we.id, prevSets, workingCount))
}

const WORKOUT_TABLES = [
  db.workouts,
  db.workoutExercises,
  db.sets,
  db.templates,
  db.exercises,
] as const

/**
 * Starts a workout (empty or from a template) with every exercise and its sets pre-filled
 * from last time. Only one workout can be active: if one is, its id is returned instead.
 */
export async function startWorkout(
  opts: { templateId?: string; name?: string } = {},
): Promise<string> {
  return db.transaction('rw', [...WORKOUT_TABLES], async () => {
    const active = await getActiveWorkout()
    if (active) return active.id
    const template = opts.templateId ? await db.templates.get(opts.templateId) : undefined
    const now = nowIso()
    const workout: Workout = {
      id: newId(),
      name: opts.name ?? template?.name ?? defaultWorkoutName(new Date()),
      templateId: template?.id,
      startedAt: now,
      notes: '',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    await db.workouts.add(workout)
    if (template) {
      const items = [...template.exercises].sort((a, b) => a.order - b.order)
      for (const [i, te] of items.entries()) {
        const exists = await db.exercises.get(te.exerciseId)
        if (!exists) continue
        await createWorkoutExercise(workout.id, te.exerciseId, i, te)
      }
    }
    return workout.id
  })
}

/**
 * Starts a new workout copying another one: same exercises, order, supersets, rep ranges and
 * rest, with every set pre-filled from that session's values (to beat or repeat). Like
 * startWorkout, returns the active workout's id instead if one is already running.
 */
export async function startFromWorkout(sourceId: string): Promise<string> {
  return db.transaction('rw', [...WORKOUT_TABLES], async () => {
    const active = await getActiveWorkout()
    if (active) return active.id
    const source = await db.workouts.get(sourceId)
    if (!source) throw new Error('Workout not found')
    const now = nowIso()
    const workout: Workout = {
      id: newId(),
      name: source.name,
      templateId: source.templateId,
      startedAt: now,
      notes: '',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    await db.workouts.add(workout)
    const wes = await db.workoutExercises.where('workoutId').equals(sourceId).sortBy('order')
    for (const [order, src] of wes.entries()) {
      if (!(await db.exercises.get(src.exerciseId))) continue
      const srcSets = (
        await db.sets.where('workoutExerciseId').equals(src.id).sortBy('order')
      ).filter((s) => s.completed)
      const we: WorkoutExercise = {
        id: newId(),
        workoutId: workout.id,
        exerciseId: src.exerciseId,
        order,
        notes: '',
        repRangeMin: src.repRangeMin,
        repRangeMax: src.repRangeMax,
        restSec: src.restSec,
        ...(src.supersetId ? { supersetId: src.supersetId } : {}),
        createdAt: now,
        updatedAt: now,
      }
      await db.workoutExercises.add(we)
      const sets: WorkoutSet[] = srcSets.length
        ? srcSets.map((x, i) => ({
            id: newId(),
            workoutExerciseId: we.id,
            order: i,
            type: x.type,
            weightKg: x.weightKg,
            reps: x.reps,
            ...(x.rir != null ? { rir: x.rir } : {}),
            completed: false,
            prefilled: true,
            createdAt: now,
            updatedAt: now,
          }))
        : buildSets(we.id, [], DEFAULT_SET_COUNT)
      await db.sets.bulkAdd(sets)
    }
    return workout.id
  })
}

export function defaultWorkoutName(d: Date): string {
  const h = d.getHours()
  const part =
    h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night'
  return `${part} workout`
}

async function touchWorkout(workoutId: string): Promise<void> {
  await db.workouts.update(workoutId, { updatedAt: nowIso() })
}

export async function renameWorkout(id: string, name: string): Promise<void> {
  await db.workouts.update(id, { name: name.trim() || 'Workout', updatedAt: nowIso() })
}

export async function updateWorkoutNotes(id: string, notes: string): Promise<void> {
  await db.workouts.update(id, { notes, updatedAt: nowIso() })
}

export async function addExercisesToWorkout(
  workoutId: string,
  exerciseIds: string[],
): Promise<void> {
  await db.transaction('rw', [...WORKOUT_TABLES], async () => {
    const count = await db.workoutExercises.where('workoutId').equals(workoutId).count()
    for (const [i, exerciseId] of exerciseIds.entries()) {
      await createWorkoutExercise(workoutId, exerciseId, count + i)
    }
    await touchWorkout(workoutId)
  })
}

/**
 * Swaps an exercise that has no ticked sets for another (the machine is taken): same place,
 * rep range, rest and superset; sets rebuilt from the new exercise's last session, keeping
 * today's working-set count. Returns false if a set was already ticked.
 */
export async function swapWorkoutExercise(
  workoutExerciseId: string,
  exerciseId: string,
): Promise<boolean> {
  return db.transaction('rw', [...WORKOUT_TABLES, db.deletions], async () => {
    const we = await db.workoutExercises.get(workoutExerciseId)
    if (!we) return false
    const sets = await db.sets.where('workoutExerciseId').equals(we.id).toArray()
    if (sets.some((s) => s.completed)) return false
    const workingCount = sets.filter((s) => s.type !== 'warmup').length || DEFAULT_SET_COUNT
    await db.sets.bulkDelete(sets.map((s) => s.id))
    await recordDeletions(
      'sets',
      sets.map((s) => s.id),
    )
    await db.workoutExercises.update(we.id, { exerciseId, updatedAt: nowIso() })
    const prev = await previousPerformance(exerciseId, { excludeWorkoutId: we.workoutId })
    await db.sets.bulkAdd(buildSets(we.id, prev?.sets ?? [], workingCount))
    await touchWorkout(we.workoutId)
    return true
  })
}

export async function removeWorkoutExercise(workoutExerciseId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.sets, db.deletions],
    async () => {
      const we = await db.workoutExercises.get(workoutExerciseId)
      if (!we) return
      const setIds = await db.sets.where('workoutExerciseId').equals(we.id).primaryKeys()
      await db.sets.bulkDelete(setIds)
      await db.workoutExercises.delete(we.id)
      await recordDeletions('sets', setIds)
      await recordDeletions('workoutExercises', [we.id])
      const rest = await db.workoutExercises.where('workoutId').equals(we.workoutId).sortBy('order')
      await Promise.all(rest.map((r, i) => db.workoutExercises.update(r.id, { order: i })))
      await touchWorkout(we.workoutId)
    },
  )
}

export async function reorderWorkoutExercises(
  workoutId: string,
  orderedIds: string[],
): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutExercises, async () => {
    const now = nowIso()
    await Promise.all(
      orderedIds.map((id, order) => db.workoutExercises.update(id, { order, updatedAt: now })),
    )
    await touchWorkout(workoutId)
  })
}

/**
 * Links an exercise with the one after it into a superset (joining an existing superset on
 * either side). Returns false if there is no next exercise.
 */
export async function supersetWithNext(workoutExerciseId: string): Promise<boolean> {
  return db.transaction('rw', db.workouts, db.workoutExercises, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId)
    if (!we) return false
    const all = await db.workoutExercises.where('workoutId').equals(we.workoutId).sortBy('order')
    const next = all[all.findIndex((x) => x.id === we.id) + 1]
    if (!next) return false
    const id = we.supersetId ?? next.supersetId ?? newId()
    const now = nowIso()
    // Everything already grouped with either exercise joins the same superset.
    const members = all.filter(
      (x) =>
        x.id === we.id ||
        x.id === next.id ||
        (we.supersetId && x.supersetId === we.supersetId) ||
        (next.supersetId && x.supersetId === next.supersetId),
    )
    await Promise.all(
      members.map((m) => db.workoutExercises.update(m.id, { supersetId: id, updatedAt: now })),
    )
    await touchWorkout(we.workoutId)
    return true
  })
}

/** Takes an exercise out of its superset; a superset left with one exercise is dissolved. */
export async function leaveSuperset(workoutExerciseId: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutExercises, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId)
    if (!we?.supersetId) return
    const now = nowIso()
    await db.workoutExercises.update(we.id, { supersetId: undefined, updatedAt: now })
    const rest = (
      await db.workoutExercises.where('workoutId').equals(we.workoutId).toArray()
    ).filter((x) => x.supersetId === we.supersetId && x.id !== we.id)
    if (rest.length === 1)
      await db.workoutExercises.update(rest[0]!.id, { supersetId: undefined, updatedAt: now })
    await touchWorkout(we.workoutId)
  })
}

export async function updateWorkoutExercise(
  id: string,
  patch: Partial<Pick<WorkoutExercise, 'notes' | 'restSec'>>,
): Promise<void> {
  await db.workoutExercises.update(id, { ...patch, updatedAt: nowIso() })
}

export async function addSet(workoutExerciseId: string, type: SetType = 'working'): Promise<void> {
  await db.transaction('rw', [...WORKOUT_TABLES], async () => {
    const we = await db.workoutExercises.get(workoutExerciseId)
    if (!we) return
    const sets = await db.sets.where('workoutExerciseId').equals(workoutExerciseId).sortBy('order')
    const workout = await db.workouts.get(we.workoutId)
    const prev = await previousPerformance(we.exerciseId, {
      excludeWorkoutId: we.workoutId,
      beforeIso: workout?.startedAt,
    })
    const lane = sets.filter((s) => (type === 'warmup') === (s.type === 'warmup')).length
    const p = prefillFor(type, lane, prev?.sets ?? [], sets)
    const now = nowIso()
    const newSet: WorkoutSet = {
      id: newId(),
      workoutExerciseId,
      order: sets.length,
      type,
      ...setValues(p),
      completed: false,
      prefilled: hasValues(p),
      createdAt: now,
      updatedAt: now,
    }
    // Warm-ups go before the first non-warm-up set.
    if (type === 'warmup') {
      const firstWork = sets.findIndex((s) => s.type !== 'warmup')
      if (firstWork !== -1) {
        newSet.order = firstWork
        await Promise.all(
          sets.slice(firstWork).map((s) => db.sets.update(s.id, { order: s.order + 1 })),
        )
      }
    }
    await db.sets.add(newSet)
    await touchWorkout(we.workoutId)
  })
}

/**
 * Replaces the exercise's unticked warm-up sets with `warmups` (generated from the first
 * working set), placed before the working sets. Ticked warm-ups are kept.
 */
export async function setWarmups(
  workoutExerciseId: string,
  warmups: { weightKg: number; reps: number }[],
): Promise<void> {
  await db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.sets, db.deletions],
    async () => {
      const we = await db.workoutExercises.get(workoutExerciseId)
      if (!we) return
      const sets = await db.sets
        .where('workoutExerciseId')
        .equals(workoutExerciseId)
        .sortBy('order')
      const stale = sets.filter((s) => s.type === 'warmup' && !s.completed)
      await db.sets.bulkDelete(stale.map((s) => s.id))
      await recordDeletions(
        'sets',
        stale.map((s) => s.id),
      )
      const kept = sets.filter((s) => !stale.includes(s))
      const doneWarm = kept.filter((s) => s.type === 'warmup')
      const rest = kept.filter((s) => s.type !== 'warmup')
      const now = nowIso()
      const fresh: WorkoutSet[] = warmups.map((w) => ({
        id: newId(),
        workoutExerciseId,
        order: 0,
        type: 'warmup',
        weightKg: w.weightKg,
        reps: w.reps,
        completed: false,
        prefilled: true,
        createdAt: now,
        updatedAt: now,
      }))
      const ordered = [...doneWarm, ...fresh, ...rest]
      await db.sets.bulkPut(ordered.map((s, order) => ({ ...s, order })))
      await touchWorkout(we.workoutId)
    },
  )
}

export type SetPatch = Partial<
  Pick<WorkoutSet, 'weightKg' | 'reps' | 'rir' | 'type' | 'durationSec' | 'distanceM'>
>

/** Editing a value marks the set as the user's own (no longer a muted pre-fill). */
export async function updateSet(setId: string, patch: SetPatch): Promise<void> {
  const touchesValues = (['weightKg', 'reps', 'rir', 'durationSec', 'distanceM'] as const).some(
    (k) => k in patch,
  )
  await db.sets.update(setId, {
    ...patch,
    ...(touchesValues ? { prefilled: false } : {}),
    updatedAt: nowIso(),
  })
}

export async function removeSet(setId: string): Promise<void> {
  await db.transaction('rw', db.sets, db.deletions, async () => {
    const s = await db.sets.get(setId)
    if (!s) return
    await db.sets.delete(setId)
    await recordDeletions('sets', [setId])
    const rest = await db.sets
      .where('workoutExerciseId')
      .equals(s.workoutExerciseId)
      .sortBy('order')
    await Promise.all(rest.map((r, i) => db.sets.update(r.id, { order: i })))
  })
}

/** Ticks or unticks a set. Returns the new completed state. */
/** One set as saved (used to check values typed a moment ago). */
export function getSet(setId: string): Promise<WorkoutSet | undefined> {
  return db.sets.get(setId)
}

export async function toggleSetComplete(setId: string): Promise<boolean> {
  return db.transaction('rw', db.sets, async () => {
    const s = await db.sets.get(setId)
    if (!s) return false
    const completed = !s.completed
    const now = nowIso()
    await db.sets.update(setId, {
      completed,
      completedAt: completed ? now : undefined,
      prefilled: false,
      weightKg: completed && s.weightKg === null ? 0 : s.weightKg,
      updatedAt: now,
    })
    return completed
  })
}

export interface FinishResult {
  ok: boolean
  /** Unticked sets that were dropped. */
  droppedSets: number
}

/**
 * Finishes the workout: unticked sets are dropped, exercises left with no sets are removed,
 * and the template's lastUsedAt is updated. Refuses (ok: false) if nothing was completed.
 */
export async function finishWorkout(workoutId: string): Promise<FinishResult> {
  const res = await db.transaction('rw', [...WORKOUT_TABLES, db.deletions], async () => {
    const workout = await db.workouts.get(workoutId)
    if (!workout || workout.status !== 'active') return { ok: false, droppedSets: 0 }
    const wes = await db.workoutExercises.where('workoutId').equals(workoutId).sortBy('order')
    const sets = await db.sets
      .where('workoutExerciseId')
      .anyOf(wes.map((w) => w.id))
      .toArray()
    if (!sets.some((s) => s.completed)) return { ok: false, droppedSets: 0 }

    const dropped = sets.filter((s) => !s.completed).map((s) => s.id)
    await db.sets.bulkDelete(dropped)
    await recordDeletions('sets', dropped)

    const keptWes: WorkoutExercise[] = []
    for (const we of wes) {
      const left = sets
        .filter((s) => s.workoutExerciseId === we.id && s.completed)
        .sort((a, b) => a.order - b.order)
      if (left.length === 0) {
        await db.workoutExercises.delete(we.id)
        await recordDeletions('workoutExercises', [we.id])
      } else {
        keptWes.push(we)
        await Promise.all(left.map((s, i) => db.sets.update(s.id, { order: i, prefilled: false })))
      }
    }
    await Promise.all(keptWes.map((we, i) => db.workoutExercises.update(we.id, { order: i })))

    const now = nowIso()
    await db.workouts.update(workoutId, { status: 'done', finishedAt: now, updatedAt: now })
    if (workout.templateId) {
      await db.templates.update(workout.templateId, { lastUsedAt: workout.startedAt })
    }
    return { ok: true, droppedSets: dropped.length }
  })
  if (res.ok) await recomputePRs(await workoutExerciseIds(workoutId))
  return res
}

async function workoutExerciseIds(workoutId: string): Promise<string[]> {
  const wes = await db.workoutExercises.where('workoutId').equals(workoutId).toArray()
  return wes.map((we) => we.exerciseId)
}

/** Deletes a workout and everything in it, then repairs the PR history it was part of. */
export async function deleteWorkout(workoutId: string): Promise<void> {
  const wasDone = (await db.workouts.get(workoutId))?.status === 'done'
  const exerciseIds = await workoutExerciseIds(workoutId)
  await db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.sets, db.personalRecords, db.deletions],
    async () => {
      const weIds = await db.workoutExercises.where('workoutId').equals(workoutId).primaryKeys()
      const setIds = await db.sets.where('workoutExerciseId').anyOf(weIds).primaryKeys()
      await db.sets.bulkDelete(setIds)
      await db.workoutExercises.bulkDelete(weIds)
      await db.workouts.delete(workoutId)
      await db.personalRecords.where('workoutId').equals(workoutId).delete()
      await recordDeletions('sets', setIds)
      await recordDeletions('workoutExercises', weIds)
      await recordDeletions('workouts', [workoutId])
    },
  )
  if (wasDone) await recomputePRs(exerciseIds)
}

export const discardWorkout = deleteWorkout
