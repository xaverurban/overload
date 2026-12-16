import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Replace,
  Flame,
  Info,
  Link2,
  MoreHorizontal,
  NotebookPen,
  Pin,
  Plus,
  Scale,
  Timer,
  Trash2,
  Unlink,
} from 'lucide-react'
import { loadColumnLabel } from '@/lib/load'
import { toast } from 'sonner'
import { DEFAULT_WARMUP, warmupSets } from '@/lib/warmups'
import { defaultBar, DEFAULT_PLATES, PLATE_EQUIPMENT } from '@/lib/plates'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { NumberStepper } from '@/components/shared/number-stepper'
import {
  addSet,
  updateWorkoutExercise,
  leaveSuperset,
  supersetWithNext,
  setWarmups,
} from '@/db/workouts'
import { exerciseName, updateExercise } from '@/db/exercises'
import { db } from '@/db/db'
import { useGuide } from '@/app/providers/guide'
import type { WorkoutSet } from '@/db/types'
import { useSettings } from '@/app/providers/settings'
import { formatDuration } from '@/lib/dates'
import { formatSetShort, matchPrevious, setLabels } from '@/lib/sets'
import { hasWeight, targetLabel, trackFields } from '@/lib/track'
import { bestSet } from '@/lib/calc'
import { resolveRestSec } from '@/lib/rest'
import { muscleLabel } from '@/lib/muscles'
import { formatWeight, kgToUnit, STEP_CHOICES, unitToKg } from '@/lib/units'
import { setWeightStep } from '@/db/exercise-notes'
import { useExerciseStep } from './use-exercise-step'
import { SET_GRID, SetRow } from './set-row'
import type { WorkoutItem } from './use-workout-view'

interface ExerciseCardProps {
  item: WorkoutItem
  previous: WorkoutSet[]
  onToggleSet: (item: WorkoutItem, set: WorkoutSet) => void
  onReorder: () => void
  onRemove: () => void
  /** Badge shown on a ticked set (comparison with last time, or PR). */
  badgeFor?: (set: WorkoutSet, index: number, previous: WorkoutSet | null) => React.ReactNode
  /** Optional chip under the header (progression hint); gets the weight step in display unit. */
  hint?: (step: number) => React.ReactNode
  /** Set when this exercise is part of a superset. */
  superset?: { label: string; color: string }
  /** Whether there is an exercise after this one to superset with. */
  canSupersetNext?: boolean
  /** Swap for another exercise (offered until a set is ticked). */
  onSwap?: () => void
}

