import { muscleGroup } from './muscles'

interface Searchable {
  id?: string
  name: string
  primaryMuscle: string
  equipment: string
}

/** Alternative names per exercise id (e.g. "RDL", "OHP", "skull crusher"). */
export type AliasMap = Readonly<Record<string, readonly string[]>>

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, ' ')
}

/** Gym shorthand typed as its own word, expanded before matching. */
const SHORTHAND: Record<string, string> = {
  db: 'dumbbell',
  dbs: 'dumbbell',
  bb: 'barbell',
  kb: 'kettlebell',
  bw: 'bodyweight',
}

/**
 * Every typed word must appear in the name, an alias, the muscle, muscle group or equipment.
 * Name or alias prefix matches rank first, then whole-name matches, then the rest; ties are
 * alphabetical.
 */
export function searchExercises<T extends Searchable>(
  items: T[],
  query: string,
  aliases: AliasMap = {},
): T[] {
  const typed = norm(query).split(/\s+/).filter(Boolean)
  const words = typed.map((w) => SHORTHAND[w] ?? w)
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name))
  if (words.length === 0) return sorted
  const phrase = typed.join(' ')
  const scored: { item: T; score: number }[] = []
  for (const item of sorted) {
    const name = norm(item.name)
    const alts = ((item.id && aliases[item.id]) || []).map(norm)
    const hay = `${name} ${alts.join(' ')} ${norm(item.primaryMuscle)} ${norm(muscleGroup(item.primaryMuscle) ?? '')} ${norm(item.equipment)}`
    // Shorthand can also be an alias itself ("DB row"), so accept either form of each word.
    if (!words.every((w, i) => hay.includes(w) || hay.includes(typed[i]!))) continue
    const prefix =
      name.startsWith(words[0]!) || alts.some((a) => a === phrase || a.startsWith(phrase))
    const score = prefix ? 0 : words.every((w) => name.includes(w)) ? 1 : 2
    scored.push({ item, score })
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.item)
}
