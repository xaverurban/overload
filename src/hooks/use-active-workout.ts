import { useLiveQuery } from 'dexie-react-hooks'
import { getActiveWorkout } from '@/db/workouts'
import type { Workout } from '@/db/types'

/** The active workout, null if none, undefined while loading. */
export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => (await getActiveWorkout()) ?? null, [])
}
