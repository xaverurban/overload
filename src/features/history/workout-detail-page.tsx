import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { Check, History, Info, Pencil, Plus, Repeat, Trash2, Trophy } from 'lucide-react'
import { useGuide } from '@/app/providers/guide'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { BackButton } from '@/components/shared/back-button'
import { EmptyState } from '@/components/shared/empty-state'
import { PRBadge } from '@/components/shared/set-badge'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSettings } from '@/app/providers/settings'
import { db } from '@/db/db'
import { addCompletedSet, workoutStats, type WorkoutStats } from '@/db/history'
import { recomputePRs } from '@/db/prs'
import { exerciseName } from '@/db/exercises'
import {
  deleteWorkout,
  removeSet,
  updateSet,
  getActiveWorkout,
  startFromWorkout,
} from '@/db/workouts'
import type { Exercise, SetType, Workout, WorkoutSet } from '@/db/types'
import { NumberField } from '@/features/workout/set-row'
import { formatDurationShort } from '@/lib/dates'
import { formatPRValue, formatVolume } from '@/lib/format'
import { prLabel } from '@/lib/prs'
import { SET_TYPE_LABEL, setLabels, formatSetShort } from '@/lib/sets'
import { hasWeight, trackFields, type TrackType } from '@/lib/track'
import { e1rm } from '@/lib/calc'
import { formatWeight, kgToUnit, unitToKg } from '@/lib/units'
import { nowIso } from '@/lib/ids'
import { cn } from '@/lib/cn'
import { deleteWithUndo } from '@/hooks/undo'
import { snapshotSet, snapshotWorkout } from '@/db/undo'

export default function WorkoutDetailPage() {
  const { id } = useParams()
  const data = useLiveQuery(async () => {
    if (!id) return null
    const stats = await workoutStats(id)
    if (!stats || stats.workout.status !== 'done') return null
    const exercises = await db.exercises.bulkGet(stats.exercises.map((e) => e.we.exerciseId))
    return {
      stats,
      exMap: new Map(exercises.filter((e): e is Exercise => !!e).map((e) => [e.id, e])),
    }
  }, [id])

  if (data === undefined) return null
  if (data === null)
    return (
      <>
        <PageHeader
          title="Workout"
          leading={<BackButton fallback="/history" />}
          showSettings={false}
        />
        <div className="px-4">
          <EmptyState icon={History} title="Workout not found" body="It may have been deleted." />
        </div>
      </>
    )
  return <Detail key={data.stats.workout.id} {...data} />
}

