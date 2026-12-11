import { TrendingUp } from 'lucide-react'
import { updateSet } from '@/db/workouts'
import type { WorkoutSet } from '@/db/types'
import { useSettings } from '@/app/providers/settings'
import { progressionHint } from '@/lib/progression'
import { formatWeight, unitToKg } from '@/lib/units'

/**
 * "Hit 12 on all sets last time — try 62.5 kg?" Tapping it loads the suggested weight into
 * the working sets that haven't been ticked or edited yet.
 */
export function ProgressionChip({
  previous,
  repRangeMax,
  sets,
  step,
}: {
  previous: WorkoutSet[]
  repRangeMax: number | undefined
  sets: WorkoutSet[]
  /** The exercise's weight step, in the display unit. */
  step: number
}) {
  const { unit } = useSettings()
  const stepKg = unitToKg(step, unit)
  const hint = progressionHint(previous, repRangeMax, stepKg)
  if (!hint) return null
  const targets = sets.filter((s) => s.type !== 'warmup' && !s.completed)
  const applied =
    targets.length === 0 || targets.every((s) => (s.weightKg ?? 0) >= hint.suggestKg - 1e-6)
  if (applied) return null
  return (
    <button
      type="button"
      onClick={() => {
        for (const s of targets) void updateSet(s.id, { weightKg: hint.suggestKg })
      }}
      className="flex w-full items-center gap-2 rounded-md border border-accent/30 bg-accent/10 px-3 py-2 text-left text-[13px] leading-snug"
    >
      <TrendingUp className="size-4 shrink-0 text-accent-ink" aria-hidden />
      <span>
        Hit {hint.reps} on all sets last time. Try{' '}
        <strong className="text-accent-ink">
          {formatWeight(hint.suggestKg, unit)} {unit}
        </strong>
        ?
      </span>
    </button>
  )
}
