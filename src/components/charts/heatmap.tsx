import { format } from 'date-fns'
import type { HeatDay } from '@/lib/progress'
import { parseLocalDate, type WeekStartsOn } from '@/lib/dates'
import { cn } from '@/lib/cn'

const LEVEL = [
  'bg-muted',
  'bg-[color-mix(in_oklab,var(--color-chart-1)_45%,var(--color-muted))]',
  'bg-chart-1',
]

/** GitHub-style consistency calendar. Sequential single hue: more sessions = stronger. */
export function Heatmap({ days, weekStartsOn }: { days: HeatDay[]; weekStartsOn: WeekStartsOn }) {
  const cols = Math.max(...days.map((d) => d.col)) + 1
  const total = days.reduce((s, d) => s + d.count, 0)
  const activeDays = days.filter((d) => d.count > 0).length
  // Month label above the first column whose first day is in a new month.
  const monthLabels = new Map<number, string>()
  let lastMonth = -1
  for (const d of days.filter((x) => x.row === 0)) {
    const m = parseLocalDate(d.date).getMonth()
    if (m !== lastMonth) {
      monthLabels.set(d.col, format(parseLocalDate(d.date), 'MMM'))
      lastMonth = m
    }
  }
  const dayNames =
    weekStartsOn === 1 ? ['M', '', 'W', '', 'F', '', ''] : ['', 'M', '', 'W', '', 'F', '']
  return (
    <div>
      <div
        role="img"
        aria-label={`${total} workouts on ${activeDays} days over the last ${cols} weeks`}
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `0.875rem repeat(${cols}, minmax(0, 1fr))` }}
      >
        <span />
        {Array.from({ length: cols }, (_, c) => (
          <span
            key={`m${c}`}
            className="h-4 overflow-visible text-[10px] whitespace-nowrap text-muted-foreground"
          >
            {monthLabels.get(c) ?? ''}
          </span>
        ))}
        {Array.from({ length: 7 }, (_, row) => (
          <Row
            key={row}
            row={row}
            label={dayNames[row]!}
            days={days.filter((d) => d.row === row)}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        Less
        {LEVEL.map((c) => (
          <span key={c} className={cn('size-2.5 rounded-[3px]', c)} aria-hidden />
        ))}
        More
      </div>
    </div>
  )
}

function Row({ row, label, days }: { row: number; label: string; days: HeatDay[] }) {
  return (
    <>
      <span className="text-[10px] leading-none text-muted-foreground" aria-hidden>
        {label}
      </span>
      {days
        .sort((a, b) => a.col - b.col)
        .map((d) => (
          <span
            key={d.date}
            data-row={row}
            title={
              d.future
                ? undefined
                : `${format(parseLocalDate(d.date), 'EEE d MMM')}: ${d.count === 0 ? 'rest' : `${d.count} workout${d.count === 1 ? '' : 's'}`}`
            }
            className={cn(
              'aspect-square rounded-[3px]',
              d.future ? 'bg-transparent' : LEVEL[Math.min(2, d.count)],
            )}
          />
        ))}
    </>
  )
}
