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

/** Edit distance (insert, delete, substitute, swap neighbours), stopping early past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1)
      d[i]![j] = v
      rowMin = Math.min(rowMin, v)
    }
    if (rowMin > max) return max + 1
  }
  return d[a.length]![b.length]!
}

/** A typo-tolerant word match: 1 mistake allowed from 4 letters, 2 from 8. */
function fuzzyHas(tokens: string[], w: string): boolean {
  if (w.length < 4) return false
  const max = w.length >= 8 ? 2 : 1
  return tokens.some(
    (t) => editDistance(t, w, max) <= max || editDistance(t.slice(0, w.length), w, max) <= max,
  )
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
 * Every typed word must appear in the name, an alias, the muscle, muscle group or equipment,
 * allowing a small typo in longer words. Name or alias prefix matches rank first, then
 * whole-name matches, then other exact matches, then typo matches; ties are alphabetical.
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
    const exact = words.every((w, i) => hay.includes(w) || hay.includes(typed[i]!))
    if (!exact) {
      const tokens = hay.split(/\s+/).filter(Boolean)
      if (!words.every((w) => hay.includes(w) || fuzzyHas(tokens, w))) continue
      scored.push({ item, score: 3 })
      continue
    }
    const prefix =
      name.startsWith(words[0]!) || alts.some((a) => a === phrase || a.startsWith(phrase))
    const score = prefix ? 0 : words.every((w) => name.includes(w)) ? 1 : 2
    scored.push({ item, score })
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.item)
}
