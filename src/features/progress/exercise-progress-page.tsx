import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { Info, LineChart, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useGuide } from '@/app/providers/guide'
import { PageHeader } from '@/components/shared/page-header'
import { BackButton } from '@/components/shared/back-button'
import { EmptyState } from '@/components/shared/empty-state'
import { Segmented } from '@/components/ui/segmented'
import { ChartCard } from '@/components/charts/chart-card'
import { TrendLine } from '@/components/charts/line-chart'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { exerciseSessions } from '@/db/prs'
import { exerciseName } from '@/db/exercises'
import { formatPRValue } from '@/lib/format'
import { cn } from '@/lib/cn'
import { formatSeconds } from '@/lib/track'
import { MAJOR_PR_TYPES, prLabel } from '@/lib/prs'
import { exerciseSeries } from '@/lib/progress'
import { formatSetShort, setLabels } from '@/lib/sets'
import { muscleLabel, equipmentLabel } from '@/lib/muscles'
import { formatWeight, kgToUnit } from '@/lib/units'
import { StatCard } from './stat-card'

type Metric = 'e1rm' | 'best' | 'volume'

export default function ExerciseProgressPage() {
  const { openGuide } = useGuide()
  const { id } = useParams()
  const { unit } = useSettings()
  const [metric, setMetric] = useState<Metric>('e1rm')
  const data = useLiveQuery(async () => {
    if (!id) return null
    const exercise = await db.exercises.get(id)
    const [sessions, prs] = await Promise.all([
      exerciseSessions(id),
      db.personalRecords.where('exerciseId').equals(id).toArray(),
    ])
    const names = new Map(
      (await db.workouts.bulkGet(sessions.map((s) => s.workoutId))).map((w) => [w?.id, w?.name]),
    )
    return { exercise, sessions, prs, names }
  }, [id])

  if (data === undefined) return null
  const name = exerciseName(data?.exercise)
  const header = (
    <PageHeader
      title={name}
      subtitle={
        data?.exercise
          ? `${muscleLabel(data.exercise.primaryMuscle)} · ${equipmentLabel(data.exercise.equipment)}`
          : undefined
      }
      leading={<BackButton fallback="/progress" />}
      trailing={
        data?.exercise && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => data.exercise && openGuide(data.exercise.id)}
          >
            <Info /> How to
          </Button>
        )
      }
      showSettings={false}
    />
  )
  if (!data || data.sessions.length === 0)
    return (
      <>
        {header}
        <div className="px-4">
          <EmptyState
            icon={LineChart}
            title="No history yet"
            body="Log this exercise in a workout and its trend shows up here."
          />
        </div>
      </>
    )

  const series = exerciseSeries(data.sessions)
  const w = (kg: number) => formatWeight(kg, unit, 1)
  const points = series.map((p) => ({
    date: p.date,
    e1rm: p.e1rm === null ? null : Math.round(kgToUnit(p.e1rm, unit) * 10) / 10,
    best: Math.round(kgToUnit(p.bestWeightKg, unit) * 10) / 10,
    volume: Math.round(kgToUnit(p.volume, unit)),
    bestReps: p.bestReps,
  }))
  const hasE1rm = points.some((p) => p.e1rm !== null)
  const activeMetric: Metric = metric === 'e1rm' && !hasE1rm ? 'best' : metric
  const metricMeta: Record<Metric, { name: string; fmt: (v: number) => string }> = {
    e1rm: { name: 'est. 1RM', fmt: (v) => `${v} ${unit}` },
    best: { name: 'top set', fmt: (v) => `${v} ${unit}` },
    volume: { name: 'volume', fmt: (v) => `${v.toLocaleString('en-US')} ${unit}` },
  }

  // Timed and distance exercises chart their own measure instead of weight.
  const track = data.exercise?.trackType ?? 'reps'
  const byDistance = track === 'distance' || track === 'cardio'
  const distUnit = track === 'cardio' ? (unit === 'kg' ? 'km' : 'mi') : unit === 'kg' ? 'm' : 'yd'
  const perMetre = { m: 1, yd: 0.9144, km: 1000, mi: 1609.344 }[distUnit]
  const timedPoints = series.map((p) => ({
    date: p.date,
    value: byDistance
      ? Math.round((p.bestDistanceM / perMetre) * 100) / 100
      : Math.round(p.bestDurationSec),
  }))
  const timedFmt = (v: number) => (byDistance ? `${v} ${distUnit}` : formatSeconds(v))
  const timedBest = Math.max(0, ...timedPoints.map((p) => p.value))

  const maxE1rm = Math.max(0, ...series.map((p) => p.e1rm ?? 0))
  const maxWeight = Math.max(0, ...series.map((p) => p.bestWeightKg))
  const prEvents = [...data.prs].sort((a, b) => b.achievedAt.localeCompare(a.achievedAt))

  return (
    <>
      {header}
      <div className="space-y-3 px-4 pb-10">
        {track !== 'reps' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <StatCard
                label={byDistance ? 'Farthest' : 'Longest'}
                value={timedBest ? timedFmt(timedBest) : '—'}
              />
              <StatCard label="Sessions" value={series.length} />
            </div>
            <ChartCard
              title={byDistance ? 'Farthest each session' : 'Longest each session'}
              subtitle="Best working set"
              table={{
                columns: ['Date', byDistance ? `Distance (${distUnit})` : 'Time'],
                rows: [...timedPoints]
                  .reverse()
                  .map((p) => [format(parseISO(p.date), 'd MMM yyyy'), timedFmt(p.value)]),
              }}
            >
              {timedPoints.length < 2 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  One session so far. The trend appears after the next one.
                </p>
              ) : (
                <TrendLine
                  data={timedPoints}
                  xKey="date"
                  yKey="value"
                  seriesName={byDistance ? 'distance' : 'time'}
                  format={timedFmt}
                  xFormat={(v) => format(parseISO(String(v)), 'd MMM')}
                />
              )}
            </ChartCard>
          </>
        )}
        <div className={cn('grid grid-cols-3 gap-2', track !== 'reps' && 'hidden')}>
          <StatCard label={`Best e1RM (${unit})`} value={maxE1rm ? w(maxE1rm) : '—'} />
          <StatCard label={`Heaviest (${unit})`} value={maxWeight ? w(maxWeight) : '—'} />
          <StatCard label="Sessions" value={series.length} />
        </div>

        {track === 'reps' && (
          <ChartCard
            title={
              activeMetric === 'e1rm'
                ? 'Estimated 1RM'
                : activeMetric === 'best'
                  ? 'Top set'
                  : 'Volume per session'
            }
            subtitle={
              activeMetric === 'e1rm'
                ? 'Epley, from sets of 12 reps or fewer'
                : activeMetric === 'best'
                  ? 'Heaviest working set each session'
                  : `Working sets, ${unit} × reps`
            }
            table={{
              columns: ['Date', `e1RM (${unit})`, 'Top set', `Volume (${unit})`],
              rows: [...points]
                .reverse()
                .map((p) => [
                  format(parseISO(p.date), 'd MMM yyyy'),
                  p.e1rm ?? '—',
                  `${p.best} × ${p.bestReps}`,
                  p.volume.toLocaleString('en-US'),
                ]),
            }}
          >
            <Segmented<Metric>
              aria-label="Metric"
              size="sm"
              className="mb-3"
              value={activeMetric}
              onValueChange={setMetric}
              options={[
                ...(hasE1rm ? [{ value: 'e1rm' as const, label: 'e1RM' }] : []),
                { value: 'best', label: 'Top set' },
                { value: 'volume', label: 'Volume' },
              ]}
            />
            {points.length < 2 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                One session so far. The trend appears after the next one.
              </p>
            ) : (
              <TrendLine
                data={points}
                xKey="date"
                yKey={activeMetric}
                seriesName={metricMeta[activeMetric].name}
                format={metricMeta[activeMetric].fmt}
                xFormat={(v) => format(parseISO(String(v)), 'd MMM')}
              />
            )}
          </ChartCard>
        )}

        <ChartCard title="Personal records">
          {prEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Your first session is the baseline. Beat it next time for a PR.
            </p>
          ) : (
            <ul className="divide-y">
              {prEvents.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <Trophy
                    className={
                      MAJOR_PR_TYPES.includes(p.type)
                        ? 'size-4 text-gold-ink'
                        : 'size-4 text-muted-foreground'
                    }
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">{prLabel(p.type)}</div>
                    <div className="text-xs text-muted-foreground">
                      {format(parseISO(p.achievedAt), 'd MMM yyyy')}
                    </div>
                  </div>
                  <span className="text-sm font-bold">{formatPRValue(p, unit)}</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard title="Set history">
          <ul className="space-y-3">
            {[...data.sessions].reverse().map((s) => {
              const labels = setLabels(s.sets)
              return (
                <li key={s.workoutId}>
                  <Link
                    to={`/history/${s.workoutId}`}
                    className="flex items-baseline justify-between text-sm font-semibold hover:underline"
                  >
                    {data.names.get(s.workoutId) ?? 'Workout'}
                    <span className="text-xs font-normal text-muted-foreground">
                      {format(parseISO(s.startedAt), 'EEE d MMM yyyy')}
                    </span>
                  </Link>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {s.sets
                      .map(
                        (x, i) =>
                          `${labels[i] === 'W' ? 'W ' : ''}${formatSetShort(x, (kg) => formatWeight(kg, unit), unit)}`,
                      )
                      .join(' · ')}
                  </p>
                </li>
              )
            })}
          </ul>
        </ChartCard>
      </div>
    </>
  )
}
