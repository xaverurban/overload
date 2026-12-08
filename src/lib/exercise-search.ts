import { muscleGroup } from './muscles'

interface Searchable {
  name: string
  primaryMuscle: string
  equipment: string
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, ' ')
}

/**
 * Every typed word must appear in the name, muscle, muscle group or equipment.
 * Name-prefix matches rank first, then alphabetical.
 */
export function searchExercises<T extends Searchable>(items: T[], query: string): T[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name))
  if (words.length === 0) return sorted
  const scored: { item: T; score: number }[] = []
  for (const item of sorted) {
    const name = norm(item.name)
    const hay = `${name} ${norm(item.primaryMuscle)} ${norm(muscleGroup(item.primaryMuscle) ?? '')} ${norm(item.equipment)}`
    if (!words.every((w) => hay.includes(w))) continue
    const score = name.startsWith(words[0]!) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2
    scored.push({ item, score })
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.item)
}
