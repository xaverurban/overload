import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, ListPlus, RefreshCw, Share2, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CountUp } from '@/components/shared/count-up'
import { EmptyState } from '@/components/shared/empty-state'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { comparisonFor, workoutStats, type WorkoutStats } from '@/db/history'
import { createTemplate, TEMPLATE_COLOURS, updateTemplate } from '@/db/templates'
import { exerciseName } from '@/db/exercises'
import type { Exercise, PersonalRecord, Template } from '@/db/types'
import { celebrate } from '@/hooks/confetti'
import { announceMilestones } from '@/hooks/milestones'
import { formatDurationShort } from '@/lib/dates'
import { formatPRValue, signedPct } from '@/lib/format'
import { MAJOR_PR_TYPES, prLabel } from '@/lib/prs'
import { mergeTemplate, templateUpdate } from '@/lib/template-diff'
import { formatWeight, kgToUnit } from '@/lib/units'
import { isWorkingSet } from '@/lib/calc'
import { cn } from '@/lib/cn'
import { APP_NAME } from '@/lib/brand'

export default function SummaryPage() {
  const { id } = useParams()
  const data = useLiveQuery(async () => {
    if (!id) return null
    const stats = await workoutStats(id)
    if (!stats || stats.workout.status !== 'done') return null
    const [cmp, exercises, template] = await Promise.all([
      comparisonFor(id),
      db.exercises.bulkGet(stats.exercises.map((e) => e.we.exerciseId)),
      stats.workout.templateId ? db.templates.get(stats.workout.templateId) : undefined,
    ])
    const exMap = new Map(exercises.filter((e): e is Exercise => !!e).map((e) => [e.id, e]))
    return { stats, cmp, exMap, template: template ?? null }
  }, [id])

  if (data === undefined) return null
  if (data === null)
    return (
      <div className="px-4 pt-16">
        <EmptyState
          icon={ListPlus}
          title="Workout not found"
          body="It may have been deleted."
          action={
            <Link to="/train" className={buttonVariants()}>
              Back to Train
            </Link>
          }
        />
      </div>
    )
  return <Summary key={data.stats.workout.id} {...data} />
}

