import { addWeeks, format, parseISO, startOfWeek } from 'date-fns'
import { localDateKey, weekKey, type WeekStartsOn } from './dates'

export interface WeekGroup<T> {
  key: string
  label: string
  items: T[]
}

/** Groups items (newest first) by week, labelled "This week", "Last week" or a date range. */
export function groupByWeek<T>(
  items: T[],
  startedAt: (t: T) => string,
  now: Date,
  weekStartsOn: WeekStartsOn,
): WeekGroup<T>[] {
  const thisWeek = localDateKey(startOfWeek(now, { weekStartsOn }))
  const lastWeek = localDateKey(addWeeks(startOfWeek(now, { weekStartsOn }), -1))
  const groups: WeekGroup<T>[] = []
  for (const item of items) {
    const key = weekKey(startedAt(item), weekStartsOn)
    let g = groups.at(-1)
    if (!g || g.key !== key) {
      const start = parseISO(key)
      const end = addWeeks(start, 1)
      end.setDate(end.getDate() - 1)
      const label =
        key === thisWeek
          ? 'This week'
          : key === lastWeek
            ? 'Last week'
            : start.getMonth() === end.getMonth()
              ? `${format(start, 'MMM d')} – ${format(end, 'd')}`
              : `${format(start, 'MMM d')} – ${format(end, 'MMM d')}`
      g = { key, label, items: [] }
      groups.push(g)
    }
    g.items.push(item)
  }
  return groups
}
