import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ChevronDown, Dumbbell, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ExercisePicker } from '@/features/exercises/exercise-picker'
import { useSettings } from '@/app/providers/settings'
import {
  addExercisesToWorkout,
  discardWorkout,
  finishWorkout,
  removeWorkoutExercise,
  renameWorkout,
  reorderWorkoutExercises,
  swapWorkoutExercise,
  toggleSetComplete,
} from '@/db/workouts'
import { clearRestTimer, getRestTimer, startRestTimer } from '@/db/rest-timer'
import { useLiveQuery } from 'dexie-react-hooks'
import { formatSetShort, nextSet, setLabels } from '@/lib/sets'
import { formatWeight } from '@/lib/units'
import { muscleGroup } from '@/lib/muscles'
import { nextInSuperset, restsAfter, supersetLabels } from '@/lib/supersets'
import { exerciseName } from '@/db/exercises'
import type { WorkoutSet } from '@/db/types'
import { useActiveWorkout } from '@/hooks/use-active-workout'
import { useNow } from '@/hooks/use-now'
import { useWakeLock } from '@/hooks/use-wake-lock'
import { haptics, unlockAudio } from '@/hooks/feedback'
import { formatDuration } from '@/lib/dates'
import { resolveRestSec } from '@/lib/rest'
import { compareSet } from '@/lib/compare'
import { livePR, prLabel } from '@/lib/prs'
import { PRBadge, TrendBadge } from '@/components/shared/set-badge'
import { ProgressionChip } from './progression-chip'
import { Art3D } from '@/components/shared/art-3d'
import { ExerciseCard } from './exercise-card'
import { RestTimerBar } from './rest-timer-bar'
import { ReorderSheet } from './reorder-sheet'
import {
  useHistoryBests,
  usePreviousSets,
  useWorkoutView,
  type WorkoutItem,
} from './use-workout-view'
import { deleteWithUndo } from '@/hooks/undo'
import { snapshotWorkout, snapshotWorkoutExercise } from '@/db/undo'

export default function ActiveWorkoutPage() {
  const active = useActiveWorkout()
  if (active === undefined) return null
  if (active === null) return <Navigate to="/train" replace />
  return <ActiveWorkout key={active.id} workoutId={active.id} />
}

type FinishPrompt = null | 'empty' | 'confirm'

