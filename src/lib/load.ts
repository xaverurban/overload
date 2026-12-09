/**
 * How the weight field is read for an exercise:
 * - weighted: the weight lifted (barbells, dumbbells, machines…)
 * - bodyweight: weight added to your body (dip belt, vest); 0 or empty = bodyweight only
 * - assisted: assistance that takes weight off (band, machine counterweight)
 */
export type LoadType = 'weighted' | 'bodyweight' | 'assisted'

/** Weight actually moved in a set, using bodyweight where it applies. */
export function effectiveLoadKg(
  weightKg: number | null,
  loadType: LoadType | undefined,
  bodyweightKg: number | null,
): number {
  const w = weightKg ?? 0
  if (!loadType || loadType === 'weighted' || !bodyweightKg) return w
  return loadType === 'bodyweight' ? bodyweightKg + w : Math.max(0, bodyweightKg - w)
}

/** The weigh-in to use for a date: the latest on or before it, else the earliest after it. */
export function bodyweightOn(
  weighIns: { date: string; weightKg: number }[],
  dateKey: string,
): number | null {
  let before: { date: string; weightKg: number } | null = null
  let after: { date: string; weightKg: number } | null = null
  for (const w of weighIns) {
    if (w.date <= dateKey) {
      if (!before || w.date > before.date) before = w
    } else if (!after || w.date < after.date) after = w
  }
  return (before ?? after)?.weightKg ?? null
}

/** Short label for the weight column header. */
export function loadColumnLabel(loadType: LoadType | undefined, unit: string): string {
  if (loadType === 'bodyweight') return `+${unit}`
  if (loadType === 'assisted') return `−${unit}`
  return unit
}
