import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { updateSettings } from '@/db/settings'
import type { Settings } from '@/db/types'
import { DEFAULT_PLATES } from '@/lib/plates'
import { DEFAULT_WARMUP, formatWarmup, parseWarmup } from '@/lib/warmups'
import { parseDecimal } from '@/lib/units'
import { Row } from './section'

const fmtList = (xs: number[]) => xs.map((x) => String(x)).join(', ')

function parseNumbers(text: string): number[] | null {
  const parts = text
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const nums = parts.map((p) => parseDecimal(p))
  if (nums.some((n) => n === null || n <= 0)) return null
  return [...new Set(nums as number[])].sort((a, b) => b - a)
}

/**
 * Plate calculator and warm-up generator settings. Text fields save on blur when valid;
 * invalid input shows a hint and keeps the last good value.
 */
export function LiftingTools({ s }: { s: Settings }) {
  const unit = s.unit
  const defaults = DEFAULT_PLATES[unit]
  const [bar, setBar] = useState(String(s.plateBar ?? defaults.bar))
  const [plates, setPlates] = useState(fmtList(s.plateSet ?? defaults.plates))
  const [warmup, setWarmup] = useState(formatWarmup(s.warmupSteps ?? DEFAULT_WARMUP))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const setError = (k: string, msg: string | null) =>
    setErrors((e) => {
      const { [k]: _, ...rest } = e
      return msg ? { ...rest, [k]: msg } : rest
    })

  return (
    <>
      <Row label="Bar weight" hint="For the plate calculator" htmlFor="plate-bar">
        <div className="flex items-center gap-2">
          <Input
            id="plate-bar"
            inputMode="decimal"
            className="w-20 text-center"
            value={bar}
            aria-invalid={!!errors.bar}
            onChange={(e) => setBar(e.target.value)}
            onBlur={() => {
              const v = parseDecimal(bar)
              if (v === null || v > 100) return setError('bar', 'Enter a bar weight')
              setError('bar', null)
              void updateSettings({ plateBar: v })
            }}
          />
          <span className="text-sm text-muted-foreground">{unit}</span>
        </div>
      </Row>
      <div className="space-y-1.5 px-4 py-3">
        <label htmlFor="plate-set" className="block text-[15px] font-medium">
          Plates you have ({unit})
        </label>
        <Input
          id="plate-set"
          inputMode="decimal"
          value={plates}
          aria-invalid={!!errors.plates}
          aria-describedby="plate-set-hint"
          onChange={(e) => setPlates(e.target.value)}
          onBlur={() => {
            const list = parseNumbers(plates)
            if (!list?.length) return setError('plates', 'List plate sizes, e.g. 20, 10, 5, 2.5')
            setError('plates', null)
            setPlates(fmtList(list))
            void updateSettings({ plateSet: list })
          }}
        />
        <p
          id="plate-set-hint"
          className={errors.plates ? 'text-xs text-down' : 'text-xs text-muted-foreground'}
        >
          {errors.plates ?? 'Comma-separated. You can load any number of each.'}
        </p>
      </div>
      <div className="space-y-1.5 px-4 py-3">
        <label htmlFor="warmup-steps" className="block text-[15px] font-medium">
          Warm-up sets
        </label>
        <Input
          id="warmup-steps"
          value={warmup}
          aria-invalid={!!errors.warmup}
          aria-describedby="warmup-hint"
          onChange={(e) => setWarmup(e.target.value)}
          onBlur={() => {
            const steps = parseWarmup(warmup)
            if (!steps) return setError('warmup', 'Use the form “bar × 10, 50% × 5, 70% × 3”')
            setError('warmup', null)
            setWarmup(formatWarmup(steps))
            void updateSettings({ warmupSteps: steps })
          }}
        />
        <p
          id="warmup-hint"
          className={errors.warmup ? 'text-xs text-down' : 'text-xs text-muted-foreground'}
        >
          {errors.warmup ?? 'Percent of your first working weight × reps. “bar” is the empty bar.'}
        </p>
      </div>
    </>
  )
}
