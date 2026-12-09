import { addDays, endOfMonth, startOfMonth, startOfWeek } from 'date-fns'
import { localDateKey, type WeekStartsOn } from './dates'

export interface CalendarDay {
  date: string
  day: number
  inMonth: boolean
}

/** A month as whole weeks (5 or 6 rows), padded with days from the adjacent months. */
export function monthGrid(month: Date, weekStartsOn: WeekStartsOn): CalendarDay[][] {
  const first = startOfMonth(month)
  const last = endOfMonth(month)
  let d = startOfWeek(first, { weekStartsOn })
  const weeks: CalendarDay[][] = []
  while (d <= last || weeks.length === 0) {
    const week: CalendarDay[] = []
    for (let i = 0; i < 7; i++) {
      week.push({
        date: localDateKey(d),
        day: d.getDate(),
        inMonth: d.getMonth() === month.getMonth(),
      })
      d = addDays(d, 1)
    }
    weeks.push(week)
  }
  return weeks
}

/** Short weekday headers in display order, e.g. ['M','T','W','T','F','S','S']. */
export function weekdayInitials(weekStartsOn: WeekStartsOn): string[] {
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  return Array.from({ length: 7 }, (_, i) => names[(weekStartsOn + i) % 7]!)
}
