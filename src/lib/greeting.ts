export function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'Late session'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}
