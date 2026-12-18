import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronRight,
  Copy,
  Dumbbell,
  LayoutList,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { ProgressRing } from '@/components/shared/progress-ring'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { deleteTemplate, duplicateTemplate } from '@/db/templates'
import { needsOnboarding } from '@/db/onboarding'
import type { Exercise, Template } from '@/db/types'
import { useActiveWorkout } from '@/hooks/use-active-workout'
import { unlockAudio } from '@/hooks/feedback'
import { greeting } from '@/lib/greeting'
import { relativeDay } from '@/lib/dates'
import { daysSinceLast, weeklyStreak, workoutsThisWeek } from '@/lib/streaks'
import { daySeed, motivationLine } from '@/lib/motivation'
import { upNextTemplate } from '@/lib/up-next'
import { reviewYears, reviewYearToShow } from '@/lib/year-review'
import { BackupNudge } from './backup-nudge'
import { MuscleTile } from '@/components/shared/muscle-tile'
import { Art3D } from '@/components/shared/art-3d'
import { RecoveryCard } from '@/features/recovery/recovery-card'

// Only loaded when opened, to keep the first screen light.
const StarterPlanSheet = lazy(() => import('@/features/templates/starter-plans'))

export default function TrainHome() {
  const settings = useSettings()
  const navigate = useNavigate()
  const active = useActiveWorkout()
  const templates = useLiveQuery(
    async () =>
      (await db.templates.toArray()).sort(
        (a, b) =>
          (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '') || a.name.localeCompare(b.name),
      ),
    [],
  )
  const exercises = useLiveQuery(
    async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])),
    [],
  )
  const lastWorkout = useLiveQuery(
    async () =>
      (await db.workouts.where('status').equals('done').sortBy('startedAt')).at(-1) ?? null,
    [],
  )
  const doneStarts = useLiveQuery(
    async () =>
      (await db.workouts.where('status').equals('done').toArray()).map((w) => w.startedAt),
    [],
  )
  const [pendingStart, setPendingStart] = useState<{
    templateId?: string
    fromWorkoutId?: string
  } | null>(null)
  const [toDelete, setToDelete] = useState<Template | null>(null)
  const [plansOpen, setPlansOpen] = useState(false)

  // First launch: a short welcome before the first workout.
  useEffect(() => {
    let live = true
    void needsOnboarding().then((n) => live && n && navigate('/welcome', { replace: true }))
    return () => {
      live = false
    }
  }, [navigate])

  const now = new Date()
  const thisWeek = workoutsThisWeek(doneStarts ?? [], now, settings.weekStartsOn)
  const streak = weeklyStreak(
    doneStarts ?? [],
    settings.weeklyWorkoutGoal,
    now,
    settings.weekStartsOn,
  )
  const goal = settings.weeklyWorkoutGoal
  const line =
    doneStarts &&
    motivationLine(
      {
        totalWorkouts: doneStarts.length,
        thisWeek,
        weeklyGoal: goal,
        streak,
        daysSinceLast: daysSinceLast(doneStarts, now),
        hour: now.getHours(),
      },
      daySeed(now),
    )

  const upNext = active ? null : upNextTemplate(templates ?? [], now)
  // December and January: the year's review, once there's enough to show.
  const shownYear = reviewYearToShow(now)
  const reviewYear =
    shownYear !== null && reviewYears(doneStarts ?? []).includes(shownYear) ? shownYear : null

  const begin = async (templateId?: string, fromWorkoutId?: string) => {
    unlockAudio()
    if (active) {
      setPendingStart({ templateId, fromWorkoutId })
      return
    }
    // Loaded on tap, so the workout code stays off the first screen.
    const { startFromWorkout, startWorkout } = await import('@/db/workouts')
    if (fromWorkoutId) await startFromWorkout(fromWorkoutId)
    else await startWorkout({ templateId })
    navigate('/workout')
  }

  return (
    <>
      <PageHeader subtitle={greeting(now)} title="Train" />
      <div className="space-y-6 px-4">
        {/* Space is reserved before data loads so the cards below don't jump. */}
        <p className="-mt-2 -mb-3 min-h-[2lh] text-[15px] leading-snug font-medium text-muted-foreground">
          {line}
        </p>
        {reviewYear && (
          <Link
            to={`/review/${reviewYear}`}
            className="flex items-center gap-3 rounded-lg border border-accent/40 bg-accent/10 p-4"
          >
            <Sparkles className="size-6 shrink-0 text-accent-ink" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Your {reviewYear} in review</span>
              <span className="block text-sm text-muted-foreground">
                Workouts, PRs and your biggest month
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        )}
        {upNext && (
          <UpNextCard
            template={upNext}
            exerciseNames={upNextNames(upNext, exercises)}
            muscles={musclesOf(upNext, exercises)}
            onStart={() => begin(upNext.id)}
          />
        )}
        <section
          aria-label="This week"
          className="flex items-center gap-4 rounded-lg border bg-card p-4"
        >
          <ProgressRing
            value={thisWeek}
            max={goal}
            label={`${thisWeek} of ${goal} workouts this week`}
          >
            <span className="text-xl font-extrabold">
              {thisWeek}
              <span className="text-sm font-semibold text-muted-foreground">/{goal}</span>
            </span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-bold">
              {thisWeek >= goal ? 'Weekly goal hit' : `${goal - thisWeek} more to hit your goal`}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
              {streak > 0 && <Art3D name="fire" className="size-4" />}
              {streak > 0
                ? `${streak}-week streak${thisWeek >= goal ? '' : ' — keep it alive'}`
                : 'Hit your weekly goal to start a streak'}
            </p>
          </div>
        </section>

        {doneStarts && doneStarts.length > 0 && <RecoveryCard />}

        <section>
          <div className="mb-2 flex min-h-9 items-center justify-between">
            <h2 className="text-lg font-bold">Templates</h2>
            {templates && templates.length > 0 && (
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setPlansOpen(true)}>
                  <LayoutList /> Plans
                </Button>
                <Link
                  to="/templates/new"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Plus /> New
                </Link>
              </div>
            )}
          </div>
          {templates && templates.length === 0 && (
            <EmptyState
              icon={Dumbbell}
              title="Pick a plan or build your own"
              body="Templates hold the exercises you repeat. One tap and the whole workout is loaded."
              action={
                <div className="flex w-full flex-col gap-2">
                  <Button onClick={() => setPlansOpen(true)}>
                    <LayoutList /> Choose a starter plan
                  </Button>
                  <Link to="/templates/new" className={buttonVariants({ variant: 'secondary' })}>
                    <Plus /> Create your first template
                  </Link>
                </div>
              }
            />
          )}
          <ul className="space-y-3">
            {templates?.map((t) => (
              <li key={t.id}>
                <TemplateCard
                  template={t}
                  exercises={exercises}
                  onStart={() => begin(t.id)}
                  onEdit={() => navigate(`/templates/${t.id}`)}
                  onDuplicate={async () => {
                    await duplicateTemplate(t.id)
                    toast.success('Template duplicated')
                  }}
                  onDelete={() => setToDelete(t)}
                />
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-2">
          {lastWorkout && (
            <Button
              variant="secondary"
              size="lg"
              className="h-auto min-h-14 w-full flex-col gap-0 py-2"
              onClick={() => begin(undefined, lastWorkout.id)}
            >
              <span className="flex items-center gap-2">
                <Repeat /> Repeat last workout
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {lastWorkout.name} · {relativeDay(lastWorkout.startedAt)}
              </span>
            </Button>
          )}
          <Button variant="secondary" size="lg" className="w-full" onClick={() => begin()}>
            <Play /> Start empty workout
          </Button>
        </div>

        {doneStarts && <BackupNudge workouts={doneStarts.length} />}
      </div>

      {plansOpen && (
        <Suspense fallback={null}>
          <StarterPlanSheet open={plansOpen} onOpenChange={setPlansOpen} />
        </Suspense>
      )}

      <ConfirmDialog
        open={!!pendingStart}
        onOpenChange={(o) => !o && setPendingStart(null)}
        title="A workout is in progress"
        description={`Discard “${active?.name ?? ''}” and start a new one? This can't be undone.`}
        confirmLabel="Discard & start"
        destructive
        onConfirm={async () => {
          const { discardWorkout, startFromWorkout, startWorkout } = await import('@/db/workouts')
          if (active) await discardWorkout(active.id)
          if (pendingStart?.fromWorkoutId) await startFromWorkout(pendingStart.fromWorkoutId)
          else await startWorkout({ templateId: pendingStart?.templateId })
          setPendingStart(null)
          navigate('/workout')
        }}
      >
        <Button variant="outline" onClick={() => navigate('/workout')}>
          Resume current workout
        </Button>
      </ConfirmDialog>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="Past workouts stay in your history."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (toDelete) await deleteTemplate(toDelete.id)
          setToDelete(null)
        }}
      />
    </>
  )
}

