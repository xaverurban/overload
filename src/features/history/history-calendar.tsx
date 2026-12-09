import { useState } from 'react'
import { Link } from 'react-router'
import { addMonths, format, isSameMonth, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, ChevronRight as Chevron } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/app/providers/settings'
import type { WorkoutStats } from '@/db/history'
import { monthGrid, weekdayInitials } from '@/lib/calendar'
import { formatDurationShort, localDateKey, parseLocalDate } from '@/lib/dates'
import { formatVolume } from '@/lib/format'
import { cn } from '@/lib/cn'

/** Month view of training days. Tap a day to see its workouts below the grid. */
export function HistoryCalendar({ stats }: { stats: WorkoutStats[] }) {
  const { weekStartsOn, unit } = useSettings()
  const today = localDateKey(new Date())
  const [month, setMonth] = useState(() => new Date())
  const [selected, setSelected] = useState(today)

  const byDay = new Map<string, WorkoutStats[]>()
  for (const s of stats) {
    const key = localDateKey(s.workout.startedAt)
    byDay.set(key, [...(byDay.get(key) ?? []), s])
  }
  const weeks = monthGrid(month, weekStartsOn)
  const inMonth = stats.filter((s) => isSameMonth(parseISO(s.workout.startedAt), month)).length
  const dayWorkouts = byDay.get(selected) ?? []
  const atCurrentMonth = isSameMonth(month, new Date())

  return (
    <div className="space-y-4">
      <section className="rounded-lg border bg-card p-3" aria-label="Training calendar">
        <div className="mb-2 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous month"
            onClick={() => setMonth((m) => addMonths(m, -1))}
          >
            <ChevronLeft />
          </Button>
          <div className="text-center">
            <h2 className="font-bold">{format(month, 'MMMM yyyy')}</h2>
            <p className="text-xs text-muted-foreground">
              {inMonth} workout{inMonth === 1 ? '' : 's'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next month"
            disabled={atCurrentMonth}
            onClick={() => setMonth((m) => addMonths(m, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <table className="w-full table-fixed text-center">
          <thead>
            <tr>
              {weekdayInitials(weekStartsOn).map((d, i) => (
                <th
                  key={i}
                  className="pb-1 text-xs font-semibold text-muted-foreground"
                  scope="col"
                >
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]!.date}>
                {week.map((d) => {
                  const count = byDay.get(d.date)?.length ?? 0
                  const isSel = d.date === selected
                  return (
                    <td key={d.date} className="p-0.5">
                      <button
                        type="button"
                        onClick={() => setSelected(d.date)}
                        aria-pressed={isSel}
                        aria-label={`${format(parseLocalDate(d.date), 'EEEE d MMMM')}${count ? `, ${count} workout${count === 1 ? '' : 's'}` : ''}`}
                        className={cn(
                          'mx-auto flex size-11 flex-col items-center justify-center rounded-full text-sm transition-colors',
                          !d.inMonth && 'text-muted-foreground',
                          d.date === today && 'font-extrabold',
                          isSel ? 'bg-foreground text-background' : 'hover:bg-muted',
                        )}
                      >
                        {d.day}
                        <span
                          className={cn(
                            'mt-0.5 h-1.5 w-1.5 rounded-full',
                            count ? (isSel ? 'bg-background' : 'bg-chart-1') : 'bg-transparent',
                          )}
                          aria-hidden
                        />
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-label={format(parseLocalDate(selected), 'EEEE d MMMM')}>
        <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
          {format(parseLocalDate(selected), 'EEEE d MMMM')}
        </h2>
        {dayWorkouts.length === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            Rest day.
          </p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {dayWorkouts.map((s) => (
              <li key={s.workout.id}>
                <Link
                  to={`/history/${s.workout.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.workout.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {format(parseISO(s.workout.startedAt), 'HH:mm')} ·{' '}
                      {formatDurationShort(s.durationSec)} · {formatVolume(s.volume, unit)}
                    </div>
                  </div>
                  <Chevron className="size-5 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
