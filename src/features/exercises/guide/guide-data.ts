import type { ShoulderFocus } from '@/lib/muscle-map'

export interface ExerciseGuide {
  level: string
  mechanic: string | null
  force: string | null
  category: string
  shoulderFocus?: ShoulderFocus
  /** File names in public/exercises/ (start and end position). */
  images: string[]
  steps: string[]
  cues?: string[]
  mistakes?: string[]
  /** The original free-exercise-db text, kept for reference; not shown in the app. */
  sourceInstructions: string[]
}

let cache: Promise<Record<string, ExerciseGuide>> | null = null

/** Loads all built-in guides once (a separate chunk, fetched the first time a guide opens). */
export function loadGuides(): Promise<Record<string, ExerciseGuide>> {
  cache ??= import('@/data/exercise-guides.json').then(
    (m) => m.default as unknown as Record<string, ExerciseGuide>,
  )
  return cache
}

export function exerciseImageUrl(file: string): string {
  return `${import.meta.env.BASE_URL}exercises/${file}`
}

/** Every built-in guide image, for "download guides for offline use". */
export async function allGuideImageUrls(): Promise<string[]> {
  const guides = await loadGuides()
  return Object.values(guides).flatMap((g) => g.images.map(exerciseImageUrl))
}
