import { useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Segmented } from '@/components/ui/segmented'
import { updateSettings } from '@/db/settings'
import type { Settings } from '@/db/types'
import { goalDirection, goalWarnings, plannedGoalDate } from '@/lib/body'
import { localDateKey, parseLocalDate } from '@/lib/dates'
import { kgToUnit, parseDecimal, unitToKg, type Unit } from '@/lib/units'
import { GoalWarnings } from './goal-warnings'

const RATES: Record<Unit, number[]> = { kg: [0.25, 0.5, 0.75, 1], lb: [0.5, 1, 1.5, 2] }
const r1 = (v: number) => String(Math.round(v * 10) / 10)

/** Bottom sheet to set or change the weight goal. Warnings never block saving. */
export function GoalSheet({
  open,
  onOpenChange,
  settings,
  currentKg,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: Settings
  /** Today's trend weight, used as the default start weight. */
  currentKg: number | null
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={settings.goalWeightKg !== undefined ? 'Edit goal' : 'Set a goal'}
        description="A plan line to measure your trend against."
      >
        <div className="overflow-y-auto px-5 pb-5">
          {open && (
            <GoalForm
              settings={settings}
              currentKg={currentKg}
              onDone={() => onOpenChange(false)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function GoalForm({
  settings,
  currentKg,
  onDone,
}: {
  settings: Settings
  currentKg: number | null
  onDone: () => void
}) {
  const { unit } = settings
  const hasGoal = settings.goalWeightKg !== undefined
  const [startDate, setStartDate] = useState(settings.goalStartDate ?? localDateKey(new Date()))
  const [startText, setStartText] = useState(() => {
    const kg = settings.goalStartWeightKg ?? currentKg
    return kg == null ? '' : r1(kgToUnit(kg, unit))
  })
  const [goalText, setGoalText] = useState(() =>
    settings.goalWeightKg === undefined ? '' : r1(kgToUnit(settings.goalWeightKg, unit)),
  )
  const [rate, setRate] = useState(() => {
    const kg = settings.targetRateKgPerWeek
    if (kg === undefined) return RATES[unit][1]!
    const v = kgToUnit(Math.abs(kg), unit)
    return RATES[unit].reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))
  })

  const startV = parseDecimal(startText)
  const goalV = parseDecimal(goalText)
  const startKg = startV === null ? null : unitToKg(startV, unit)
  const goalKg = goalV === null ? null : unitToKg(goalV, unit)
  const rateKg = unitToKg(rate, unit)
  const valid = startKg !== null && goalKg !== null && startKg >= 20 && goalKg >= 20 && !!startDate
  const plan = valid
    ? { startDate, startWeightKg: startKg, goalWeightKg: goalKg, rateKgPerWeek: rateKg }
    : null
  const dir = plan ? goalDirection(plan) : 0
  const end = plan ? plannedGoalDate(plan) : null
  const warnings = plan
    ? goalWarnings({
        currentKg: currentKg ?? startKg!,
        goalKg: goalKg!,
        rateKgPerWeek: rateKg,
        heightCm: settings.heightCm,
      })
    : []

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!plan) return
        await updateSettings({
          goalStartDate: plan.startDate,
          goalStartWeightKg: Math.round(plan.startWeightKg * 100) / 100,
          goalWeightKg: Math.round(plan.goalWeightKg * 100) / 100,
          targetRateKgPerWeek: rateKg,
        })
        onDone()
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="goal-weight">Goal weight ({unit})</Label>
          <Input
            id="goal-weight"
            inputMode="decimal"
            value={goalText}
            onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setGoalText(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="start-weight">Start weight ({unit})</Label>
          <Input
            id="start-weight"
            inputMode="decimal"
            value={startText}
            onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setStartText(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="start-date">Start date</Label>
        <Input
          id="start-date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label id="rate-label">
          Rate per week ({unit}){dir < 0 ? ' to lose' : dir > 0 ? ' to gain' : ''}
        </Label>
        <Segmented<string>
          aria-label="Rate per week"
          value={String(rate)}
          onValueChange={(v) => setRate(Number(v))}
          options={RATES[unit].map((r) => ({ value: String(r), label: String(r) }))}
        />
      </div>

      {plan && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm">
          {dir === 0
            ? 'Maintenance: the plan line stays flat at your goal.'
            : end
              ? `At ${rate} ${unit} a week you'd reach ${r1(goalV!)} ${unit} around ${format(parseLocalDate(end), 'd MMM yyyy')}.`
              : null}
        </p>
      )}
      <GoalWarnings warnings={warnings} unit={unit} />

      <div className="grid grid-cols-2 gap-2 pt-1">
        {hasGoal ? (
          <Button
            type="button"
            variant="secondary"
            onClick={async () => {
              await updateSettings({
                goalStartDate: undefined,
                goalStartWeightKg: undefined,
                goalWeightKg: undefined,
                targetRateKgPerWeek: undefined,
              })
              onDone()
            }}
          >
            Remove goal
          </Button>
        ) : (
          <Button type="button" variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={!valid}>
          Save goal
        </Button>
      </div>
    </form>
  )
}
