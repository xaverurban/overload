import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { format } from 'date-fns'
import { ChevronLeft, ChevronRight, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { useSettings } from '@/app/providers/settings'
import { exerciseName } from '@/db/exercises'
import { useProgressData } from '@/features/progress/use-progress-data'
import { APP_NAME } from '@/lib/brand'
import { cn } from '@/lib/cn'
import { formatWeight, kgToUnit, type Unit } from '@/lib/units'
import { REVIEW_MIN_WORKOUTS, yearReview, type YearReview } from '@/lib/year-review'
import type { Exercise } from '@/db/types'
import { Art3D } from '@/components/shared/art-3d'
import type { Art3DName } from '@/lib/art-3d'

interface Slide {
  /** Optional 3D artwork above the slide. */
  art?: Art3DName
  eyebrow: string
  big: string
  line: string
  extra?: string
}

const n = (v: number) => Math.round(v).toLocaleString('en-US')

function slidesFor(r: YearReview, exercises: Map<string, Exercise>, unit: Unit): Slide[] {
  const name = (id: string) => exerciseName(exercises.get(id))
  const vol = kgToUnit(r.volumeKg, unit)
  const cars = Math.floor(r.volumeKg / 1500)
  const slides: Slide[] = [
    {
      eyebrow: `Your ${r.year}`,
      big: n(r.workouts),
      line: `workout${r.workouts === 1 ? '' : 's'} logged. Here’s how your year went.`,
    },
    {
      eyebrow: 'Time under the bar',
      big: `${r.hours} h`,
      line: `across ${r.activeDays} day${r.activeDays === 1 ? '' : 's'} in the gym, ${n(r.sets)} working sets and ${n(r.reps)} reps.`,
    },
    {
      eyebrow: 'Total lifted',
      big: `${n(vol)} ${unit}`,
      line:
        cars >= 1
          ? `About the weight of ${n(cars)} car${cars === 1 ? '' : 's'}.`
          : 'Every set counted.',
    },
  ]
  if (r.bestMonth)
    slides.push({
      eyebrow: 'Consistency',
      big: format(new Date(r.year, r.bestMonth.month, 1), 'MMMM'),
      line: `was your biggest month, with ${r.bestMonth.workouts} workouts.`,
      extra: [
        r.longestWeekStreak > 1 && `Longest run: ${r.longestWeekStreak} weeks in a row.`,
        r.favouriteWeekday &&
          `Favourite day: ${format(new Date(2024, 0, 7 + r.favouriteWeekday.weekday), 'EEEE')}.`,
      ]
        .filter(Boolean)
        .join(' '),
    })
  if (r.topExercise)
    slides.push({
      eyebrow: 'Your go-to',
      big: name(r.topExercise.exerciseId),
      line: `in ${r.topExercise.sessions} sessions.`,
      extra: r.topMuscleGroup
        ? `Most trained: ${r.topMuscleGroup.group.toLowerCase()}, ${n(r.topMuscleGroup.sets)} sets.`
        : undefined,
    })
  slides.push({
    art: 'trophy',
    eyebrow: 'Personal records',
    big: n(r.prCount),
    line: r.prCount === 1 ? 'new personal best this year.' : 'new personal bests this year.',
    extra: r.heaviest
      ? `Heaviest lift: ${name(r.heaviest.exerciseId)}, ${formatWeight(r.heaviest.weightKg, unit)} ${unit} × ${r.heaviest.reps}.`
      : undefined,
  })
  if (r.biggestSession)
    slides.push({
      eyebrow: 'Biggest session',
      big: `${n(kgToUnit(r.biggestSession.volumeKg, unit))} ${unit}`,
      line: `${r.biggestSession.name}, ${format(new Date(r.biggestSession.startedAt), 'd MMMM')}.`,
    })
  return slides
}

function summaryRows(r: YearReview, exercises: Map<string, Exercise>, unit: Unit) {
  const rows = [
    { label: 'Workouts', value: n(r.workouts) },
    { label: 'Hours', value: String(r.hours) },
    { label: `Total lifted (${unit})`, value: n(kgToUnit(r.volumeKg, unit)) },
    { label: 'Personal records', value: n(r.prCount) },
  ]
  if (r.heaviest)
    rows.push({
      label: `Heaviest: ${exerciseName(exercises.get(r.heaviest.exerciseId))}`,
      value: `${formatWeight(r.heaviest.weightKg, unit)} ${unit} × ${r.heaviest.reps}`,
    })
  if (r.longestWeekStreak > 1)
    rows.push({ label: 'Longest weekly streak', value: `${r.longestWeekStreak} weeks` })
  return rows
}

/** Full-screen story of a year's training: tap right for next, left for back. */
export default function YearReviewPage() {
  const { year: yearParam } = useParams()
  const year = Number(yearParam)
  const navigate = useNavigate()
  const { unit, weekStartsOn } = useSettings()
  const data = useProgressData()
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState(false)

  const review = useMemo(() => {
    if (!data || !Number.isInteger(year)) return null
    const durations = new Map(data.stats.map((s) => [s.workout.id, s]))
    return yearReview(
      data.workouts.map((w) => ({
        id: w.id,
        name: durations.get(w.id)?.workout.name ?? 'Workout',
        startedAt: w.startedAt,
        durationSec: durations.get(w.id)?.durationSec ?? 0,
        exercises: w.exercises,
      })),
      year,
      {
        weekStartsOn,
        primaryMuscleOf: (id) => data.exercises.get(id)?.primaryMuscle,
        isWeighted: (id) => {
          const e = data.exercises.get(id)
          return !!e && (!e.loadType || e.loadType === 'weighted') && !e.trackType
        },
        isBarbell: (id) => {
          const eq = data.exercises.get(id)?.equipment
          return eq === 'barbell' || eq === 'trap bar'
        },
        prs: data.prs,
      },
    )
  }, [data, year, weekStartsOn])

  if (!data) return null
  const close = () => (history.length > 1 ? navigate(-1) : navigate('/progress'))

  if (!review || review.workouts < REVIEW_MIN_WORKOUTS)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="text-lg font-bold">Not enough for a {yearParam} review yet</p>
        <p className="text-sm text-muted-foreground">
          It needs at least {REVIEW_MIN_WORKOUTS} finished workouts that year.
        </p>
        <Link to="/progress" className={buttonVariants({ variant: 'secondary' })}>
          Back to Progress
        </Link>
      </div>
    )

  const slides = slidesFor(review, data.exercises, unit)
  const last = slides.length // the summary
  const total = slides.length + 1
  const go = (d: 1 | -1) => setIndex((i) => Math.min(total - 1, Math.max(0, i + d)))
  const slide = slides[index]
  const rows = summaryRows(review, data.exercises, unit)

  return (
    <div className="dark fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      <div className="flex items-center gap-1.5 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              i <= index ? 'bg-accent' : 'bg-muted',
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between px-2 pt-1">
        <span className="px-2 text-sm font-semibold text-muted-foreground">
          {review.year} in review
        </span>
        <Button variant="ghost" size="icon" aria-label="Close" onClick={close}>
          <X />
        </Button>
      </div>

      <div className="relative flex flex-1 flex-col justify-center px-8 pb-10" aria-live="polite">
        {slide ? (
          <div key={index} className="animate-in-up space-y-4">
            {slide.art && <Art3D name={slide.art} className="size-20" />}
            <p className="text-sm font-bold tracking-wider text-accent-ink uppercase">
              {slide.eyebrow}
            </p>
            <p className="text-[clamp(2.5rem,13vw,4.5rem)] leading-[1.05] font-extrabold tracking-tight break-words">
              {slide.big}
            </p>
            <p className="text-xl leading-snug">{slide.line}</p>
            {slide.extra && <p className="text-base text-muted-foreground">{slide.extra}</p>}
          </div>
        ) : (
          <div key="summary" className="animate-in-up space-y-5">
            <p className="text-sm font-bold tracking-wider text-accent-ink uppercase">
              Your {review.year}
            </p>
            <dl className="grid grid-cols-2 gap-2.5">
              {rows.map((r) => (
                <div key={r.label} className="rounded-lg border bg-card px-4 py-3">
                  <dd className="text-xl font-extrabold tracking-tight">{r.value}</dd>
                  <dt className="text-xs text-muted-foreground">{r.label}</dt>
                </div>
              ))}
            </dl>
            {review.vsLastYear && (
              <p className="text-sm text-muted-foreground">
                {review.year - 1}: {review.vsLastYear.workouts} workouts,{' '}
                {n(kgToUnit(review.vsLastYear.volumeKg, unit))} {unit} lifted.
              </p>
            )}
            <div className="grid grid-cols-[auto_1fr] gap-2 pt-2">
              <Button
                size="lg"
                variant="secondary"
                disabled={sharing}
                aria-label="Share as an image"
                onClick={async () => {
                  setSharing(true)
                  try {
                    const [{ drawReviewImage }, { shareCard }] = await Promise.all([
                      import('./review-image'),
                      import('@/features/workout/share-card'),
                    ])
                    const canvas = await drawReviewImage(review, rows, APP_NAME)
                    const r = await shareCard(canvas, `My ${review.year} in the gym`)
                    if (r === 'downloaded') toast('Image saved to your downloads')
                  } catch {
                    toast.error('Couldn’t create the image')
                  } finally {
                    setSharing(false)
                  }
                }}
              >
                <Share2 />
              </Button>
              <Button size="lg" onClick={close}>
                Done
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Tap zones like a story: left half back, right half forward. */}
      {index < last && (
        <div className="absolute inset-x-0 top-24 bottom-0 grid grid-cols-2">
          <button
            type="button"
            aria-label="Previous"
            disabled={index === 0}
            onClick={() => go(-1)}
            className="flex items-end justify-start p-4 text-muted-foreground disabled:opacity-0"
          >
            <ChevronLeft className="size-6" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => go(1)}
            className="flex items-end justify-end p-4 text-muted-foreground"
          >
            <ChevronRight className="size-6" aria-hidden />
          </button>
        </div>
      )}
      {index === last && (
        <button
          type="button"
          onClick={() => go(-1)}
          className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 flex h-11 items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden /> Back
        </button>
      )}
    </div>
  )
}
