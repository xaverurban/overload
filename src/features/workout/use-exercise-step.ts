import { useLiveQuery } from 'dexie-react-hooks'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import type { Exercise } from '@/db/types'
import { exerciseStep } from '@/lib/units'

/** The weight step for an exercise, in the display unit (see `exerciseStep`). */
export function useExerciseStep(exercise: Exercise | undefined): number {
  const { unit, kgIncrement } = useSettings()
  const custom = useLiveQuery(
    async () => (exercise ? ((await db.exerciseNotes.get(exercise.id))?.weightStep ?? null) : null),
    [exercise?.id],
  )
  return exerciseStep(exercise?.equipment, kgIncrement, unit, custom ?? undefined)
}
