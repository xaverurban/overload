import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO, subWeeks } from 'date-fns'
import { ChevronRight, Pencil, Star, TriangleAlert, CircleCheck } from 'lucide-react'
import { toast } from 'sonner'
import { FullSheet } from '@/components/ui/full-sheet'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { exerciseName } from '@/db/exercises'
import { setExerciseNote, toggleFavourite } from '@/db/exercise-notes'
import { exerciseSessions } from '@/db/prs'
import type { Exercise } from '@/db/types'
import { equipmentLabel } from '@/lib/muscles'
import { exerciseSeries, type ExerciseSessionPoint } from '@/lib/progress'
import { bestRecentE1rm, repMaxTable } from '@/lib/rep-max'
import { formatDistance, formatSeconds } from '@/lib/track'
import { formatWeight, type Unit } from '@/lib/units'
import { cn } from '@/lib/cn'
import { BodyMap } from './body-map'
import { ExerciseDemo } from './exercise-demo'
import { exerciseImageUrl, loadGuides, type ExerciseGuide } from './guide-data'
import { ExerciseForm } from '../exercise-form'

export default function ExerciseGuideSheet({
  exerciseId,
  open,
  onOpenChange,
}: {
  exerciseId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const exercise = useLiveQuery(() => db.exercises.get(exerciseId), [exerciseId])
  // null = no note row; undefined = still loading.
  const note = useLiveQuery(
    async () => (await db.exerciseNotes.get(exerciseId)) ?? null,
    [exerciseId],
  )
  const [guide, setGuide] = useState<ExerciseGuide | null | undefined>(undefined)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let live = true
    void loadGuides().then((g) => live && setGuide(g[exerciseId] ?? null))
    return () => {
      live = false
    }
  }, [exerciseId])

  // Leave edit mode whenever a different exercise is opened.
  const [lastId, setLastId] = useState(exerciseId)
  if (lastId !== exerciseId) {
    setLastId(exerciseId)
    setEditing(false)
  }

  const favourite = note?.favourite ?? false
  const name = exerciseName(exercise)
  const level = guide?.level

  return (
    <FullSheet
      open={open}
      onOpenChange={onOpenChange}
      title={name}
      description={
        exercise && (
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            <span className="rounded-full bg-muted px-2.5 py-1">
              {equipmentLabel(exercise.equipment)}
            </span>
            {level && <span className="rounded-full bg-muted px-2.5 py-1 capitalize">{level}</span>}
            {exercise.isCustom && <span className="rounded-full bg-muted px-2.5 py-1">Custom</span>}
          </div>
        )
      }
      headerExtra={
        exercise && (
          <button
            type="button"
            aria-pressed={favourite}
            aria-label={favourite ? 'Remove from favourites' : 'Add to favourites'}
            onClick={async () => {
              const on = await toggleFavourite(exerciseId)
              toast(on ? 'Added to favourites' : 'Removed from favourites')
            }}
            className="-mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <Star className={cn('size-5', favourite && 'fill-gold text-gold')} />
          </button>
        )
      }
    >
      {exercise === undefined || guide === undefined || note === undefined ? null : !exercise ? (
        <p className="px-5 py-10 text-center text-muted-foreground">This exercise was deleted.</p>
      ) : editing ? (
        <ExerciseForm
          existing={exercise}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <GuideBody
          exercise={exercise}
          guide={guide}
          note={note?.note ?? ''}
          onEdit={() => setEditing(true)}
          onClose={() => onOpenChange(false)}
        />
      )}
    </FullSheet>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t px-5 py-5" aria-label={title}>
      <h3 className="mb-3 text-xs font-bold tracking-wider text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

function GuideBody({
  exercise,
  guide,
  note,
  onEdit,
  onClose,
}: {
  exercise: Exercise
  guide: ExerciseGuide | null
  note: string
  onEdit: () => void
  onClose: () => void
}) {
  const name = exerciseName(exercise)
  // Decided once per opening, so the box doesn't jump while you type your first note.
  const [noteFirst] = useState(note.length > 0)
  const steps = exercise.isCustom ? (exercise.steps ?? []) : (guide?.steps ?? [])
  const images = exercise.isCustom
    ? exercise.photo
      ? [exercise.photo]
      : []
    : (guide?.images ?? []).map(exerciseImageUrl)

  return (
    <div className="pb-6">
      {images.length > 0 && (
        <div className="px-5 pb-5">
          <ExerciseDemo urls={images} name={name} />
        </div>
      )}

      {/* Your own note leads once you've written one; otherwise the how-to comes first. */}
      {noteFirst && <NoteEditor key={exercise.id} exerciseId={exercise.id} initial={note} />}

      <Section title="How to do it">
        {steps.length > 0 ? (
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-[15px] leading-snug">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold">
                  {i + 1}
                </span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            No steps yet. Add your own so you remember the setup next time.
          </p>
        )}
        {guide?.cues && (
          <div className="mt-5">
            <h4 className="mb-2 text-sm font-bold">Form cues</h4>
            <ul className="space-y-2">
              {guide.cues.map((c) => (
                <li key={c} className="flex gap-2 text-sm">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-up" aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        )}
        {guide?.mistakes && (
          <div className="mt-5">
            <h4 className="mb-2 text-sm font-bold">Common mistakes</h4>
            <ul className="space-y-2">
              {guide.mistakes.map((m) => (
                <li key={m} className="flex gap-2 text-sm">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}
        {exercise.isCustom && (
          <Button variant="secondary" className="mt-5 w-full" onClick={onEdit}>
            <Pencil /> Edit exercise
          </Button>
        )}
      </Section>

      <Section title="Muscles worked">
        <BodyMap
          primaryMuscles={[exercise.primaryMuscle]}
          secondaryMuscles={exercise.secondaryMuscles}
          shoulderFocus={guide?.shoulderFocus}
        />
      </Section>

      <Stats exerciseId={exercise.id} onClose={onClose} />

      {!noteFirst && (
        <div className="border-t pt-5">
          <NoteEditor key={exercise.id} exerciseId={exercise.id} initial={note} />
        </div>
      )}

      {!exercise.isCustom && (
        <p className="px-5 pt-2 text-xs text-muted-foreground">
          General fitness information, not medical advice. Photos: free-exercise-db (public domain).
        </p>
      )}
    </div>
  )
}

function NoteEditor({ exerciseId, initial }: { exerciseId: string; initial: string }) {
  const [text, setText] = useState(initial)
  const latest = useRef({ text: initial, saved: initial })
  // Save shortly after typing stops, and on close (the sheet can unmount without a blur).
  useEffect(() => {
    const t = setTimeout(() => {
      if (latest.current.text.trim() !== latest.current.saved) {
        latest.current.saved = latest.current.text.trim()
        void setExerciseNote(exerciseId, latest.current.text)
      }
    }, 500)
    return () => clearTimeout(t)
  }, [text, exerciseId])
  useEffect(
    () => () => {
      if (latest.current.text.trim() !== latest.current.saved)
        void setExerciseNote(exerciseId, latest.current.text)
    },
    [exerciseId],
  )
  return (
    <div className="px-5 pb-5">
      <label htmlFor="exercise-note" className="mb-1.5 block text-sm font-semibold">
        Your note
      </label>
      <Textarea
        id="exercise-note"
        rows={2}
        value={text}
        placeholder="e.g. seat height 4, pin 7"
        onChange={(e) => {
          latest.current.text = e.target.value
          setText(e.target.value)
        }}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Pinned to the top of this exercise during workouts.
      </p>
    </div>
  )
}

function Sparkline({ points, unit }: { points: ExerciseSessionPoint[]; unit: Unit }) {
  const values = points.map((p) => p.e1rm ?? p.bestWeightKg)
  if (values.length < 2) return null
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const W = 300
  const H = 60
  const x = (i: number) => (i / (values.length - 1)) * (W - 8) + 4
  const y = (v: number) => (hi === lo ? H / 2 : H - 6 - ((v - lo) / (hi - lo)) * (H - 12))
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const first = formatWeight(values[0]!, unit, 1)
  const last = formatWeight(values.at(-1)!, unit, 1)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 h-16 w-full"
      role="img"
      aria-label={`Trend over ${values.length} sessions: from ${first} to ${last} ${unit}`}
    >
      <path
        d={d}
        fill="none"
        stroke="var(--color-chart-1)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(values.length - 1)}
        cy={y(values.at(-1)!)}
        r={4}
        fill="var(--color-chart-1)"
        stroke="var(--color-background)"
        strokeWidth={2}
      />
    </svg>
  )
}

/** Estimated weights for 1–12 reps from the best set of the last 8 weeks (Epley). */
function RepMaxes({
  sessions,
  unit,
}: {
  sessions: Awaited<ReturnType<typeof exerciseSessions>>
  unit: Unit
}) {
  const since = subWeeks(new Date(), 8).toISOString()
  const best = bestRecentE1rm(sessions, since)
  if (!best) return null
  const rows = repMaxTable(best.e1rmKg)
  return (
    <details className="group mt-4 rounded-lg border bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3 py-2 text-sm font-semibold select-none">
        Rep max calculator
        <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
      </summary>
      <div className="border-t px-3 py-3">
        <p className="mb-2 text-xs text-muted-foreground">
          Estimated from {formatWeight(best.from.weightKg, unit, 1)} {unit} × {best.from.reps} on{' '}
          {format(parseISO(best.from.startedAt), 'd MMM')}. A guide, not a target.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 font-semibold" scope="col">
                Reps
              </th>
              <th className="py-1 text-right font-semibold" scope="col">
                Weight ({unit})
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.reps}>
                <td className="py-1.5">{r.reps}</td>
                <td className="py-1.5 text-right font-semibold">
                  {formatWeight(r.weightKg, unit, 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function Stats({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const { unit } = useSettings()
  const data = useLiveQuery(async () => {
    const [sessions, ex] = await Promise.all([
      exerciseSessions(exerciseId),
      db.exercises.get(exerciseId),
    ])
    return {
      sessions,
      series: exerciseSeries(sessions),
      loadType: ex?.loadType,
      trackType: ex?.trackType,
    }
  }, [exerciseId])
  if (!data) return null
  const { series, sessions } = data
  const w = (kg: number) => `${formatWeight(kg, unit, 1)} ${unit}`
  if (series.length === 0)
    return (
      <Section title="Your stats">
        <p className="text-sm text-muted-foreground">
          No sessions yet. Your best set and trend show up here after you log it.
        </p>
      </Section>
    )
  const top = series.reduce((a, b) =>
    b.bestWeightKg > a.bestWeightKg ||
    (b.bestWeightKg === a.bestWeightKg && b.bestReps > a.bestReps)
      ? b
      : a,
  )
  const best1rm = Math.max(0, ...series.map((p) => p.e1rm ?? 0))
  const last = series.at(-1)!
  const timed = data.trackType && data.trackType !== 'reps'
  const farthest = Math.max(0, ...series.map((p) => p.bestDistanceM))
  const longest = Math.max(0, ...series.map((p) => p.bestDurationSec))
  const tiles = timed
    ? [
        farthest > 0
          ? {
              label: 'Farthest',
              value: formatDistance(farthest, unit, data.trackType === 'cardio'),
            }
          : { label: 'Longest', value: longest ? formatSeconds(longest) : '—' },
        { label: 'Sessions', value: String(series.length) },
        { label: 'Last done', value: format(parseISO(last.date), 'd MMM yyyy') },
      ]
    : [
        {
          label: 'Best set',
          value: top.bestWeightKg
            ? `${w(top.bestWeightKg)} × ${top.bestReps}`
            : `${top.bestReps} reps`,
        },
        { label: 'Est. 1RM', value: best1rm ? w(best1rm) : '—' },
        { label: 'Last done', value: format(parseISO(last.date), 'd MMM yyyy') },
        { label: 'Sessions', value: String(series.length) },
      ]
  return (
    <Section title="Your stats">
      <dl className="grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border bg-card px-3 py-2.5">
            <dd className="text-lg font-extrabold tracking-tight nums-prop">{t.value}</dd>
            <dt className="text-xs text-muted-foreground">{t.label}</dt>
          </div>
        ))}
      </dl>
      {!timed && <Sparkline points={series} unit={unit} />}
      {!timed && (!data.loadType || data.loadType === 'weighted') && (
        <RepMaxes sessions={sessions} unit={unit} />
      )}
      <Link
        to={`/progress/exercise/${exerciseId}`}
        onClick={onClose}
        className="mt-3 flex min-h-11 items-center justify-between rounded-md px-1 text-sm font-semibold text-accent-ink"
      >
        Full progress and history <ChevronRight className="size-4" aria-hidden />
      </Link>
    </Section>
  )
}
