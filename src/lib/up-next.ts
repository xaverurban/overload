export interface RotationTemplate {
  id: string
  createdAt: string
  lastUsedAt?: string
}

const WINDOW_DAYS = 21

/**
 * The template to suggest next: of the templates in use (done, or created, within the last
 * three weeks) the one done longest ago, never-done ones first in the order they were made.
 * So a rotation like Push → Pull → Legs comes round in order, and templates left unused for
 * weeks don't keep popping up. Null when there are no templates.
 */
export function upNextTemplate<T extends RotationTemplate>(templates: T[], now: Date): T | null {
  if (templates.length === 0) return null
  const cutoff = new Date(now.getTime() - WINDOW_DAYS * 86_400_000).toISOString()
  const recent = templates.filter((t) => (t.lastUsedAt ?? t.createdAt) >= cutoff)
  const pool = recent.length > 0 ? recent : templates
  return (
    [...pool].sort((a, b) => {
      if (!a.lastUsedAt !== !b.lastUsedAt) return a.lastUsedAt ? 1 : -1
      if (!a.lastUsedAt) return a.createdAt.localeCompare(b.createdAt)
      return a.lastUsedAt.localeCompare(b.lastUsedAt!)
    })[0] ?? null
  )
}
