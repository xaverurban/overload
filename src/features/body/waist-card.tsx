import { useState } from 'react'
import { format } from 'date-fns'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { TrendLine } from '@/components/charts/line-chart'
import { logMeasurement } from '@/db/body'
import type { Measurement } from '@/db/types'
import { localDateKey, parseLocalDate } from '@/lib/dates'
import { parseDecimal, type Unit } from '@/lib/units'

const CM_PER_IN = 2.54
const r1 = (v: number) => Math.round(v * 10) / 10

/** Optional waist log: a weekly tape measurement often tells more than the scale on a recomp. */
export function WaistCard({ entries, unit }: { entries: Measurement[]; unit: Unit }) {
  const lengthUnit = unit === 'kg' ? 'cm' : 'in'
  const toDisplay = (cm: number) => (unit === 'kg' ? cm : cm / CM_PER_IN)
  const today = localDateKey(new Date())
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  const latest = sorted.at(-1)
  const [text, setText] = useState('')
  const v = parseDecimal(text)
  const cm = v === null ? null : unit === 'kg' ? v : v * CM_PER_IN
  const valid = cm !== null && cm >= 40 && cm <= 250
  const points = sorted.map((m) => ({ date: m.date, value: r1(toDisplay(m.valueCm)) }))
  const change = latest && sorted.length > 1 ? toDisplay(latest.valueCm - sorted[0]!.valueCm) : null

  return (
    <section className="rounded-lg border bg-card p-4" aria-label="Waist">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">Waist</h2>
        {latest && (
          <p className="text-sm">
            <span className="font-bold">
              {r1(toDisplay(latest.valueCm))} {lengthUnit}
            </span>
            {change !== null && Math.abs(change) >= 0.05 && (
              <span className="text-muted-foreground">
                {' '}
                ({change > 0 ? '+' : '−'}
                {r1(Math.abs(change))} since {format(parseLocalDate(sorted[0]!.date), 'd MMM')})
              </span>
            )}
          </p>
        )}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Optional. Measure at the navel, relaxed, once a week.
      </p>
      {points.length >= 2 && (
        <TrendLine
          data={points}
          xKey="date"
          yKey="value"
          seriesName="waist"
          format={(x) => `${x} ${lengthUnit}`}
          xFormat={(d) => format(parseLocalDate(String(d)), 'd MMM')}
          height={140}
        />
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!valid || cm === null) return
          await logMeasurement('waist', today, r1(cm))
          setText('')
          toast.success('Waist logged')
        }}
      >
        <div className="relative flex-1">
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Waist today in ${lengthUnit}`}
            placeholder={
              latest ? String(r1(toDisplay(latest.valueCm))) : unit === 'kg' ? 'e.g. 85' : 'e.g. 34'
            }
            value={text}
            onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setText(e.target.value)}
            className="h-11 w-full rounded-md border border-transparent bg-muted pr-10 pl-3 font-semibold focus:border-ring focus:bg-card focus:outline-none"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {lengthUnit}
          </span>
        </div>
        <Button type="submit" variant="secondary" disabled={!valid}>
          <Check /> Log today
        </Button>
      </form>
    </section>
  )
}