function ActiveWorkout({ workoutId }: { workoutId: string }) {
  const navigate = useNavigate()
  const settings = useSettings()
  const view = useWorkoutView(workoutId)
  const exerciseIds = view?.items.map((i) => i.we.exerciseId) ?? []
  const previous = usePreviousSets(exerciseIds, view?.workout)
  const bests = useHistoryBests(exerciseIds, view?.workout)
  const now = useNow(1000)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [reorderOpen, setReorderOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [finishPrompt, setFinishPrompt] = useState<FinishPrompt>(null)
  const [swapping, setSwapping] = useState<WorkoutItem | null>(null)
  // Live, so edits made while resting show up in "Next:".
  const restTimer = useLiveQuery(getRestTimer, [])
  useWakeLock(true)

  if (!view) return null
  const { workout, items } = view
  const elapsed = (now.getTime() - Date.parse(workout.startedAt)) / 1000
  const allSets = items.flatMap((i) => i.sets)
  const doneSets = allSets.filter((s) => s.completed).length
  const untickedWithValues = allSets.filter((s) => !s.completed).length

  /** PR type for a ticked set, judged against history and earlier sets of this exercise today. */
  const prFor = (item: WorkoutItem, set: WorkoutSet) => {
    const b = bests?.get(item.we.exerciseId)
    if (!b) return null
    const earlier = item.sets.filter((s) => s.completed && s.id !== set.id && s.order < set.order)
    const pr = livePR(set, b, earlier)
    // With assistance, a bigger number is easier: only rep PRs make sense.
    return item.exercise?.loadType === 'assisted' && pr !== 'reps-at-weight' ? null : pr
  }

  const badgeFor =
    (item: WorkoutItem) => (set: WorkoutSet, _i: number, prev: WorkoutSet | null) => {
      if (!set.completed) return null
      const pr = prFor(item, set)
      if (pr) return <PRBadge label={pr === 'reps-at-weight' ? 'Rep PR' : 'PR'} />
      const cmp = compareSet(set, prev, settings.unit)
      // Only changes earn a badge; matching last time needs no comment.
      return cmp && cmp.trend !== 'same' ? <TrendBadge trend={cmp.trend} label={cmp.label} /> : null
    }

  const onToggleSet = async (item: WorkoutItem, set: WorkoutSet) => {
    unlockAudio()
    const completed = await toggleSetComplete(set.id)
    if (completed) {
      const pr = prFor(item, { ...set, completed: true, weightKg: set.weightKg ?? 0 })
      if (pr) {
        haptics.pr()
        toast(`${prLabel(pr)}: new personal record`, {
          icon: <Art3D name="trophy" className="size-6" />,
        })
      } else haptics.tick()
      const wes = items.map((i) => i.we)
      if (restsAfter(wes, item.we.id)) {
        // What comes next, with this set counted as ticked.
        const after = items.map((i) => ({
          id: i.we.id,
          supersetId: i.we.supersetId,
          sets: i.sets.map((x) => (x.id === set.id ? { ...x, completed: true } : x)),
          item: i,
        }))
        const next = nextSet(after, item.we.id)
        await startRestTimer(
          resolveRestSec(item.we.restSec, item.exercise?.defaultRestSec, settings.defaultRestSec),
          item.we.id,
          next ? nextLabel(next.item.item, next.set) : undefined,
        )
        // Last set of this exercise: bring the next one up.
        // Wait for the finished card to fold first, or the scroll overshoots.
        if (next && next.item.id !== item.we.id && !item.we.supersetId)
          setTimeout(() => scrollToExercise(next.item.id), 250)
      } else {
        // Superset: straight on to the next exercise, rest after the round.
        const next = nextInSuperset(wes, item.we.id)
        if (next) scrollToExercise(next.id)
      }
    }
  }
  const supersetLabelMap = supersetLabels(items.map((i) => i.we))
  const nextLabel = (i: WorkoutItem, s: WorkoutSet) => {
    const label = setLabels(i.sets)[i.sets.indexOf(s)] ?? ''
    const values =
      s.reps !== null || s.durationSec != null || s.distanceM != null
        ? ` · ${formatSetShort(s, (kg) => formatWeight(kg, settings.unit), settings.unit)}`
        : ''
    return `${exerciseName(i.exercise)} · ${s.type === 'warmup' ? 'warm-up' : `set ${label}`}${values}`
  }
  const upNext = restTimer
    ? nextSet(
        items.map((i) => ({ id: i.we.id, supersetId: i.we.supersetId, sets: i.sets, item: i })),
        restTimer.workoutExerciseId,
      )
    : null

  const finish = async () => {
    const res = await finishWorkout(workoutId)
    if (!res.ok) return
    await clearRestTimer()
    navigate(`/summary/${workoutId}`, { replace: true })
  }

  return (
    <div className="-mt-[env(safe-area-inset-top)] pb-32">
      <header className="sticky top-0 z-30 -mx-[env(safe-area-inset-left)] border-b bg-background/90 pt-safe backdrop-blur-xl">
        <div className="flex items-center gap-1 px-2 py-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Minimise workout"
            onClick={() => navigate('/train')}
          >
            <ChevronDown className="size-6" />
          </Button>
          <div className="min-w-0 flex-1">
            <input
              aria-label="Workout name"
              defaultValue={workout.name}
              key={workout.name}
              onBlur={(e) => {
                if (e.target.value.trim() !== workout.name)
                  void renameWorkout(workoutId, e.target.value)
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className="w-full truncate rounded-sm bg-transparent text-[17px] font-bold focus:bg-muted focus:outline-none"
            />
            <p className="font-mono text-sm text-muted-foreground" aria-label="Elapsed time">
              {formatDuration(elapsed)}
              <span className="font-sans"> · {doneSets} sets done</span>
            </p>
          </div>
          <Button
            onClick={() => setFinishPrompt(doneSets === 0 ? 'empty' : 'confirm')}
            // Lime once everything is ticked; until then it shouldn't outshine the sets.
            variant={doneSets > 0 && untickedWithValues === 0 ? 'primary' : 'secondary'}
            className="px-5"
          >
            Finish
          </Button>
        </div>
      </header>

      <div className="space-y-3 px-3 pt-3">
        {items.length === 0 && (
          <EmptyState
            icon={Dumbbell}
            title="Empty bar"
            body="Add your first exercise and get moving."
            action={
              <Button onClick={() => setPickerOpen(true)}>
                <Plus /> Add exercise
              </Button>
            }
          />
        )}
        {items.map((item, index) => (
          <div key={item.we.id} id={`we-${item.we.id}`} className="scroll-mt-20">
            <ExerciseCard
              item={item}
              superset={
                item.we.supersetId && supersetLabelMap.has(item.we.supersetId)
                  ? supersetStyle(supersetLabelMap.get(item.we.supersetId)!)
                  : undefined
              }
              onSwap={() => setSwapping(item)}
              canSupersetNext={
                index < items.length - 1 &&
                (!item.we.supersetId || items[index + 1]!.we.supersetId !== item.we.supersetId)
              }
              previous={previous?.get(item.we.exerciseId) ?? []}
              onToggleSet={onToggleSet}
              onReorder={() => setReorderOpen(true)}
              onRemove={() =>
                void deleteWithUndo(
                  `${exerciseName(item.exercise)} removed`,
                  () => snapshotWorkoutExercise(item.we.id),
                  () => removeWorkoutExercise(item.we.id),
                )
              }
              badgeFor={badgeFor(item)}
              hint={(step) =>
                item.we.repRangeMax ? (
                  <ProgressionChip
                    previous={previous?.get(item.we.exerciseId) ?? []}
                    repRangeMax={item.we.repRangeMax}
                    sets={item.sets}
                    step={step}
                  />
                ) : null
              }
            />
          </div>
        ))}
        {items.length > 0 && (
          <Button
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={() => setPickerOpen(true)}
          >
            <Plus /> Add exercise
          </Button>
        )}
        <Button variant="danger-ghost" className="w-full" onClick={() => setDiscardOpen(true)}>
          <Trash2 /> Discard workout
        </Button>
      </div>

      <RestTimerBar next={upNext ? nextLabel(upNext.item.item, upNext.set) : undefined} />

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        existingIds={items.map((i) => i.we.exerciseId)}
        onAdd={(ids) => void addExercisesToWorkout(workoutId, ids)}
      />
      <ExercisePicker
        open={!!swapping}
        onOpenChange={(o) => !o && setSwapping(null)}
        title={swapping ? `Swap ${exerciseName(swapping.exercise)}` : 'Swap exercise'}
        single
        initialGroup={swapping?.exercise ? muscleGroup(swapping.exercise.primaryMuscle) : null}
        existingIds={items.map((i) => i.we.exerciseId)}
        onAdd={([id]) => {
          if (!swapping || !id) return
          const from = exerciseName(swapping.exercise)
          void swapWorkoutExercise(swapping.we.id, id).then((ok) =>
            ok ? toast(`Swapped ${from}`) : toast('Untick its sets first'),
          )
        }}
      />
      <ReorderSheet
        open={reorderOpen}
        onOpenChange={setReorderOpen}
        entries={items.map((i) => ({ id: i.we.id, name: exerciseName(i.exercise) }))}
        onSave={(ids) => void reorderWorkoutExercises(workoutId, ids)}
      />
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this workout?"
        description="Everything logged in this session will be deleted."
        confirmLabel="Discard"
        destructive
        onConfirm={async () => {
          await clearRestTimer()
          await deleteWithUndo(
            'Workout discarded',
            () => snapshotWorkout(workoutId),
            () => discardWorkout(workoutId),
          )
          navigate('/train', { replace: true })
        }}
      />
      <ConfirmDialog
        open={finishPrompt === 'confirm'}
        onOpenChange={(o) => !o && setFinishPrompt(null)}
        title="Finish workout?"
        description={
          untickedWithValues > 0
            ? `${untickedWithValues} unticked set${untickedWithValues === 1 ? '' : 's'} will be left out.`
            : `${doneSets} sets in ${formatDuration(elapsed)}.`
        }
        confirmLabel="Finish"
        cancelLabel="Keep going"
        onConfirm={finish}
      />
      <ConfirmDialog
        open={finishPrompt === 'empty'}
        onOpenChange={(o) => !o && setFinishPrompt(null)}
        title="Nothing logged yet"
        description="Tick at least one set to save this workout, or discard it."
        confirmLabel="Discard"
        cancelLabel="Keep going"
        destructive
        onConfirm={async () => {
          await clearRestTimer()
          await discardWorkout(workoutId)
          navigate('/train', { replace: true })
        }}
      />
    </div>
  )
}

function scrollToExercise(workoutExerciseId: string) {
  document.getElementById(`we-${workoutExerciseId}`)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}

const SUPERSET_COLOURS = ['#38bdf8', '#a78bfa', '#f472b6', '#2dd4bf']

function supersetStyle(label: string): { label: string; color: string } {
  const i = label.charCodeAt(0) - 65
  return { label, color: SUPERSET_COLOURS[i % SUPERSET_COLOURS.length]! }
}
