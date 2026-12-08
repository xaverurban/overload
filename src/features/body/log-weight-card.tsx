import { useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays, Check, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { logWeight } from '@/db/body'
import type { BodyWeight } from '@/db/types'
import { prefillWeight } from '@/lib/body'
import { localDateKey, parseLocalDate } from '@/lib/dates'
import { kgToUnit, parseDecimal, unitToKg, type Unit } from '@/lib/units'
import { cn } from '@/lib/cn'

const round1 = (v: number) => Math.round(v * 10) / 10

/**
 * The first thing on the Body tab: one input, pre-filled with the most recent weigh-in, so a
 * typical morning is "nudge by a tenth, tap Save". Re-logging a day overwrites it.
 */
export function LogWeightCard({
  weights,
  unit,
  onLogged,
}: {
  weights: BodyWeight[]
  unit: Unit
  onLogged?: (date: string, weightKg: number) => void
}) {
  const today = localDateKey(new Date())
  const [date, setDate] = useState(today)
  const [pickDate, setPickDate] = useState(false)
  const existing = weights.find((w) => w.date === date)
  const prefillKg = prefillWeight(weights, date)
  const initial = prefillKg === null ? '' : String(round1(kgToUnit(prefillKg, unit)))
  // Draft keyed by date + stored value so a new day or an external edit resets it.
  const draftKey = `${date}|${initial}`
  const [draft, setDraft] = useState<{ key: string; text: string }>({
    key: draftKey,
    text: initial,
  })
  const text = draft.key === draftKey ? draft.text : initial
  const setText = (t: string) => setDraft({ key: draftKey, text: t })

  const value = parseDecimal(text)
  const step = unit === 'kg' ? 0.1 : 0.2
  const nudge = (dir: 1 | -1) => {
    const base = value ?? (prefillKg === null ? 0 : kgToUnit(prefillKg, unit))
    setText(String(Math.max(0, round1(base + dir * step))))
  }
  const kg = value === null ? null : unitToKg(value, unit)
  const valid = kg !== null && kg >= 20 && kg <= 400
  const isToday = date === today

  const save = async () => {
    if (!valid || kg === null) return
    await logWeight(date, Math.round(kg * 100) / 100, existing?.note ?? '')
    toast.success(existing ? 'Weigh-in updated' : 'Weigh-in logged')
    onLogged?.(date, kg)
    if (!isToday) {
      setDate(today)
      setPickDate(false)
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4" aria-label="Log weight">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold">
          {isToday ? "Today's weight" : format(parseLocalDate(date), 'EEE d MMM')}
        </h2>
        {pickDate ? (
          <input
            type="date"
            aria-label="Weigh-in date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-9 rounded-md border bg-muted px-2 text-sm"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPickDate(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <CalendarDays className="size-4" /> Other day
          </button>
        )}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <button
          type="button"
          aria-label={`Decrease by ${step} ${unit}`}
          onClick={() => nudge(-1)}
          className="grid size-12 shrink-0 place-items-center rounded-md bg-muted active:scale-95"
        >
          <Minus className="size-5" />
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            aria-label={`Weight in ${unit}`}
            placeholder={unit === 'kg' ? '80.0' : '176.0'}
            value={text}
            onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-12 w-full rounded-md border border-transparent bg-muted pr-10 pl-3 text-center text-2xl font-extrabold tracking-tight focus:border-ring focus:bg-card focus:outline-none',
              !existing && text === initial && 'text-muted-foreground',
            )}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {unit}
          </span>
        </div>
        <button
          type="button"
          aria-label={`Increase by ${step} ${unit}`}
          onClick={() => nudge(1)}
          className="grid size-12 shrink-0 place-items-center rounded-md bg-muted active:scale-95"
        >
          <Plus className="size-5" />
        </button>
        <Button type="submit" size="lg" className="h-12 shrink-0 px-4" disabled={!valid}>
          <Check /> {existing ? 'Update' : 'Save'}
        </Button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        {existing
          ? `Logged ${round1(kgToUnit(existing.weightKg, unit))} ${unit}. Saving again replaces it.`
          : prefillKg !== null
            ? 'Pre-filled from your last weigh-in. Same time each morning gives the cleanest trend.'
            : 'Weigh in at the same time each morning for the cleanest trend.'}
      </p>
    </section>
  )
}
