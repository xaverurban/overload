import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'

interface NumberStepperProps {
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  format?: (value: number) => string
  label: string
  className?: string
}

/** Compact −/value/+ control for settings-style numbers. */
export function NumberStepper({
  value,
  onChange,
  step = 1,
  min = -Infinity,
  max = Infinity,
  format = String,
  label,
  className,
}: NumberStepperProps) {
  const btn =
    'grid size-10 place-items-center rounded-md bg-muted text-foreground transition active:scale-95 disabled:opacity-30'
  return (
    <div className={cn('flex items-center gap-1', className)} role="group" aria-label={label}>
      <button
        type="button"
        className={btn}
        aria-label={`Decrease ${label}`}
        disabled={value - step < min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Minus className="size-4" />
      </button>
      <output className="min-w-16 text-center text-base font-bold" aria-live="polite">
        {format(value)}
      </output>
      <button
        type="button"
        className={btn}
        aria-label={`Increase ${label}`}
        disabled={value + step > max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}
