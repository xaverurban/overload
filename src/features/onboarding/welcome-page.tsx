import { useState } from 'react'
import { useNavigate } from 'react-router'
import { HeartPulse, ListPlus, Play } from 'lucide-react'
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
import { parseDecimal, unitToKg, type Unit } from '@/lib/units'
import { recommendPlan, type TrainingGoal, type TrainingPlace } from '@/lib/starter-plans'
import { StarterPlanList } from '@/features/templates/starter-plans'
import { addStarterPlan } from '@/db/templates'
import { cn } from '@/lib/cn'

type Step = 'units' | 'training' | 'weight' | 'plan'

const GOALS: { value: TrainingGoal; label: string; hint: string }[] = [
  { value: 'muscle', label: 'Build muscle', hint: 'Look and feel stronger' },
  { value: 'strength', label: 'Get stronger', hint: 'Lift heavier on the big lifts' },
  { value: 'fat-loss', label: 'Lose fat', hint: 'Keep muscle while the scale drops' },
  { value: 'general', label: 'Stay fit', hint: 'Healthy, consistent training' },
]

/**
 * First run: units, then goal / days / place, a weigh-in for a fat-loss goal, and a starter
 * plan picked to match (or build your own, or just start). Skippable at every step.
 */
export default function WelcomePage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const [step, setStep] = useState<Step>('units')
  const [goal, setGoal] = useState<TrainingGoal>('muscle')
  const [days, setDays] = useState(3)
  const [place, setPlace] = useState<TrainingPlace>('gym')
  const steps: Step[] =
    goal === 'fat-loss' ? ['units', 'training', 'weight', 'plan'] : ['units', 'training', 'plan']
  const index = steps.indexOf(step)
  const next = () => setStep(steps[index + 1] ?? 'plan')

  const finish = async (to: string) => {
    await markOnboarded()
    navigate(to, { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <ol className="flex gap-1.5" aria-label={`Step ${index + 1} of ${steps.length}`}>
          {steps.map((s, i) => (
            <li
              key={s}
              className={cn('h-1.5 w-8 rounded-full', i <= index ? 'bg-accent' : 'bg-muted')}
            />
          ))}
        </ol>
        <Button variant="ghost" size="sm" onClick={() => void finish('/train')}>
          Skip
        </Button>
      </div>
      {step === 'units' && <UnitsStep unit={settings.unit} onNext={next} />}
      {step === 'training' && (
        <TrainingStep
          goal={goal}
          days={days}
          place={place}
          onGoal={setGoal}
          onDays={setDays}
          onPlace={setPlace}
          onNext={async () => {
            await updateSettings({ weeklyWorkoutGoal: days })
            next()
          }}
        />
      )}
      {step === 'weight' && <WeightStep unit={settings.unit} onNext={next} />}
      {step === 'plan' && (
        <div className="flex flex-1 flex-col">
          <div className="mt-8">
            <h1 className="text-3xl font-extrabold tracking-tight">Pick a plan</h1>
            <p className="mt-2 text-muted-foreground">
              A plan adds its workouts as templates, so each session loads with one tap. Change
              anything later.
            </p>
          </div>
          <div className="mt-5 flex-1">
            <StarterPlanList
              recommendedId={recommendPlan(days, goal, place).id}
              onPick={async (p) => {
                await addStarterPlan(p)
                await finish('/train')
              }}
            />
          </div>
          <div className="mt-4 space-y-2">
            <Button
              size="lg"
              variant="secondary"
              className="w-full"
              onClick={() => void finish('/templates/new')}
            >
              <ListPlus /> Build my own template
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="w-full"
              onClick={async () => {
                await markOnboarded()
                await startWorkout()
                navigate('/workout', { replace: true })
              }}
            >
              <Play /> Just start a workout
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function TrainingStep({
  goal,
  days,
  place,
  onGoal,
  onDays,
  onPlace,
  onNext,
}: {
  goal: TrainingGoal
  days: number
  place: TrainingPlace
  onGoal: (g: TrainingGoal) => void
  onDays: (d: number) => void
  onPlace: (p: TrainingPlace) => void
  onNext: () => void
}) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-10 flex-1 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Your training</h1>
          <p className="mt-2 text-muted-foreground">Three quick taps to suggest a plan.</p>
        </div>
        <div className="space-y-1.5">
          <span id="ob-goal-label" className="text-sm font-semibold">
            Main goal
          </span>
          <div role="radiogroup" aria-labelledby="ob-goal-label" className="grid grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <button
                key={g.value}
                type="button"
                role="radio"
                aria-checked={goal === g.value}
                onClick={() => onGoal(g.value)}
                className={cn(
                  'min-h-16 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors',
                  goal === g.value ? 'border-accent bg-accent/10' : 'hover:bg-muted',
                )}
              >
                <span className="block font-bold">{g.label}</span>
                <span className="block text-xs text-muted-foreground">{g.hint}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-semibold">Workouts a week</span>
          <Segmented<string>
            aria-label="Workouts a week"
            value={String(days)}
            onValueChange={(v) => onDays(Number(v))}
            options={[2, 3, 4, 5, 6].map((d) => ({ value: String(d), label: String(d) }))}
          />
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-semibold">Where you train</span>
          <Segmented<TrainingPlace>
            aria-label="Where you train"
            value={place}
            onValueChange={onPlace}
            options={[
              { value: 'gym', label: 'Gym' },
              { value: 'home', label: 'Home, dumbbells' },
            ]}
          />
        </div>
      </div>
      <Button size="lg" className="w-full" onClick={onNext}>
        Continue
      </Button>
    </div>
  )
}

function UnitsStep({ unit, onNext }: { unit: Unit; onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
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
        <div className="flex gap-3 rounded-lg border bg-card p-4 text-sm">
          <HeartPulse className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
          <p>{HEALTH_DISCLAIMER}</p>
        </div>
      </div>
      <Button size="lg" className="w-full" onClick={onNext}>
        Continue
      </Button>
    </div>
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
