import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { subYears } from 'date-fns'
import { ChartCard } from '@/components/charts/chart-card'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { deleteMeta, getMeta, setMeta } from '@/db/meta'
import { emaTrend } from '@/lib/body'
import { bestE1rm } from '@/lib/calc'
import type { ProgressWorkout } from '@/lib/progress'
import { STRENGTH_LIFTS, strengthLevel, type StandardsSet } from '@/lib/strength-levels'
import { formatWeight } from '@/lib/units'

type Choice = StandardsSet | 'off'

/**
 * Where the big barbell lifts stand against common bodyweight-ratio standards. Which set to
 * use is asked once and kept on this device only (never synced).
 */
export function StrengthLevelsCard({ workouts }: { workouts: ProgressWorkout[] }) {
  const { unit } = useSettings()
  const data = useLiveQuery(async () => {
    const [choice, weighIns] = await Promise.all([
      getMeta<Choice>('strengthStandards'),
      db.bodyWeights.orderBy('date').toArray(),
    ])
    const trend = emaTrend(weighIns)
    return { choice: choice ?? null, bodyweightKg: trend.at(-1)?.trendKg ?? null }
  }, [])
  if (!data) return null
  const choose = (c: Choice) => void setMeta('strengthStandards', c)

  if (data.choice === 'off')
    return (
      <p className="px-1 text-sm text-muted-foreground">
        Strength levels are off.{' '}
        <button
          type="button"
          className="min-h-11 font-semibold text-accent-ink"
          onClick={() => void deleteMeta('strengthStandards')}
        >
          Turn on
        </button>
      </p>
    )

  if (data.choice === null)
    return (
      <ChartCard
        title="Strength levels"
        subtitle="See where your squat, bench, deadlift, press and row stand"
      >
        <p className="text-sm text-muted-foreground">
          Levels compare your lifts with common bodyweight-based standards, which differ for men and
          women. Pick the set to use. It stays on this device.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => choose('men')}>
            Men’s standards
          </Button>
          <Button variant="secondary" onClick={() => choose('women')}>
            Women’s standards
          </Button>
        </div>
        <Button variant="ghost" className="mt-1 w-full" onClick={() => choose('off')}>
          Not now
        </Button>
      </ChartCard>
    )

  const set = data.choice
  const since = subYears(new Date(), 1).toISOString()
  const best = new Map<string, number>()
  for (const w of workouts) {
    if (w.startedAt < since) continue
    for (const e of w.exercises) {
      const v = bestE1rm(e.sets)
      if (v !== null) best.set(e.exerciseId, Math.max(best.get(e.exerciseId) ?? 0, v))
    }
  }
  const w = (kg: number) => `${formatWeight(kg, unit, 1)} ${unit}`

  return (
    <ChartCard
      title="Strength levels"
      subtitle="Best estimated 1RM in the last 12 months, against your bodyweight"
    >
      {data.bodyweightKg === null ? (
        <p className="text-sm text-muted-foreground">
          Levels need your bodyweight.{' '}
          <Link to="/body" className="font-semibold text-accent-ink">
            Log your weight on Body
          </Link>
          .
        </p>
      ) : (
        <ul className="space-y-3.5">
          {STRENGTH_LIFTS.map((lift) => {
            const e1rm = best.get(lift.id)
            const s = e1rm ? strengthLevel(lift.id, e1rm, data.bodyweightKg!, set) : null
            return (
              <li key={lift.id}>
                <Link to={`/progress/exercise/${lift.id}`} className="block">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{lift.name}</span>
                    <span className="text-sm font-bold">
                      {s ? (s.level ?? 'Starting out') : '—'}
                    </span>
                  </div>
                  {s ? (
                    <>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${Math.max(4, s.progress * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {s.ratio.toFixed(2)}× bodyweight
                        {s.next
                          ? ` · ${w(s.next.kgNeeded)} more e1RM for ${s.next.level}`
                          : ' · top of the scale'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Not logged in the last 12 months
                    </p>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <div className="mt-4 space-y-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">
          A rough guide: standards vary by source, age, height and years of training.
        </p>
        <Segmented<Choice>
          aria-label="Standards to compare with"
          size="sm"
          value={set}
          onValueChange={choose}
          options={[
            { value: 'men', label: 'Men' },
            { value: 'women', label: 'Women' },
            { value: 'off', label: 'Off' },
          ]}
        />
      </div>
    </ChartCard>
  )
}