export function ExerciseCard({
  item,
  previous,
  onToggleSet,
  onReorder,
  onRemove,
  badgeFor,
  hint,
  superset,
  canSupersetNext,
  onSwap,
}: ExerciseCardProps) {
  const settings = useSettings()
  const { we, exercise, sets } = item
  const name = exerciseName(exercise)
  const [showNotes, setShowNotes] = useState(we.notes.length > 0)
  const [notes, setNotes] = useState(we.notes)
  const [restOpen, setRestOpen] = useState(false)
  const rest = resolveRestSec(we.restSec, exercise?.defaultRestSec, settings.defaultRestSec)
  const [restDraft, setRestDraft] = useState(rest)
  const labels = setLabels(sets)
  const prevMatched = matchPrevious(sets, previous)
  const weightStep = useExerciseStep(exercise)
  const [stepOpen, setStepOpen] = useState(false)
  const repPlaceholder =
    we.repRangeMin && we.repRangeMax
      ? we.repRangeMin === we.repRangeMax
        ? String(we.repRangeMin)
        : `${we.repRangeMin}–${we.repRangeMax}`
      : undefined
  const track = exercise?.trackType ?? 'reps'
  const showRir = settings.showRir && track === 'reps'
  const columns = trackFields(track, settings.unit)
  const target = targetLabel(track, we.repRangeMin, we.repRangeMax)
  const done = sets.filter((s) => s.completed).length
  const allDone = sets.length > 0 && done === sets.length
  // Tap the title to fold a card to one line (or open it again). Untouched, a card folds by
  // itself once every set is ticked, so the screen shows what's left.
  const [foldOverride, setFoldOverride] = useState<boolean | null>(null)
  const folded = foldOverride ?? allDone
  const { openGuide } = useGuide()

  /** Warm-ups from the first working weight, using the steps set in Settings. */
  const generateWarmups = async () => {
    const first = sets.find((s) => s.type !== 'warmup' && (s.weightKg ?? 0) > 0)
    if (!first?.weightKg) {
      toast('Enter your first working weight, then generate warm-ups.')
      return
    }
    const unit = settings.unit
    const equipment = exercise?.equipment
    const bar = PLATE_EQUIPMENT.has(equipment ?? '')
      ? defaultBar(equipment, unit, settings.plateBar ?? DEFAULT_PLATES[unit].bar)
      : 0
    const list = warmupSets(
      kgToUnit(first.weightKg, unit),
      settings.warmupSteps ?? DEFAULT_WARMUP,
      {
        barKg: bar,
        stepKg: weightStep,
      },
    ).map((w) => ({ weightKg: unitToKg(w.weightKg, unit), reps: w.reps }))
    if (list.length === 0) {
      toast('That weight is light enough to skip warm-ups.')
      return
    }
    await setWarmups(we.id, list)
    toast(`${list.length} warm-up set${list.length === 1 ? '' : 's'} added`)
  }
  const pinned = useLiveQuery(
    async () => (exercise ? ((await db.exerciseNotes.get(exercise.id))?.note ?? '') : ''),
    [exercise?.id],
  )

  if (folded) {
    const best = bestSet(sets.filter((s) => s.completed))
    const fmtBest = best
      ? `best ${formatSetShort(best, (kg) => formatWeight(kg, settings.unit), settings.unit)}`
      : null
    return (
      <section
        className="rounded-lg border bg-card"
        aria-label={superset ? `${name}, superset ${superset.label}` : name}
        style={superset ? { borderLeft: `4px solid ${superset.color}` } : undefined}
      >
        <h2>
          <button
            type="button"
            onClick={() => setFoldOverride(false)}
            aria-expanded={false}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left select-none"
          >
            {allDone ? (
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                <Check className="size-4" strokeWidth={3} aria-hidden />
              </span>
            ) : (
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
                {done}/{sets.length}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{name}</span>
              <span className="block text-xs font-normal text-muted-foreground">
                {allDone
                  ? `${sets.length} set${sets.length === 1 ? '' : 's'}${fmtBest ? ` · ${fmtBest}` : ''}`
                  : `${done}/${sets.length} done${fmtBest ? ` · ${fmtBest}` : target ? ` · ${target}` : ''}`}
              </span>
            </span>
            <ChevronDown className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">Show sets</span>
          </button>
        </h2>
      </section>
    )
  }

  return (
    <section
      className="rounded-lg border bg-card"
      aria-label={superset ? `${name}, superset ${superset.label}` : name}
      style={superset ? { borderLeft: `4px solid ${superset.color}` } : undefined}
    >
      <header className="flex items-start gap-2 px-4 pt-3 pb-1">
        <div className="min-w-0 flex-1 select-none">
          <h2 className="text-[17px] leading-snug font-bold">
            <button
              type="button"
              onClick={() => setFoldOverride(true)}
              aria-expanded={true}
              aria-label={`${name}, hide sets`}
              className="-my-2 flex min-h-11 w-full items-center gap-1.5 py-2 text-left"
            >
              <span className="min-w-0">{name}</span>
              <ChevronUp className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </h2>
          {superset && (
            <span
              className="mb-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold text-background"
              style={{ backgroundColor: superset.color }}
            >
              Superset {superset.label}
            </span>
          )}
          <p className="text-xs text-muted-foreground">
            {exercise ? muscleLabel(exercise.primaryMuscle) : ''}
            {target && ` · ${target}`} · Rest {formatDuration(rest)} · {done}/{sets.length} done
          </p>
        </div>
        {exercise && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`How to do ${name}`}
            onClick={() => openGuide(exercise.id)}
          >
            <Info />
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-2" aria-label={`${name} options`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setShowNotes(true)}>
              <NotebookPen /> {we.notes ? 'Edit note for today' : 'Note for today'}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                setRestDraft(rest)
                setRestOpen(true)
              }}
            >
              <Timer /> Rest time
            </DropdownMenuItem>
            {exercise && exercise.loadType !== 'bodyweight' && hasWeight(track) && (
              <DropdownMenuItem onSelect={() => setStepOpen(true)}>
                <Scale /> Weight step · {weightStep} {settings.unit}
              </DropdownMenuItem>
            )}
            {track === 'reps' && (
              <DropdownMenuItem onSelect={() => void generateWarmups()}>
                <Flame /> Generate warm-ups
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void addSet(we.id, 'warmup')}>
              <Plus /> Add one warm-up set
            </DropdownMenuItem>
            {canSupersetNext && (
              <DropdownMenuItem onSelect={() => void supersetWithNext(we.id)}>
                <Link2 /> Superset with next
              </DropdownMenuItem>
            )}
            {we.supersetId && (
              <DropdownMenuItem onSelect={() => void leaveSuperset(we.id)}>
                <Unlink /> Remove from superset
              </DropdownMenuItem>
            )}
            {onSwap && done === 0 && (
              <DropdownMenuItem onSelect={onSwap}>
                <Replace /> Swap exercise
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onReorder}>
              <ArrowUpDown /> Reorder exercises
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={onRemove}>
              <Trash2 /> Remove exercise
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {pinned && (
        <button
          type="button"
          onClick={() => exercise && openGuide(exercise.id)}
          className="mx-4 mt-1.5 flex w-[calc(100%-2rem)] items-start gap-2 rounded-md bg-muted px-3 py-2 text-left text-sm"
        >
          <Pin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="sr-only">Pinned note: </span>
            {pinned}
          </span>
        </button>
      )}

      {hint?.(weightStep) && <div className="px-4 pt-1">{hint(weightStep)}</div>}

      {showNotes && (
        <div className="px-4 pt-2">
          <Textarea
            aria-label={`Notes for ${name}`}
            placeholder="Seat height, grip, cues…"
            className="min-h-12 text-sm"
            rows={2}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              void updateWorkoutExercise(we.id, { notes: e.target.value })
            }}
          />
        </div>
      )}

      <div className="px-2 pt-2 pb-2">
        <div
          className={`${SET_GRID(showRir)} px-1 pb-1 text-[11px] font-bold tracking-wide text-muted-foreground uppercase`}
          aria-hidden
        >
          <span className="text-center">Set</span>
          <span className="px-1">Previous</span>
          {hasWeight(track) && (
            <span className="text-center">
              {loadColumnLabel(exercise?.loadType, settings.unit)}
            </span>
          )}
          {columns.map((c) => (
            <span key={c.key} className="text-center">
              {c.header}
            </span>
          ))}
          {showRir && <span className="text-center">RIR</span>}
          <span className="text-center">✓</span>
        </div>
        <div className="space-y-1">
          {sets.map((s, i) => (
            <SetRow
              key={s.id}
              set={s}
              label={labels[i]!}
              previous={prevMatched[i] ?? null}
              unit={settings.unit}
              weightStep={weightStep}
              showRir={showRir}
              track={track}
              repPlaceholder={repPlaceholder}
              exerciseName={name}
              equipment={exercise?.equipment}
              onToggle={(set) => onToggleSet(item, set)}
              badge={badgeFor?.(s, i, prevMatched[i] ?? null)}
            />
          ))}
        </div>
        <Button
          variant="ghost"
          className="mt-1 w-full text-muted-foreground"
          onClick={() => void addSet(we.id)}
        >
          <Plus /> Add set
        </Button>
      </div>

      {exercise && (
        <Dialog open={stepOpen} onOpenChange={setStepOpen}>
          <DialogContent>
            <DialogTitle>Weight step</DialogTitle>
            <DialogDescription>
              How much {name} goes up at a time: used by the − and + buttons and by the “try a
              heavier weight” hint.
            </DialogDescription>
            <div className="grid grid-cols-3 gap-2">
              {STEP_CHOICES[settings.unit].map((v) => (
                <Button
                  key={v}
                  variant={v === weightStep ? 'primary' : 'secondary'}
                  aria-pressed={v === weightStep}
                  onClick={async () => {
                    await setWeightStep(exercise.id, { value: v, unit: settings.unit })
                    setStepOpen(false)
                  }}
                >
                  {v} {settings.unit}
                </Button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={restOpen} onOpenChange={setRestOpen}>
        <DialogContent>
          <DialogTitle>Rest time</DialogTitle>
          <DialogDescription>For {name}, from now on.</DialogDescription>
          <NumberStepper
            label="rest time"
            value={restDraft}
            step={15}
            min={0}
            max={600}
            format={formatDuration}
            onChange={setRestDraft}
            className="justify-center py-2"
          />
          <Button
            onClick={async () => {
              await updateWorkoutExercise(we.id, { restSec: restDraft })
              if (exercise) await updateExercise(exercise.id, { defaultRestSec: restDraft })
              setRestOpen(false)
            }}
          >
            Save
          </Button>
        </DialogContent>
      </Dialog>
    </section>
  )
}