function Summary({
  stats,
  cmp,
  exMap,
  template,
}: {
  stats: WorkoutStats
  cmp: Awaited<ReturnType<typeof comparisonFor>>
  exMap: Map<string, Exercise>
  template: Template | null
}) {
  const { unit } = useSettings()
  const reduce = useReducedMotion()
  const prs = sortPRs(stats.prs)
  const [sharing, setSharing] = useState(false)
  const celebrated = useRef(false)
  useEffect(() => {
    if (prs.length > 0 && !celebrated.current) {
      celebrated.current = true
      const t = setTimeout(celebrate, 350)
      return () => clearTimeout(t)
    }
  }, [prs.length])
  // Milestones (10th workout, 10,000 kg lifted...) after the PR celebration settles.
  useEffect(() => {
    const t = setTimeout(() => void announceMilestones(), prs.length > 0 ? 1400 : 500)
    return () => clearTimeout(t)
  }, [prs.length])

  const vol = (v: number) => `${Math.round(v).toLocaleString('en-US')}`
  const tiles = [
    { label: 'Duration', node: formatDurationShort(stats.durationSec) },
    {
      label: `Volume (${unit})`,
      node: <CountUp value={kgToUnit(stats.volume, unit)} format={vol} />,
    },
    { label: 'Sets', node: <CountUp value={stats.workingSets} /> },
    { label: 'Exercises', node: <CountUp value={stats.exerciseCount} /> },
  ]
  const enter = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: 0.06 * i, duration: 0.25 },
        }

  return (
    <div className="px-4 pt-8 pb-28">
      <motion.div {...enter(0)} className="text-center">
        <div className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
          <Check className="size-8" strokeWidth={3} />
        </div>
        <p className="text-sm font-semibold tracking-wider text-accent-ink uppercase">
          Workout complete
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{stats.workout.name}</h1>
        <p className="mt-2 text-muted-foreground">{headline(stats, prs.length)}</p>
      </motion.div>

      <motion.div {...enter(1)} className="mt-6 grid grid-cols-2 gap-2.5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border bg-card px-4 py-3.5">
            <div className="text-[28px] leading-none font-extrabold tracking-tight">{t.node}</div>
            <div className="mt-1.5 text-xs font-medium text-muted-foreground">{t.label}</div>
          </div>
        ))}
      </motion.div>

      {prs.length > 0 && (
        <motion.section
          {...enter(2)}
          className="mt-4 rounded-lg border border-gold/40 bg-gold/8 p-4"
          aria-label="Personal records"
        >
          <h2 className="mb-2 flex items-center gap-2 font-bold text-gold-ink">
            <Trophy className="size-5" /> {prs.length} personal record{prs.length === 1 ? '' : 's'}
          </h2>
          <ul className="space-y-2">
            {prs.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{exerciseName(exMap.get(p.exerciseId))}</span>
                  <span className="block text-xs text-muted-foreground">{prLabel(p.type)}</span>
                </span>
                <span className="shrink-0 font-bold">{formatPRValue(p, unit)}</span>
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      {cmp && (
        <motion.section
          {...enter(3)}
          className="mt-4 rounded-lg border bg-card p-4"
          aria-label="Compared with last time"
        >
          <h2 className="font-bold">Vs last time</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {cmp.previous.name} · {cmp.comparison.sharedExercises} shared exercise
            {cmp.comparison.sharedExercises === 1 ? '' : 's'}
            {cmp.comparison.setForSet && ' · set for set where you did fewer sets'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Delta
              label="Volume"
              value={
                cmp.comparison.volumeChangePct === null
                  ? '—'
                  : signedPct(cmp.comparison.volumeChangePct)
              }
              trend={Math.sign(cmp.comparison.volumeChangePct ?? 0)}
            />
            <Delta
              label="Reps"
              value={`${cmp.comparison.repsGained > 0 ? '+' : ''}${cmp.comparison.repsGained}`}
              trend={Math.sign(cmp.comparison.repsGained)}
            />
          </div>
          {cmp.comparison.weightIncreases.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t pt-3 text-sm">
              {cmp.comparison.weightIncreases.map((w) => (
                <li key={w.exerciseId} className="flex items-center justify-between gap-2">
                  <span className="truncate">{exerciseName(exMap.get(w.exerciseId))}</span>
                  <span className="flex shrink-0 items-center gap-1 font-semibold text-up">
                    {formatWeight(w.fromKg, unit)} <ArrowRight className="size-3.5" />{' '}
                    {formatWeight(w.toKg, unit)} {unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      )}

      <motion.div {...enter(4)}>
        <TemplatePrompt stats={stats} template={template} exMap={exMap} />
      </motion.div>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-lg grid-cols-[auto_1fr] gap-2">
          <Button
            size="lg"
            variant="secondary"
            aria-label="Share summary as an image"
            disabled={sharing}
            onClick={async () => {
              setSharing(true)
              try {
                const { drawShareCard, shareCard } = await import('./share-card')
                const canvas = await drawShareCard(stats, exMap, prs, unit, APP_NAME)
                const r = await shareCard(canvas, stats.workout.name)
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
          <Link to="/train" replace className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
            Done
          </Link>
        </div>
      </div>
    </div>
  )
}

function Delta({ label, value, trend }: { label: string; value: string; trend: number }) {
  return (
    <div>
      <div
        className={cn('text-xl font-extrabold', trend > 0 && 'text-up', trend < 0 && 'text-down')}
      >
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

function sortPRs(prs: PersonalRecord[]): PersonalRecord[] {
  const rank = (p: PersonalRecord) => (MAJOR_PR_TYPES.includes(p.type) ? 0 : 1)
  return [...prs].sort((a, b) => rank(a) - rank(b))
}

function headline(stats: WorkoutStats, prCount: number): string {
  if (prCount >= 3) return `${prCount} PRs today. That's how it's done.`
  if (prCount > 0) return 'New personal best. Bank it.'
  if (stats.workingSets >= 20) return 'Big session. Eat well and sleep.'
  return 'Logged and done. Consistency wins.'
}

function workoutShape(stats: WorkoutStats) {
  return stats.exercises.map((e) => ({
    exerciseId: e.we.exerciseId,
    workingSets: e.sets.filter((s) => s.completed && isWorkingSet(s)).length,
    restSec: e.we.restSec,
    supersetId: e.we.supersetId,
  }))
}

function TemplatePrompt({
  stats,
  template,
  exMap,
}: {
  stats: WorkoutStats
  template: Template | null
  exMap: Map<string, Exercise>
}) {
  const [state, setState] = useState<'open' | 'done' | 'dismissed'>('open')
  const [name, setName] = useState(stats.workout.name)
  const shape = workoutShape(stats)
  if (state === 'dismissed') return null

  if (stats.workout.templateId) {
    if (!template) return null
    const update = templateUpdate(template.exercises, shape)
    if (!update.changed && state === 'open') return null
    const changes = [
      ...update.added.map((id) => `Add ${exerciseName(exMap.get(id))}`),
      ...(update.reordered ? ['Use today’s exercise order'] : []),
      ...(update.supersets ? ['Use today’s supersets'] : []),
    ]
    return (
      <section className="mt-4 rounded-lg border bg-card p-4">
        {state === 'done' ? (
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Check className="size-4 text-up" /> “{template.name}” updated
          </p>
        ) : (
          <>
            <h2 className="font-bold">Update “{template.name}”?</h2>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm">
              {changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Exercises you skipped today stay in the template.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setState('dismissed')}>
                Not now
              </Button>
              <Button
                onClick={async () => {
                  await updateTemplate(template.id, {
                    name: template.name,
                    colour: template.colour,
                    emoji: template.emoji,
                    exercises: update.exercises,
                  })
                  setState('done')
                }}
              >
                <RefreshCw /> Update
              </Button>
            </div>
          </>
        )}
      </section>
    )
  }

  return (
    <section className="mt-4 rounded-lg border bg-card p-4">
      {state === 'done' ? (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Check className="size-4 text-up" /> Saved as a template
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await createTemplate({
              name,
              colour: TEMPLATE_COLOURS[0],
              emoji: '💪',
              exercises: mergeTemplate([], shape),
            })
            toast.success('Template saved')
            setState('done')
          }}
        >
          <h2 className="font-bold">Save as a template?</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Start this workout with one tap next time.
          </p>
          <Input
            aria-label="Template name"
            className="mt-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setState('dismissed')}>
              No thanks
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              <ListPlus /> Save
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
