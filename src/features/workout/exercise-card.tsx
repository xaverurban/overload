import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowUpDown,
  Flame,
  Info,
  MoreHorizontal,
  NotebookPen,
  Pin,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react'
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
import { addSet, updateWorkoutExercise } from '@/db/workouts'
import { exerciseName, updateExercise } from '@/db/exercises'
import { db } from '@/db/db'
import { useGuide } from '@/app/providers/guide'
import type { WorkoutSet } from '@/db/types'
import { useSettings } from '@/app/providers/settings'
import { formatDuration } from '@/lib/dates'
import { matchPrevious, setLabels } from '@/lib/sets'
import { resolveRestSec } from '@/lib/rest'
import { muscleLabel } from '@/lib/muscles'
import { stepperIncrement } from '@/lib/units'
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
  /** Optional chip under the header (progression hint). */
  hint?: React.ReactNode
}

export function ExerciseCard({
  item,
  previous,
  onToggleSet,
  onReorder,
  onRemove,
  badgeFor,
  hint,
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
  const weightStep = stepperIncrement(settings.kgIncrement, settings.unit)
  const repPlaceholder =
    we.repRangeMin && we.repRangeMax
      ? we.repRangeMin === we.repRangeMax
        ? String(we.repRangeMin)
        : `${we.repRangeMin}–${we.repRangeMax}`
      : undefined
  const done = sets.filter((s) => s.completed).length
  const { openGuide } = useGuide()
  const pinned = useLiveQuery(
    async () => (exercise ? ((await db.exerciseNotes.get(exercise.id))?.note ?? '') : ''),
    [exercise?.id],
  )

  return (
    <section className="rounded-lg border bg-card" aria-label={name}>
      <header className="flex items-start gap-2 px-4 pt-3 pb-1">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] leading-snug font-bold text-accent-ink">{name}</h2>
          <p className="text-xs text-muted-foreground">
            {exercise ? muscleLabel(exercise.primaryMuscle) : ''}
            {repPlaceholder && ` · ${repPlaceholder} reps`} · Rest {formatDuration(rest)} · {done}/
            {sets.length} done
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
            <DropdownMenuItem onSelect={() => void addSet(we.id, 'warmup')}>
              <Flame /> Add warm-up set
            </DropdownMenuItem>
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

      {hint && <div className="px-4 pt-1">{hint}</div>}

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
          className={`${SET_GRID(settings.showRir)} px-1 pb-1 text-[11px] font-bold tracking-wide text-muted-foreground uppercase`}
          aria-hidden
        >
          <span className="text-center">Set</span>
          <span className="px-1">Previous</span>
          <span className="text-center">{settings.unit}</span>
          <span className="text-center">Reps</span>
          {settings.showRir && <span className="text-center">RIR</span>}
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
              showRir={settings.showRir}
              repPlaceholder={repPlaceholder}
              exerciseName={name}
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
