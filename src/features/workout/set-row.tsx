import { useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { removeSet, updateSet, type SetPatch } from '@/db/workouts'
import type { SetType, WorkoutSet } from '@/db/types'
import { cn } from '@/lib/cn'
import { SET_TYPE_LABEL, formatSetShort } from '@/lib/sets'
import { formatWeight, kgToUnit, parseDecimal, stepValue, unitToKg, type Unit } from '@/lib/units'

type Field = 'kg' | 'reps' | 'rir'

export interface SetRowProps {
  set: WorkoutSet
  label: string
  previous: WorkoutSet | null
  unit: Unit
  /** Weight stepper size in the display unit. */
  weightStep: number
  showRir: boolean
  repPlaceholder?: string
  exerciseName: string
  onToggle: (set: WorkoutSet) => void
  /** Small badge shown after ticking (e.g. "+2.5 kg", "PR"). */
  badge?: React.ReactNode
}

export const SET_GRID = (showRir: boolean) =>
  cn(
    'grid items-center gap-1.5',
    showRir
      ? 'grid-cols-[2.25rem_minmax(0,1fr)_4rem_3.25rem_2.75rem_2.75rem]'
      : 'grid-cols-[2.25rem_minmax(0,1fr)_4.5rem_3.5rem_2.75rem]',
  )

const TYPE_STYLE: Record<SetType, string> = {
  warmup: 'text-amber-500',
  working: 'text-foreground',
  drop: 'text-sky-400',
  failure: 'text-down',
}

/**
 * One set: [type/number] [previous] [weight] [reps] [rir?] [✓].
 * Values pre-filled from last time render muted until edited or ticked, so a set the user
 * repeats exactly is logged with a single tap on ✓. While a field is focused, a −/+ bar
 * appears under the row (buttons don't steal focus, so the keypad stays open).
 */
export function SetRow({
  set,
  label,
  previous,
  unit,
  weightStep,
  showRir,
  repPlaceholder,
  exerciseName,
  onToggle,
  badge,
}: SetRowProps) {
  const reduce = useReducedMotion()
  const [focused, setFocused] = useState<Field | null>(null)
  const [shake, setShake] = useState(0)
  const repsRef = useRef<HTMLInputElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const muted = set.prefilled && !set.completed
  const fmt = (kg: number) => formatWeight(kg, unit)

  const save = (patch: SetPatch) => void updateSet(set.id, patch)

  const stepWeight = (dir: 1 | -1) => {
    const current = set.weightKg === null ? 0 : kgToUnit(set.weightKg, unit)
    save({ weightKg: unitToKg(stepValue(current, weightStep, dir), unit) })
  }
  const stepReps = (dir: 1 | -1) => save({ reps: Math.max(0, (set.reps ?? 0) + dir) })
  const stepRir = (dir: 1 | -1) => save({ rir: Math.min(5, Math.max(0, (set.rir ?? 2) + dir)) })

  const tick = () => {
    if (!set.completed && (set.reps === null || set.reps <= 0)) {
      setShake((n) => n + 1)
      repsRef.current?.focus()
      return
    }
    onToggle(set)
  }

  return (
    <div
      ref={rowRef}
      onFocus={(e) => {
        const f = (e.target as HTMLElement).dataset.field as Field | undefined
        if (f) setFocused(f)
      }}
      onBlur={(e) => {
        if (!rowRef.current?.contains(e.relatedTarget as Node | null)) setFocused(null)
      }}
      className={cn(
        'rounded-md transition-colors duration-200',
        set.completed && 'bg-accent/12 dark:bg-accent/10',
      )}
    >
      <div className={cn(SET_GRID(showRir), 'min-h-12 px-1 py-1')}>
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              'grid h-9 w-9 place-items-center rounded-md text-sm font-bold hover:bg-muted',
              TYPE_STYLE[set.type],
            )}
            aria-label={`Set ${label}, ${SET_TYPE_LABEL[set.type]}. Change set type`}
          >
            {label}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Set type</DropdownMenuLabel>
            {(Object.keys(SET_TYPE_LABEL) as SetType[]).map((t) => (
              <DropdownMenuItem
                key={t}
                onSelect={() => save({ type: t })}
                className={cn(set.type === t && 'font-bold')}
              >
                <span className={cn('w-4 text-center font-bold', TYPE_STYLE[t])}>
                  {t === 'warmup' ? 'W' : t === 'drop' ? 'D' : t === 'failure' ? 'F' : '#'}
                </span>
                {SET_TYPE_LABEL[t]}
                {set.type === t && <Check className="ml-auto" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={() => void removeSet(set.id)}>
              <Trash2 /> Delete set
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          className="truncate rounded-sm px-1 text-left text-[13px] text-muted-foreground disabled:cursor-default"
          disabled={!previous || set.completed}
          aria-label={
            previous ? `Previous: ${formatSetShort(previous, fmt)}. Tap to copy` : 'No previous set'
          }
          onClick={() =>
            previous &&
            save({ weightKg: previous.weightKg, reps: previous.reps, rir: previous.rir })
          }
        >
          {formatSetShort(previous, fmt)}
        </button>

        <NumberField
          field="kg"
          value={set.weightKg === null ? null : kgToUnit(set.weightKg, unit)}
          display={(v) => String(Math.round(v * 100) / 100)}
          decimal
          muted={muted}
          completed={set.completed}
          placeholder={previous?.weightKg != null ? fmt(previous.weightKg) : unit}
          label={`Weight in ${unit}, set ${label}, ${exerciseName}`}
          onCommit={(v) => save({ weightKg: v === null ? null : unitToKg(v, unit) })}
        />
        <motion.div
          key={shake}
          animate={shake && !reduce ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
          transition={{ duration: 0.3 }}
        >
          <NumberField
            ref={repsRef}
            field="reps"
            value={set.reps}
            muted={muted}
            completed={set.completed}
            placeholder={repPlaceholder ?? previous?.reps?.toString() ?? 'reps'}
            label={`Reps, set ${label}, ${exerciseName}`}
            onCommit={(v) => save({ reps: v === null ? null : Math.round(v) })}
          />
        </motion.div>
        {showRir && (
          <NumberField
            field="rir"
            value={set.rir ?? null}
            muted={muted}
            completed={set.completed}
            placeholder="–"
            label={`Reps in reserve, set ${label}, ${exerciseName}`}
            onCommit={(v) => save({ rir: v === null ? null : Math.min(5, Math.round(v)) })}
          />
        )}

        <div className="relative">
          <button
            type="button"
            onClick={tick}
            aria-pressed={set.completed}
            aria-label={`${set.completed ? 'Untick' : 'Complete'} set ${label}`}
            className={cn(
              'grid size-11 place-items-center rounded-md transition-colors duration-150',
              set.completed
                ? 'bg-accent text-accent-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            <motion.span
              key={String(set.completed)}
              initial={set.completed && !reduce ? { scale: 0.4, rotate: -20 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 20 }}
            >
              <Check className="size-5" strokeWidth={3} />
            </motion.span>
          </button>
          <AnimatePresence>
            {set.completed && badge && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 4, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute -top-2 right-[calc(100%-0.5rem)] z-10 whitespace-nowrap"
              >
                {badge}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {focused && (
        <div className="flex justify-end gap-2 px-1 pb-2" aria-label="Adjust value">
          <StepButton
            label={`Decrease ${focused === 'kg' ? 'weight' : focused}`}
            onStep={() =>
              focused === 'kg' ? stepWeight(-1) : focused === 'reps' ? stepReps(-1) : stepRir(-1)
            }
          >
            <Minus className="size-4" />
            {focused === 'kg' ? weightStep : 1}
          </StepButton>
          <StepButton
            label={`Increase ${focused === 'kg' ? 'weight' : focused}`}
            onStep={() =>
              focused === 'kg' ? stepWeight(1) : focused === 'reps' ? stepReps(1) : stepRir(1)
            }
          >
            <Plus className="size-4" />
            {focused === 'kg' ? weightStep : 1}
          </StepButton>
        </div>
      )}
    </div>
  )
}

function StepButton({
  label,
  onStep,
  children,
}: {
  label: string
  onStep: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // Keep focus (and the on-screen keypad) on the input.
      onPointerDown={(e) => e.preventDefault()}
      onClick={onStep}
      className="flex h-10 min-w-20 items-center justify-center gap-1 rounded-md bg-muted px-3 text-sm font-bold active:scale-95"
    >
      {children}
    </button>
  )
}

interface NumberFieldProps {
  field: Field
  value: number | null
  display?: (v: number) => string
  decimal?: boolean
  muted?: boolean
  completed?: boolean
  placeholder?: string
  label: string
  onCommit: (value: number | null) => void
  ref?: React.Ref<HTMLInputElement>
}

/**
 * Text input with a numeric keypad. While focused it edits a local draft (so "62." can be
 * typed); every valid keystroke is saved immediately, so nothing is lost on refresh.
 */
export function NumberField({
  field,
  value,
  display = String,
  decimal,
  muted,
  completed,
  placeholder,
  label,
  onCommit,
  ref,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value === null ? '' : display(value))
  return (
    <input
      ref={ref}
      data-field={field}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      value={shown}
      placeholder={placeholder}
      onFocus={(e) => {
        setDraft(value === null ? '' : display(value))
        requestAnimationFrame(() => e.target.select())
      }}
      onChange={(e) => {
        const raw = e.target.value
        if (!/^\d*[.,]?\d*$/.test(raw)) return
        setDraft(raw)
        const parsed = parseDecimal(raw)
        if (raw === '' || parsed !== null) onCommit(parsed)
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
      className={cn(
        'h-10 w-full min-w-0 rounded-md border border-transparent bg-muted px-1 text-center text-[17px] font-semibold transition-colors placeholder:font-normal placeholder:text-muted-foreground/50 focus:border-ring focus:bg-card focus:outline-none',
        muted && draft === null && 'text-muted-foreground',
        completed && 'bg-transparent',
      )}
    />
  )
}
