/** "21:43" in the user's locale (24h or 12h as their phone prefers). */
export function formatClock(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
