import { db } from './db'
import type { Workout } from './types'

/** The workout in progress, if any. Its own module so the first screen needn't load workouts.ts. */
export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first()
}
