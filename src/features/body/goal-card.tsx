import { format } from 'date-fns'
import { Flag, Pencil, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  goalDirection,
  goalWarnings,
  planDelta,
  plannedGoalDate,
  projectGoalDate,
  type Goal,
} from '@/lib/body'
import { parseLocalDate } from '@/lib/dates'
import { kgToUnit, type Unit } from '@/lib/units'
import { cn } from '@/lib/cn'
import { GoalWarnings } from './goal-warnings'

const r1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1)
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${r1(Math.abs(v))}`

export function GoalCard({
  goal,
  trendKg,
  rateKgPerWeek,
  today,
  unit,
  heightCm,
  onEdit,
}: {
  goal: Goal | null
  trendKg: number | null
  rateKgPerWeek: number | null
  today: string
  unit: Unit
  heightCm?: number
  onEdit: () => void
}) {
  if (!goal)
    return (
      <section className="rounded-lg border bg-card p-4" aria-label="Goal">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-muted">
            <Target className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">No goal set</h2>
            <p className="text-sm text-muted-foreground">
              Set a target and a weekly rate to see whether you're ahead or behind plan.
            </p>
          </div>
        </div>
        <Button className="mt-3 w-full" variant="secondary" onClick={onEdit}>
          Set a goal
        </Button>
      </section>
    )

  const u = (kg: number) => kgToUnit(kg, unit)
  const dir = goalDirection(goal)
  const delta = trendKg === null ? null : planDelta(goal, trendKg, today)
  const projection =
    trendKg === null ? null : projectGoalDate(trendKg, goal.goalWeightKg, rateKgPerWeek, today, dir)
  const planned = plannedGoalDate(goal)
  const totalChange = trendKg === null ? null : trendKg - goal.startWeightKg
  const span = goal.goalWeightKg - goal.startWeightKg
  const progress =
    trendKg === null || span === 0
      ? null
      : Math.min(1, Math.max(0, (trendKg - goal.startWeightKg) / span))
  const warnings =
    trendKg === null
      ? []
      : goalWarnings({
          currentKg: trendKg,
          goalKg: goal.goalWeightKg,
          rateKgPerWeek: goal.rateKgPerWeek,
          heightCm,
        })

  const tolerance = 0.2
  const headline =
    delta === null
      ? 'Log a weigh-in to compare with your plan'
      : dir === 0
        ? Math.abs(delta) <= 0.5
          ? 'Holding steady at your goal'
          : `${r1(Math.abs(u(delta)))} ${unit} off your target`
        : Math.abs(u(delta)) < tolerance
          ? 'Right on plan'
          : delta > 0
            ? `Ahead of plan by ${r1(Math.abs(u(delta)))} ${unit}`
            : `Behind plan by ${r1(Math.abs(u(delta)))} ${unit}`
  const tone =
    delta === null || dir === 0 || Math.abs(u(delta)) < tolerance
      ? ''
      : delta > 0
        ? 'text-up'
        : 'text-down'

  return (
    <section className="rounded-lg border bg-card p-4" aria-label="Goal">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Goal · {r1(u(goal.goalWeightKg))} {unit}
          </p>
          <h2 className={cn('mt-0.5 text-xl font-extrabold tracking-tight', tone)}>{headline}</h2>
        </div>
        <button
          type="button"
          onClick={onEdit}
          aria-label="Edit goal"
          className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Pencil className="size-4" />
        </button>
      </div>

      {progress !== null && (
        <div className="mt-3">
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Progress to goal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div
              className="h-full rounded-full bg-chart-1 transition-[width] duration-500"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
            <span>
              {r1(u(goal.startWeightKg))} {unit}
            </span>
            <span>{Math.round(progress * 100)}%</span>
            <span className="flex items-center gap-1">
              <Flag className="size-3" aria-hidden /> {r1(u(goal.goalWeightKg))} {unit}
            </span>
          </div>
        </div>
      )}

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Per week (4 wk)</dt>
          <dd className="font-bold">
            {rateKgPerWeek === null ? '—' : `${signed(u(rateKgPerWeek))} ${unit}`}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Since start</dt>
          <dd className="font-bold">
            {totalChange === null ? '—' : `${signed(u(totalChange))} ${unit}`}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Projected</dt>
          <dd className="font-bold">
            {!projection
              ? '—'
              : projection.kind === 'reached'
                ? 'Reached'
                : projection.kind === 'date'
                  ? format(parseLocalDate(projection.date), 'd MMM yyyy')
                  : 'Not at this rate'}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        Plan: {Math.round(u(goal.rateKgPerWeek) * 100) / 100} {unit}/week from{' '}
        {format(parseLocalDate(goal.startDate), 'd MMM')}
        {dir !== 0 && planned ? `, goal by ${format(parseLocalDate(planned), 'd MMM yyyy')}` : ''}.
      </p>
      {warnings.length > 0 && (
        <div className="mt-3">
          <GoalWarnings warnings={warnings} unit={unit} />
        </div>
      )}
    </section>
  )
}