function TemplateCard({
  template,
  exercises,
  onStart,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  template: Template
  exercises: Map<string, Exercise> | undefined
  onStart: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const names = [...template.exercises]
    .sort((a, b) => a.order - b.order)
    .map((e) => exercises?.get(e.exerciseId)?.name)
    .filter(Boolean)
  const count = template.exercises.length
  return (
    <div className="relative overflow-hidden rounded-lg border bg-card transition-transform active:scale-[0.99]">
      <span
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ backgroundColor: template.colour }}
        aria-hidden
      />
      <button
        type="button"
        onClick={onStart}
        className="flex w-full items-start gap-3 py-4 pr-14 pl-5 text-left"
      >
        <MuscleTile muscles={musclesOf(template, exercises)} colour={template.colour} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg leading-tight font-bold">
            <span className="sr-only">Start </span>
            {template.name}
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {count} exercise{count === 1 ? '' : 's'}
            {' · '}
            {template.lastUsedAt ? `last done ${relativeDay(template.lastUsedAt)}` : 'not done yet'}
          </span>
          {names.length > 0 && (
            <span className="mt-1.5 line-clamp-1 text-xs text-muted-foreground">
              {names.join(' · ')}
            </span>
          )}
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2.5 right-2"
        aria-label={`${template.name} options`}
        onClick={() => setMenuOpen(true)}
      >
        <MoreHorizontal />
      </Button>
      {/* Details and actions in a bottom sheet: thumb-friendly, and it keeps the
          dropdown-menu library off the first screen. */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent title={template.name}>
          <div className="px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-sm text-muted-foreground">
              {template.lastUsedAt
                ? `Last done ${relativeDay(template.lastUsedAt)}`
                : 'Not done yet'}
            </p>
            <ol className="mt-3 divide-y rounded-lg border bg-card">
              {[...template.exercises]
                .sort((a, b) => a.order - b.order)
                .map((e) => (
                  <li key={e.exerciseId} className="flex items-baseline gap-3 px-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 truncate font-semibold">
                      {exercises?.get(e.exerciseId)?.name ?? 'Exercise'}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {e.targetSets} × {repRange(e.repRangeMin, e.repRangeMax)}
                    </span>
                  </li>
                ))}
            </ol>
            <Button
              size="lg"
              className="mt-4 w-full"
              onClick={() => {
                setMenuOpen(false)
                onStart()
              }}
            >
              <Play /> Start
            </Button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setMenuOpen(false)
                  onEdit()
                }}
              >
                <Pencil /> Edit
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setMenuOpen(false)
                  onDuplicate()
                }}
              >
                <Copy /> Duplicate
              </Button>
            </div>
            <Button
              variant="danger-ghost"
              className="mt-3 w-full"
              onClick={() => {
                setMenuOpen(false)
                onDelete()
              }}
            >
              <Trash2 /> Delete template
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function repRange(min?: number, max?: number): string {
  if (min && max) return min === max ? `${min}` : `${min}–${max}`
  return String(max ?? min ?? 'reps')
}

