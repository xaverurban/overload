import { Link, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { ChevronRight, History, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { buttonVariants } from '@/components/ui/button'
import { useSettings } from '@/app/providers/settings'
import { listWorkoutStats } from '@/db/history'
import { formatDurationShort } from '@/lib/dates'
import { formatVolume } from '@/lib/format'
import { groupByWeek } from '@/lib/history-groups'
import { Segmented } from '@/components/ui/segmented'
import { HistoryCalendar } from './history-calendar'

export default function HistoryPage() {
  const { unit, weekStartsOn } = useSettings()
  const stats = useLiveQuery(listWorkoutStats, [])
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list'

  return (
    <>
      <PageHeader title="History" />
      <div className="px-4">
        {stats && stats.length > 0 && (
          <Segmented<'list' | 'calendar'>
            aria-label="History view"
            size="sm"
            className="mb-4"
            value={view}
            onValueChange={(v) => setParams(v === 'calendar' ? { view: v } : {}, { replace: true })}
            options={[
              { value: 'list', label: 'List' },
              { value: 'calendar', label: 'Calendar' },
            ]}
          />
        )}
        {stats && stats.length > 0 && view === 'calendar' && <HistoryCalendar stats={stats} />}
        {stats && stats.length === 0 && (
          <EmptyState
            icon={History}
            title="No sessions yet"
            body="Every workout you finish lands here, newest first."
            action={
              <Link to="/train" className={buttonVariants()}>
                Start a workout
              </Link>
            }
          />
        )}
        {stats &&
          view === 'list' &&
          groupByWeek(stats, (s) => s.workout.startedAt, new Date(), weekStartsOn).map((g) => (
            <section key={g.key} className="mb-5" aria-label={g.label}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  {g.label}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {g.items.length} workout{g.items.length === 1 ? '' : 's'}
                </span>
              </div>
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {g.items.map((s) => (
                  <li key={s.workout.id}>
                    <Link
                      to={`/history/${s.workout.id}`}
                      className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{s.workout.name}</span>
                          {s.prs.length > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-gold/15 px-1.5 py-0.5 text-[11px] font-bold text-gold-ink">
                              <Trophy className="size-3" aria-hidden />
                              {s.prs.length}
                              <span className="sr-only"> personal records</span>
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {format(parseISO(s.workout.startedAt), 'EEE d MMM')} ·{' '}
                          {formatDurationShort(s.durationSec)} · {formatVolume(s.volume, unit)}
                        </div>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </>
  )
}
