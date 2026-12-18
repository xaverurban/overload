import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { format, parseISO } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, LineChart, Sparkles, Star, Trophy } from 'lucide-react'
import { reviewYears } from '@/lib/year-review'
import { db } from '@/db/db'
import { cn } from '@/lib/cn'
import type { ExerciseTrend } from '@/lib/progress'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { buttonVariants } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { ChartCard } from '@/components/charts/chart-card'
import { ColumnChart } from '@/components/charts/column-chart'
import { HBarList } from '@/components/charts/hbar-list'
import { Heatmap } from '@/components/charts/heatmap'
import { useSettings } from '@/app/providers/settings'
import { exerciseName } from '@/db/exercises'
import { formatPRValue, signedPct } from '@/lib/format'
import { MAJOR_PR_TYPES, prLabel } from '@/lib/prs'
import {
  consistencyCalendar,
  inRange,
  pctChange,
  rangeStart,
  RANGES,
  exerciseTrends,
  setsPerMuscleGroup,
  weeklyBuckets,
  weekToDateVolume,
  type Range,
} from '@/lib/progress'
import { weeklyStreak, workoutsThisWeek } from '@/lib/streaks'
import { kgToUnit } from '@/lib/units'
import { StatCard } from './stat-card'
import { Art3D } from '@/components/shared/art-3d'
import { StrengthLevelsCard } from './strength-levels-card'
import { useProgressData } from './use-progress-data'

