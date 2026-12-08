import { Link } from 'react-router'
import { Ruler } from 'lucide-react'
import { bmi, bmiCategory, BMI_LABEL, type BmiCategory } from '@/lib/body'
import { cn } from '@/lib/cn'

/** Display scale for the bar. */
const MIN = 15
const MAX = 40
const BANDS: { cat: BmiCategory; from: number; to: number; className: string }[] = [
  { cat: 'underweight', from: MIN, to: 18.5, className: 'bg-sky-400' },
  { cat: 'healthy', from: 18.5, to: 25, className: 'bg-green-500' },
  { cat: 'overweight', from: 25, to: 30, className: 'bg-amber-400' },
  { cat: 'obese', from: 30, to: MAX, className: 'bg-red-500' },
]
const pct = (v: number) => ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * 100

/** BMI from the trend weight, on a WHO colour bar with a marker. */
export function BmiCard({ trendKg, heightCm }: { trendKg: number | null; heightCm?: number }) {
  if (!heightCm)
    return (
      <section className="rounded-lg border bg-card p-4" aria-label="BMI">
        <h2 className="font-bold">BMI</h2>
        <p className="mt-1 text-sm text-muted-foreground">Add your height to see your BMI.</p>
        <Link
          to="/settings"
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-ink"
        >
          <Ruler className="size-4" /> Add height in Settings
        </Link>
      </section>
    )
  if (trendKg === null) return null
  const value = bmi(trendKg, heightCm)
  const cat = bmiCategory(value)
  return (
    <section className="rounded-lg border bg-card p-4" aria-label="BMI">
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">BMI</h2>
        <p className="text-sm">
          <span className="text-2xl font-extrabold tracking-tight">{value.toFixed(1)}</span>{' '}
          <span className="font-semibold text-muted-foreground">{BMI_LABEL[cat]}</span>
        </p>
      </div>
      <div className="relative mt-4" aria-hidden>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {BANDS.map((b) => (
            <div
              key={b.cat}
              className={cn(b.className, b.cat !== cat && 'opacity-35')}
              style={{ width: `${((b.to - b.from) / (MAX - MIN)) * 100}%` }}
            />
          ))}
        </div>
        <div
          className="absolute -top-1 h-[18px] w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
          style={{ left: `${pct(value)}%` }}
        />
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-muted-foreground" aria-hidden>
        {[18.5, 25, 30].map((v) => (
          <span key={v} className="absolute -translate-x-1/2" style={{ left: `${pct(v)}%` }}>
            {v}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        From your trend weight. BMI doesn't account for muscle mass, so lifters often read high.
      </p>
    </section>
  )
}
