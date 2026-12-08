export const AXIS_TICK = { fill: 'var(--color-muted-foreground)', fontSize: 11 }

/** Compact axis ticks: 750, 7.5K, 30K, 1.2M. */
export function compactTick(v: number): string {
  const a = Math.abs(v)
  const trim = (n: number) => String(Math.round(n * 10) / 10)
  if (a >= 1_000_000) return `${trim(v / 1_000_000)}M`
  if (a >= 1000) return `${trim(v / 1000)}K`
  return String(Math.round(v * 10) / 10)
}
