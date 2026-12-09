import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Dumbbell, HeartPulse, ListPlus, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/providers/settings'
import { logWeight } from '@/db/body'
import { markOnboarded } from '@/db/onboarding'
import { updateSettings } from '@/db/settings'
import { startWorkout } from '@/db/workouts'
import { localDateKey } from '@/lib/dates'
import { HEALTH_DISCLAIMER } from '@/lib/disclaimer'
import { feetInchesToCm, parseDecimal, unitToKg, type Unit } from '@/lib/units'
import { cn } from '@/lib/cn'

const STEPS = 3

/** First run: units and height, optional weight goal, then a first template or workout. */
export default function WelcomePage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const [step, setStep] = useState(0)

  const finish = async (to: string) => {
    await markOnboarded()
    navigate(to, { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <ol className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <li
              key={i}
              className={cn('h-1.5 w-8 rounded-full', i <= step ? 'bg-accent' : 'bg-muted')}
            />
          ))}
        </ol>
        <Button variant="ghost" size="sm" onClick={() => void finish('/train')}>
          Skip
        </Button>
      </div>
      {step === 0 && <UnitsStep unit={settings.unit} onNext={() => setStep(1)} />}
      {step === 1 && <WeightStep unit={settings.unit} onNext={() => setStep(2)} />}
      {step === 2 && (
        <div className="flex flex-1 flex-col">
          <div className="mt-10 flex-1">
            <Dumbbell className="size-10 text-accent-ink" aria-hidden />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Ready to train</h1>
            <p className="mt-2 text-muted-foreground">
              Templates hold the exercises you repeat, so a whole session loads with one tap. Or
              just start and add exercises as you go.
            </p>
          </div>
          <div className="space-y-2">
            <Button size="lg" className="w-full" onClick={() => void finish('/templates/new')}>
              <ListPlus /> Create my first template
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="w-full"
              onClick={async () => {
                await markOnboarded()
                await startWorkout()
                navigate('/workout', { replace: true })
              }}
            >
              <Play /> Start a workout now
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function UnitsStep({ unit, onNext }: { unit: Unit; onNext: () => void }) {
  const [cm, setCm] = useState('')
  const [ft, setFt] = useState('')
  const [inch, setInch] = useState('')
  const save = async () => {
    const heightCm =
      unit === 'kg'
        ? parseDecimal(cm)
        : ft
          ? feetInchesToCm(Number(ft), parseDecimal(inch) ?? 0)
          : null
    if (heightCm && heightCm > 100 && heightCm < 250)
      await updateSettings({ heightCm: Math.round(heightCm) })
    onNext()
  }
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="mt-10 flex-1 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Welcome</h1>
          <p className="mt-2 text-muted-foreground">
            Log sets fast, beat last time, watch the trend. Everything stays on this phone.
          </p>
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-semibold">Units</span>
          <Segmented<Unit>
            aria-label="Units"
            value={unit}
            onValueChange={(u) =>
              void updateSettings({ unit: u, plateBar: undefined, plateSet: undefined })
            }
            options={[
              { value: 'kg', label: 'kg / cm' },
              { value: 'lb', label: 'lb / ft' },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-semibold">Height (optional, for BMI)</span>
          {unit === 'kg' ? (
            <div className="flex items-center gap-2">
              <Input
                aria-label="Height in cm"
                inputMode="decimal"
                className="w-28"
                value={cm}
                onChange={(e) => setCm(e.target.value)}
                placeholder="178"
              />
              <span className="text-muted-foreground">cm</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Input
                aria-label="Height, feet"
                inputMode="numeric"
                className="w-20"
                value={ft}
                onChange={(e) => setFt(e.target.value)}
                placeholder="5"
              />
              <span className="text-muted-foreground">ft</span>
              <Input
                aria-label="Height, inches"
                inputMode="decimal"
                className="w-20"
                value={inch}
                onChange={(e) => setInch(e.target.value)}
                placeholder="10"
              />
              <span className="text-muted-foreground">in</span>
            </div>
          )}
        </div>
        <div className="flex gap-3 rounded-lg border bg-card p-4 text-sm">
          <HeartPulse className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
          <p>{HEALTH_DISCLAIMER}</p>
        </div>
      </div>
      <Button type="submit" size="lg" className="w-full">
        Continue
      </Button>
    </form>
  )
}

function WeightStep({ unit, onNext }: { unit: Unit; onNext: () => void }) {
  const [current, setCurrent] = useState('')
  const [goal, setGoal] = useState('')
  const save = async () => {
    const now = parseDecimal(current)
    const target = parseDecimal(goal)
    const nowKg = now === null ? null : unitToKg(now, unit)
    const goalKg = target === null ? null : unitToKg(target, unit)
    if (nowKg && nowKg >= 20 && nowKg <= 400) {
      await logWeight(localDateKey(new Date()), Math.round(nowKg * 100) / 100)
      if (goalKg && goalKg >= 20 && goalKg <= 400 && Math.abs(goalKg - nowKg) >= 0.5)
        await updateSettings({
          goalStartDate: localDateKey(new Date()),
          goalStartWeightKg: Math.round(nowKg * 100) / 100,
          goalWeightKg: Math.round(goalKg * 100) / 100,
          // A steady default; change it any time in Body → Edit goal.
          targetRateKgPerWeek: goalKg < nowKg ? 0.5 : 0.25,
        })
    }
    onNext()
  }
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="mt-10 flex-1 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Body weight</h1>
          <p className="mt-2 text-muted-foreground">
            Optional. The Body tab turns daily weigh-ins into a smooth trend, and shows whether
            you’re on track for a goal.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ob-current">Today ({unit})</Label>
            <Input
              id="ob-current"
              inputMode="decimal"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder={unit === 'kg' ? '80' : '176'}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ob-goal">Goal ({unit})</Label>
            <Input
              id="ob-goal"
              inputMode="decimal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          A goal starts at a steady pace ({unit === 'kg' ? '0.5 kg' : 'about 1 lb'} a week to lose,
          half that to gain). Adjust it any time in Body.
        </p>
      </div>
      <Button type="submit" size="lg" className="w-full">
        {current ? 'Continue' : 'Skip this step'}
      </Button>
    </form>
  )
}
