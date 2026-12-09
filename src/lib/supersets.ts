export interface SupersetItem {
  id: string
  order: number
  supersetId?: string
}

/** Exercises in the same superset as `id` (including it), in workout order. */
export function supersetGroup<T extends SupersetItem>(items: T[], id: string): T[] {
  const me = items.find((i) => i.id === id)
  if (!me?.supersetId) return me ? [me] : []
  return items.filter((i) => i.supersetId === me.supersetId).sort((a, b) => a.order - b.order)
}

/**
 * In a superset you rest after the last exercise of each round, not between exercises.
 * Returns true when ticking a set of `id` should start the rest timer.
 */
export function restsAfter<T extends SupersetItem>(items: T[], id: string): boolean {
  const group = supersetGroup(items, id)
  return group.length <= 1 || group.at(-1)!.id === id
}

/** The exercise to move to after ticking a set of `id` in a superset (null at the round's end). */
export function nextInSuperset<T extends SupersetItem>(items: T[], id: string): T | null {
  const group = supersetGroup(items, id)
  const i = group.findIndex((g) => g.id === id)
  return i >= 0 && i < group.length - 1 ? group[i + 1]! : null
}

/**
 * Position of each exercise within its superset, for drawing the connecting bar:
 * 'first' | 'middle' | 'last', or null when it isn't in a superset (or is alone in one).
 */
export function supersetPosition<T extends SupersetItem>(
  items: T[],
  id: string,
): 'first' | 'middle' | 'last' | null {
  const group = supersetGroup(items, id)
  if (group.length <= 1) return null
  const i = group.findIndex((g) => g.id === id)
  return i === 0 ? 'first' : i === group.length - 1 ? 'last' : 'middle'
}

/** Superset ids are short labels: A, B, C… assigned in workout order. */
export function supersetLabels<T extends SupersetItem>(items: T[]): Map<string, string> {
  const labels = new Map<string, string>()
  for (const i of [...items].sort((a, b) => a.order - b.order)) {
    if (!i.supersetId || labels.has(i.supersetId)) continue
    if (items.filter((x) => x.supersetId === i.supersetId).length < 2) continue
    labels.set(i.supersetId, String.fromCharCode(65 + labels.size))
  }
  return labels
}