function Detail({ stats, exMap }: { stats: WorkoutStats; exMap: Map<string, Exercise> }) {
  const { openGuide } = useGuide()
  const { unit } = useSettings()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const w = stats.workout
  const prSetIds = new Set(stats.prs.map((p) => p.setId))

  const finishEditing = async () => {
    setEditing(false)
    await recomputePRs(stats.exercises.map((e) => e.we.exerciseId))
    toast.success('Changes saved')
  }

  return (
    <>
      <PageHeader
        title={editing ? 'Edit workout' : w.name}
        subtitle={format(parseISO(w.startedAt), 'EEE d MMM yyyy · HH:mm')}
        leading={<BackButton fallback="/history" />}
        showSettings={false}
        trailing={
          editing ? (
            <Button onClick={finishEditing}>
              <Check /> Done
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
          )
        }
      />
      <div className="space-y-3 px-4 pb-10">
        {editing ? (
          <WorkoutMetaEditor workout={w} />
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Duration" value={formatDurationShort(stats.durationSec)} />
            <Stat label="Volume" value={formatVolume(stats.volume, unit)} />
            <Stat label="Sets" value={String(stats.workingSets)} />
          </div>
        )}
        {!editing && w.notes && (
          <p className="rounded-lg border bg-card p-3 text-sm whitespace-pre-wrap">{w.notes}</p>
        )}

        {!editing && stats.prs.length > 0 && (
          <section className="rounded-lg border border-gold/40 bg-gold/8 p-4">
            <h2 className="mb-2 flex items-center gap-2 font-bold text-gold-ink">
              <Trophy className="size-5" /> Personal records
            </h2>
            <ul className="space-y-1.5 text-sm">
              {stats.prs.map((p) => (
                <li key={p.id} className="flex justify-between gap-3">
                  <span className="truncate">
                    {exerciseName(exMap.get(p.exerciseId))}{' '}
                    <span className="text-muted-foreground">· {prLabel(p.type)}</span>
                  </span>
                  <span className="shrink-0 font-semibold">{formatPRValue(p, unit)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {stats.exercises.map(({ we, sets }) => {
          const ex = exMap.get(we.exerciseId)
          const labels = setLabels(sets)
          return (
            <section
              key={we.id}
              className="rounded-lg border bg-card p-4"
              aria-label={exerciseName(ex)}
            >
              <h2 className="font-bold text-accent-ink">
                {ex ? (
                  <button
                    type="button"
                    onClick={() => openGuide(ex.id)}
                    className="flex items-center gap-1.5 text-left"
                  >
                    {exerciseName(ex)}
                    <Info className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="sr-only">: how to do it</span>
                  </button>
                ) : (
                  exerciseName(ex)
                )}
              </h2>
              {we.notes && !editing && (
                <p className="mt-0.5 text-sm text-muted-foreground">{we.notes}</p>
              )}
              {editing ? (
                <div className="mt-2 space-y-1.5">
                  {sets.map((s, i) => (
                    <EditSetRow
                      key={s.id}
                      set={s}
                      label={labels[i]!}
                      name={exerciseName(ex)}
                      track={ex?.trackType}
                    />
                  ))}
                  <Button
                    variant="ghost"
                    className="w-full text-muted-foreground"
                    onClick={() => void addCompletedSet(we.id)}
                  >
                    <Plus /> Add set
                  </Button>
                </div>
              ) : (
                <ol className="mt-2 space-y-1">
                  {sets.map((s, i) => {
                    const est = e1rm(s.weightKg ?? 0, s.reps ?? 0)
                    return (
                      <li key={s.id} className="flex items-center gap-3 text-[15px]">
                        <span
                          className={cn(
                            'w-6 text-center text-sm font-bold text-muted-foreground',
                            s.type === 'warmup' && 'text-amber-500',
                          )}
                        >
                          {labels[i]}
                        </span>
                        <span className="font-semibold">
                          {formatSetShort(
                            s,
                            (kg) =>
                              s.reps == null
                                ? formatWeight(kg, unit)
                                : `${formatWeight(kg, unit)} ${unit}`,
                            unit,
                          )}
                        </span>
                        {s.rir != null && (
                          <span className="text-xs text-muted-foreground">RIR {s.rir}</span>
                        )}
                        {prSetIds.has(s.id) && <PRBadge />}
                        {est !== null && s.type !== 'warmup' && (
                          <span className="ml-auto text-xs text-muted-foreground">
                            e1RM {formatWeight(est, unit, 1)}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          )
        })}

        {editing ? (
          <Button variant="danger-ghost" className="w-full" onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Delete workout
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={async () => {
              if (await getActiveWorkout()) {
                toast('Finish or discard your current workout first.')
                navigate('/workout')
                return
              }
              await startFromWorkout(w.id)
              navigate('/workout')
            }}
          >
            <Repeat /> Do this workout again
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this workout?"
        description="It will be removed from your history and stats."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await deleteWithUndo(
            'Workout deleted',
            () => snapshotWorkout(w.id),
            () => deleteWorkout(w.id),
          )
          navigate('/history', { replace: true })
        }}
      />
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <div className="truncate text-lg font-extrabold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

const toLocalInput = (iso: string) => format(parseISO(iso), "yyyy-MM-dd'T'HH:mm")

function WorkoutMetaEditor({ workout }: { workout: Workout }) {
  const minutes = workout.finishedAt
    ? Math.round((Date.parse(workout.finishedAt) - Date.parse(workout.startedAt)) / 60000)
    : 60
  const save = (patch: Partial<Workout>) =>
    void db.workouts.update(workout.id, { ...patch, updatedAt: nowIso() })
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="space-y-1.5">
        <Label htmlFor="w-name">Name</Label>
        <Input
          id="w-name"
          defaultValue={workout.name}
          onBlur={(e) => save({ name: e.target.value.trim() || 'Workout' })}
        />
      </div>
      <div className="grid grid-cols-[1fr_6rem] gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="w-start">Started</Label>
          <Input
            id="w-start"
            type="datetime-local"
            defaultValue={toLocalInput(workout.startedAt)}
            onBlur={(e) => {
              if (!e.target.value) return
              const start = new Date(e.target.value)
              save({
                startedAt: start.toISOString(),
                finishedAt: new Date(start.getTime() + minutes * 60000).toISOString(),
              })
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-dur">Minutes</Label>
          <Input
            id="w-dur"
            inputMode="numeric"
            defaultValue={minutes}
            onBlur={(e) => {
              const m = Number(e.target.value)
              if (Number.isFinite(m) && m > 0 && m < 24 * 60)
                save({
                  finishedAt: new Date(Date.parse(workout.startedAt) + m * 60000).toISOString(),
                })
            }}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="w-notes">Notes</Label>
        <Textarea
          id="w-notes"
          defaultValue={workout.notes}
          onBlur={(e) => save({ notes: e.target.value })}
        />
      </div>
    </div>
  )
}

function EditSetRow({
  set,
  label,
  name,
  track,
}: {
  set: WorkoutSet
  label: string
  name: string
  track?: TrackType
}) {
  const { unit } = useSettings()
  const fields = trackFields(track, unit)
  return (
    <div className="grid grid-cols-[2.25rem_1fr_1fr_2.75rem] items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          className="grid h-10 place-items-center rounded-md text-sm font-bold hover:bg-muted"
          aria-label={`Set ${label}. Change type or delete`}
        >
          {label}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {(Object.keys(SET_TYPE_LABEL) as SetType[]).map((t) => (
            <DropdownMenuItem key={t} onSelect={() => void updateSet(set.id, { type: t })}>
              {SET_TYPE_LABEL[t]}
              {set.type === t && <Check className="ml-auto" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            onSelect={() =>
              void deleteWithUndo(
                'Set deleted',
                () => snapshotSet(set.id),
                () => removeSet(set.id),
              )
            }
          >
            <Trash2 /> Delete set
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {hasWeight(track) && (
        <div className="flex items-center gap-1.5">
          <NumberField
            field="kg"
            decimal
            value={set.weightKg === null ? null : kgToUnit(set.weightKg, unit)}
            display={(v) => String(Math.round(v * 100) / 100)}
            placeholder={unit}
            label={`Weight in ${unit}, set ${label}, ${name}`}
            onCommit={(v) =>
              void updateSet(set.id, { weightKg: v === null ? null : unitToKg(v, unit) })
            }
          />
          <span className="text-xs text-muted-foreground">{unit}</span>
        </div>
      )}
      {fields.map((f) => {
        const v = set[f.key]
        return (
          <div key={f.key} className="flex items-center gap-1.5">
            <NumberField
              field={f.key}
              decimal={f.decimal}
              value={v == null ? null : f.fromStored(v)}
              placeholder={f.header.toLowerCase()}
              label={`${f.spoken[0]!.toUpperCase()}${f.spoken.slice(1)}, set ${label}, ${name}`}
              onCommit={(x) =>
                void updateSet(set.id, { [f.key]: x === null ? null : f.toStored(x) })
              }
            />
            <span className="text-xs text-muted-foreground">{f.header.toLowerCase()}</span>
          </div>
        )
      })}
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Delete set ${label}`}
        onClick={() =>
          void deleteWithUndo(
            'Set deleted',
            () => snapshotSet(set.id),
            () => removeSet(set.id),
          )
        }
      >
        <Trash2 className="text-muted-foreground" />
      </Button>
    </div>
  )
}