function upNextNames(template: Template, exercises: Map<string, Exercise> | undefined): string {
  return [...template.exercises]
    .sort((a, b) => a.order - b.order)
    .map((e) => exercises?.get(e.exerciseId)?.name)
    .filter(Boolean)
    .join(' · ')
}

/** The suggested session for today, with one big Start button. */
function UpNextCard({
  template,
  exerciseNames,
  muscles,
  onStart,
}: {
  template: Template
  exerciseNames: string
  muscles: { primaryMuscle: string; secondaryMuscles: string[] }[]
  onStart: () => void
}) {
  const count = template.exercises.length
  return (
    <section
      aria-label="Up next"
      className="relative overflow-hidden rounded-lg border bg-card p-4 pl-5"
    >
      <span
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ backgroundColor: template.colour }}
        aria-hidden
      />
      <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
        Up next
      </p>
      <div className="mt-1 flex items-center gap-3">
        <MuscleTile muscles={muscles} colour={template.colour} className="size-11" />
        <div className="min-w-0">
          <h2 className="truncate text-xl leading-tight font-extrabold">{template.name}</h2>
          <p className="text-sm text-muted-foreground">
            {count} exercise{count === 1 ? '' : 's'} ·{' '}
            {template.lastUsedAt ? `last done ${relativeDay(template.lastUsedAt)}` : 'not done yet'}
          </p>
        </div>
      </div>
      {exerciseNames && (
        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{exerciseNames}</p>
      )}
      <Button size="lg" className="mt-3 w-full" onClick={onStart}>
        <Play /> Start workout
      </Button>
    </section>
  )
}

/** The muscles a template's exercises work, for its muscle-focus tile. */
function musclesOf(template: Template, exercises: Map<string, Exercise> | undefined) {
  return template.exercises
    .map((e) => exercises?.get(e.exerciseId))
    .filter((e): e is Exercise => !!e)
}
