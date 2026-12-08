import { TriangleAlert } from 'lucide-react'
import type { GuardrailWarning } from '@/lib/body'
import { kgToUnit, type Unit } from '@/lib/units'

const r1 = (v: number) => Math.round(v * 10) / 10

/** Gentle, non-blocking safety notes (icon + text, never colour alone). */
export function GoalWarnings({ warnings, unit }: { warnings: GuardrailWarning[]; unit: Unit }) {
  if (warnings.length === 0) return null
  return (
    <ul className="space-y-2" role="status">
      {warnings.map((w) => (
        <li
          key={w.kind}
          className="flex gap-2 rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <span>
            {w.kind === 'fast-loss'
              ? `That's faster than about 1% of body weight a week (${r1(kgToUnit(w.maxKgPerWeek, unit))} ${unit}). Faster cuts tend to cost muscle and are harder to keep. Consider a slower rate.`
              : `That goal works out to a BMI of ${w.goalBmi.toFixed(1)}, below the healthy range (18.5). For your height that starts around ${r1(kgToUnit(w.minHealthyKg, unit))} ${unit}. Worth a chat with a doctor first.`}
          </span>
        </li>
      ))}
    </ul>
  )
}