export default function ProgressPage() {
  const settings = useSettings()
  const { unit, weekStartsOn, weeklyWorkoutGoal: goal } = settings
  const data = useProgressData()
  const favourites = useLiveQuery(
    async () =>
      new Set((await db.exerciseNotes.toArray()).filter((n) => n.favourite).map((n) => n.id)),
    [],
  )
  const [params, setParams] = useSearchParams()
  const range = (RANGES as readonly string[]).includes(params.get('range') ?? '')
    ? (params.get('range') as Range)
    : '3M'

  const view = useMemo(() => {
    if (!data || data.workouts.length === 0) return null
    const now = new Date()
    const starts = data.workouts.map((w) => w.startedAt)
    const wtd = weekToDateVolume(data.workouts, now, weekStartsOn)
    const start = rangeStart(range, now)
    const scoped = inRange(data.workouts, start)
    const weeks = weeklyBuckets(scoped, start, now, weekStartsOn)
    const muscles = setsPerMuscleGroup(
      scoped,
      (id) => data.exercises.get(id)?.primaryMuscle,
      weeks.length,
    )
    const startIso = start?.toISOString() ?? ''
    const prs = data.prs.filter((p) => p.achievedAt >= startIso).slice(0, 12)
    // Exercises by number of sessions (all time), for the drill-down list.
    const counts = new Map<string, number>()
    for (const w of data.workouts)
      for (const e of new Set(w.exercises.map((x) => x.exerciseId)))
        counts.set(e, (counts.get(e) ?? 0) + 1)
    const topExercises = [...counts.entries()].sort((a, b) => b[1] - a[1])
    const trends = exerciseTrends(scoped)
    return {
      thisWeek: workoutsThisWeek(starts, now, weekStartsOn),
      streak: weeklyStreak(starts, goal, now, weekStartsOn),
      thisWeekVol: wtd.current,
      volPct: pctChange(wtd.current, wtd.previous),
      calendar: consistencyCalendar(starts, now, weekStartsOn, 26),
      weeks: weeks.map((w) => ({ ...w, volume: Math.round(kgToUnit(w.volume, unit)) })),
      muscles,
      prs,
      topExercises,
      trends,
    }
  }, [data, range, unit, weekStartsOn, goal])

  if (!data) return null
  if (!view)
    return (
      <>
        <PageHeader title="Progress" />
        <div className="px-4">
          <EmptyState
            icon={LineChart}
            title="Your trends start here"
            body="Log a couple of workouts and your volume, PRs and consistency show up here."
            action={
              <Link to="/train" className={buttonVariants()}>
                Start a workout
              </Link>
            }
          />
        </div>
      </>
    )

  const vol = (v: number) => `${Math.round(v).toLocaleString('en-US')} ${unit}`
  // Favourites first (starred in the guide), then by sessions.
  const listed = [...view.topExercises].sort(
    (a, b) => Number(favourites?.has(b[0]) ?? 0) - Number(favourites?.has(a[0]) ?? 0),
  )
  const years = reviewYears(data.workouts.map((w) => w.startedAt))
  const untrained = view.muscles.filter((m) => m.totalSets === 0).map((m) => m.group)

  return (
    <>
      <PageHeader title="Progress" />
      <div className="space-y-3 px-4">
        <div className="grid grid-cols-3 gap-2">
          <StatCard label="This week" value={`${view.thisWeek}/${goal}`} />
          <StatCard
            label="Week streak"
            value={view.streak}
            delta={
              view.streak > 0 ? (
                <span className="flex items-center gap-1">
                  <Art3D name="fire" className="size-4" /> weeks on goal
                </span>
              ) : undefined
            }
          />
          <StatCard
            label={`Volume (${unit})`}
            value={compact(kgToUnit(view.thisWeekVol, unit))}
            delta={view.volPct === null ? 'vs last wk —' : `${signedPct(view.volPct)} vs last wk`}
            deltaTrend={Math.sign(view.volPct ?? 0)}
          />
        </div>

        <ChartCard
          title="Consistency"
          subtitle="Last 6 months"
          table={{
            columns: ['Week of', 'Workouts'],
            rows: chunkWeeks(view.calendar).map((w) => [w.label, w.count]),
          }}
        >
          <Heatmap days={view.calendar} weekStartsOn={weekStartsOn} />
        </ChartCard>

        <div className="sticky top-0 z-20 -mx-4 bg-background/90 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 backdrop-blur-xl">
          <Segmented<Range>
            aria-label="Time range"
            value={range}
            onValueChange={(r) => setParams({ range: r }, { replace: true })}
            options={RANGES.map((r) => ({ value: r, label: r }))}
          />
        </div>

        <ChartCard
          title="Exercises"
          subtitle={`Trend over ${range === 'All' ? 'all time' : `the last ${range}`}. Tap one for its history.`}
        >
          <ul className="-mx-2">
            {listed.slice(0, 8).map(([id, n]) => (
              <ExerciseRow
                key={id}
                id={id}
                name={exerciseName(data.exercises.get(id))}
                sessions={n}
                pinned={favourites?.has(id) ?? false}
                trend={view.trends.get(id)}
              />
            ))}
          </ul>
          {listed.length > 8 && (
            <details className="-mx-2">
              <summary className="cursor-pointer px-2 py-2 text-sm font-semibold text-accent-ink">
                All {listed.length} exercises
              </summary>
              <ul>
                {listed.slice(8).map(([id, n]) => (
                  <ExerciseRow
                    key={id}
                    id={id}
                    name={exerciseName(data.exercises.get(id))}
                    sessions={n}
                    pinned={false}
                    trend={view.trends.get(id)}
                  />
                ))}
              </ul>
            </details>
          )}
          <p className="mt-2 px-0.5 text-xs text-muted-foreground">
            Star an exercise in its guide to pin it here.
          </p>
        </ChartCard>

        <StrengthLevelsCard workouts={data.workouts} />

        <ChartCard
          title="Weekly volume"
          subtitle={`Working sets, ${unit} × reps`}
          table={{
            columns: ['Week of', `Volume (${unit})`],
            rows: view.weeks.map((w) => [w.label, w.volume.toLocaleString('en-US')]),
          }}
        >
          <ColumnChart
            data={view.weeks}
            xKey="label"
            yKey="volume"
            seriesName="volume"
            format={vol}
          />
        </ChartCard>

        <ChartCard
          title="Workouts per week"
          subtitle={`Dashed line: goal of ${goal} a week`}
          table={{
            columns: ['Week of', 'Workouts'],
            rows: view.weeks.map((w) => [w.label, w.workouts]),
          }}
        >
          <ColumnChart
            data={view.weeks}
            xKey="label"
            yKey="workouts"
            seriesName="workouts"
            format={(v) => `${v} workout${v === 1 ? '' : 's'}`}
            goal={goal}
            allowDecimals={false}
          />
        </ChartCard>

        <ChartCard
          title="Sets per muscle group"
          subtitle="Average working sets per week, by primary muscle"
          table={{
            columns: ['Muscle group', 'Sets / week', 'Total sets'],
            rows: view.muscles.map((m) => [m.group, m.setsPerWeek, m.totalSets]),
          }}
        >
          <HBarList
            rows={view.muscles.map((m) => ({ label: m.group, value: m.setsPerWeek }))}
            format={(v) => String(v)}
          />
          {untrained.length > 0 && untrained.length < view.muscles.length && (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm">
              Not trained {range === 'All' ? 'yet' : `in the last ${range}`}:{' '}
              <strong>{untrained.join(', ')}</strong>
            </p>
          )}
        </ChartCard>

        {years.length > 0 && (
          <ChartCard title="Year in review" subtitle="Your training year as a story you can share">
            <div className="flex flex-wrap gap-2">
              {years.map((y) => (
                <Link
                  key={y}
                  to={`/review/${y}`}
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  <Sparkles /> {y}
                </Link>
              ))}
            </div>
          </ChartCard>
        )}

        <ChartCard title="Recent PRs" subtitle={range === 'All' ? 'All time' : `Last ${range}`}>
          {view.prs.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              No PRs in this range yet. Add a rep or a plate next session.
            </p>
          ) : (
            <ul className="divide-y">
              {view.prs.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span
                    className={
                      MAJOR_PR_TYPES.includes(p.type)
                        ? 'grid size-8 shrink-0 place-items-center rounded-full bg-gold text-black'
                        : 'grid size-8 shrink-0 place-items-center rounded-full bg-gold/15 text-gold-ink'
                    }
                    aria-hidden
                  >
                    <Trophy className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/progress/exercise/${p.exerciseId}`}
                      className="block truncate text-sm font-semibold hover:underline"
                    >
                      {exerciseName(data.exercises.get(p.exerciseId))}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {prLabel(p.type)} · {format(parseISO(p.achievedAt), 'd MMM')}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold">{formatPRValue(p, unit)}</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>
    </>
  )
}

function compact(v: number): string {
  if (v >= 100000) return `${Math.round(v / 1000)}K`
  if (v >= 10000) return `${(v / 1000).toFixed(1)}K`
  return Math.round(v).toLocaleString('en-US')
}

function chunkWeeks(days: { date: string; count: number; col: number }[]) {
  const out: { label: string; count: number }[] = []
  for (const d of days) {
    const w = (out[d.col] ??= { label: format(parseISO(d.date), 'd MMM yyyy'), count: 0 })
    w.count += d.count
  }
  return out.reverse()
}

function ExerciseRow({
  id,
  name,
  sessions,
  pinned,
  trend,
}: {
  id: string
  name: string
  sessions: number
  pinned: boolean
  trend: ExerciseTrend | undefined
}) {
  const pct = trend?.changePct ?? null
  return (
    <li>
      <Link
        to={`/progress/exercise/${id}`}
        className="flex min-h-12 items-center gap-2 rounded-md px-2 hover:bg-muted"
      >
        {pinned && <Star className="size-3.5 shrink-0 fill-gold text-gold" aria-label="Pinned" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          <span className="block text-xs text-muted-foreground">
            {sessions} session{sessions === 1 ? '' : 's'}
          </span>
        </span>
        {trend && trend.points.length >= 2 && <MiniTrend points={trend.points} />}
        <span
          className={cn(
            'w-14 shrink-0 text-right text-xs font-semibold',
            pct === null
              ? 'text-muted-foreground'
              : pct > 0.05
                ? 'text-up'
                : pct < -0.05
                  ? 'text-down'
                  : 'text-muted-foreground',
          )}
        >
          {pct === null ? '—' : signedPct(pct)}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}

/** A tiny line of the per-session best, no axes: the shape is the point. */
function MiniTrend({ points }: { points: number[] }) {
  const w = 56
  const h = 20
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const d = points
    .map((p, i) => `${(i / (points.length - 1)) * w},${h - 2 - ((p - min) / span) * (h - 4)}`)
    .join(' ')
  return (
    <svg width={w} height={h} className="shrink-0" aria-hidden>
      <polyline
        points={d}
        fill="none"
        stroke="var(--color-chart-1)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}
