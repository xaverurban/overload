import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { Reorder, useDragControls } from 'motion/react'
import { GripVertical, Info, ListPlus, Plus, Trash2 } from 'lucide-react'
import { useGuide } from '@/app/providers/guide'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { BackButton } from '@/components/shared/back-button'
import { EmptyState } from '@/components/shared/empty-state'
import { NumberStepper } from '@/components/shared/number-stepper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { ExercisePicker } from '@/features/exercises/exercise-picker'
import { db } from '@/db/db'
import {
  createTemplate,
  deleteTemplate,
  TEMPLATE_COLOURS,
  TEMPLATE_EMOJIS,
  updateTemplate,
} from '@/db/templates'
import { exerciseName } from '@/db/exercises'
import type { Exercise, Template, TemplateExercise } from '@/db/types'
import { useSettings } from '@/app/providers/settings'
import { formatDuration } from '@/lib/dates'
import { parseDecimal } from '@/lib/units'
import { cn } from '@/lib/cn'

/** Draft item with a stable key for list reordering (an exercise may appear twice). */
interface DraftItem extends TemplateExercise {
  key: string
}

let keySeq = 0
const toDraft = (e: TemplateExercise): DraftItem => ({ ...e, key: `k${keySeq++}` })

export default function TemplateEditorPage() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const template = useLiveQuery(
    async () => (isNew ? null : ((await db.templates.get(id)) ?? null)),
    [id, isNew],
  )
  if (template === undefined) return null
  if (!isNew && template === null) {
    return (
      <>
        <PageHeader title="Template" leading={<BackButton />} showSettings={false} />
        <div className="px-4">
          <EmptyState icon={ListPlus} title="Template not found" body="It may have been deleted." />
        </div>
      </>
    )
  }
  return <Editor key={template?.id ?? 'new'} template={template} />
}

function Editor({ template }: { template: Template | null }) {
  const navigate = useNavigate()
  const settings = useSettings()
  const [name, setName] = useState(template?.name ?? '')
  const [colour, setColour] = useState(template?.colour ?? TEMPLATE_COLOURS[0])
  const [emoji, setEmoji] = useState<string | undefined>(template?.emoji ?? TEMPLATE_EMOJIS[0])
  const [items, setItems] = useState<DraftItem[]>(() =>
    [...(template?.exercises ?? [])].sort((a, b) => a.order - b.order).map(toDraft),
  )
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const exercises = useLiveQuery(
    async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])),
    [],
  )

  const update = (key: string, patch: Partial<TemplateExercise>) =>
    setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)))

  const save = async () => {
    const input = {
      name: name.trim() || 'Untitled',
      colour,
      emoji,
      exercises: items.map(({ key: _key, ...rest }, order) => ({ ...rest, order })),
    }
    if (template) {
      await updateTemplate(template.id, input)
      toast.success('Template saved')
    } else {
      await createTemplate(input)
      toast.success(`“${input.name}” created`)
    }
    navigate('/train', { replace: true })
  }

  return (
    <>
      <PageHeader
        title={template ? 'Edit template' : 'New template'}
        leading={<BackButton />}
        showSettings={false}
        trailing={
          <Button onClick={save} disabled={!name.trim() || items.length === 0}>
            Save
          </Button>
        }
      />
      <div className="space-y-6 px-4 pb-10">
        <div className="space-y-1.5">
          <Label htmlFor="tpl-name">Name</Label>
          <Input
            id="tpl-name"
            value={name}
            placeholder="e.g. Back & Shoulders"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium">Look</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Emoji">
            {TEMPLATE_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={emoji === e}
                aria-label={`Emoji ${e}`}
                onClick={() => setEmoji(e)}
                className={cn(
                  'grid size-11 place-items-center rounded-md text-xl transition',
                  emoji === e ? 'bg-muted ring-2 ring-foreground' : 'hover:bg-muted',
                )}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1" role="radiogroup" aria-label="Colour">
            {TEMPLATE_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={colour === c}
                aria-label={`Colour ${c}`}
                onClick={() => setColour(c)}
                className={cn(
                  'size-9 rounded-full transition',
                  colour === c && 'ring-2 ring-foreground ring-offset-2 ring-offset-background',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </fieldset>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium">Exercises</h2>
            <span className="text-xs text-muted-foreground">Drag to reorder</span>
          </div>
          {items.length === 0 ? (
            <EmptyState
              icon={ListPlus}
              title="Add your exercises"
              body="Pick what this session covers. You can set sets, reps and rest for each."
              action={
                <Button onClick={() => setPickerOpen(true)}>
                  <Plus /> Add exercises
                </Button>
              }
            />
          ) : (
            <>
              <Reorder.Group axis="y" values={items} onReorder={setItems} className="space-y-2">
                {items.map((item) => (
                  <TemplateRow
                    key={item.key}
                    item={item}
                    exercise={exercises?.get(item.exerciseId)}
                    defaultRest={settings.defaultRestSec}
                    onChange={(patch) => update(item.key, patch)}
                    onRemove={() => setItems((xs) => xs.filter((x) => x.key !== item.key))}
                  />
                ))}
              </Reorder.Group>
              <Button variant="outline" className="mt-3 w-full" onClick={() => setPickerOpen(true)}>
                <Plus /> Add exercises
              </Button>
            </>
          )}
        </section>

        {template && (
          <Button variant="danger-ghost" className="w-full" onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Delete template
          </Button>
        )}
      </div>

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        existingIds={items.map((i) => i.exerciseId)}
        onAdd={(ids) =>
          setItems((xs) => [
            ...xs,
            ...ids.map((exerciseId) =>
              toDraft({ exerciseId, order: 0, targetSets: 3, repRangeMin: 8, repRangeMax: 12 }),
            ),
          ])
        }
      />
      {template && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete “${template.name}”?`}
          description="Past workouts stay in your history."
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await deleteTemplate(template.id)
            toast('Template deleted')
            navigate('/train', { replace: true })
          }}
        />
      )}
    </>
  )
}

function TemplateRow({
  item,
  exercise,
  defaultRest,
  onChange,
  onRemove,
}: {
  item: DraftItem
  exercise: Exercise | undefined
  defaultRest: number
  onChange: (patch: Partial<TemplateExercise>) => void
  onRemove: () => void
}) {
  const { openGuide } = useGuide()
  const controls = useDragControls()
  const rest = item.restSec ?? exercise?.defaultRestSec ?? defaultRest
  const track = exercise?.trackType ?? 'reps'
  // Time exercises take a target in seconds; distance and cardio have no target.
  const targetUnit = track === 'time' ? 'seconds' : 'reps'
  const repInput = (field: 'repRangeMin' | 'repRangeMax', label: string) => (
    <Input
      aria-label={`${label} ${targetUnit} for ${exerciseName(exercise)}`}
      inputMode="numeric"
      className="h-10 w-12 px-1 text-center"
      value={item[field] ?? ''}
      placeholder="–"
      onChange={(e) => {
        const v = parseDecimal(e.target.value)
        onChange({ [field]: v === null ? undefined : Math.round(v) })
      }}
    />
  )
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      className="rounded-lg border bg-card"
    >
      <div className="flex items-center gap-1 py-1 pr-1 pl-0.5">
        <button
          type="button"
          aria-label={`Drag to reorder ${exerciseName(exercise)}`}
          className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing"
          onPointerDown={(e) => controls.start(e)}
        >
          <GripVertical className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => exercise && openGuide(exercise.id)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-left text-[15px] font-semibold"
        >
          <span className="truncate">{exerciseName(exercise)}</span>
          <Info className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">: how to do it</span>
        </button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${exerciseName(exercise)}`}
          onClick={onRemove}
        >
          <Trash2 className="text-muted-foreground" />
        </Button>
      </div>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 border-t px-3 py-3 text-sm">
        <span className="text-muted-foreground">Sets</span>
        <NumberStepper
          label="sets"
          value={item.targetSets}
          min={1}
          max={10}
          onChange={(targetSets) => onChange({ targetSets })}
          className="justify-self-end"
        />
        {(track === 'reps' || track === 'time') && (
          <>
            <span className="text-muted-foreground">
              {track === 'time' ? 'Time (seconds)' : 'Rep range'}
            </span>
            <div className="flex items-center gap-1.5 justify-self-end">
              {repInput('repRangeMin', 'Minimum')}
              <span className="text-muted-foreground">–</span>
              {repInput('repRangeMax', 'Maximum')}
            </div>
          </>
        )}
        <span className="text-muted-foreground">Rest</span>
        <NumberStepper
          label="rest"
          value={rest}
          step={15}
          min={0}
          max={600}
          format={formatDuration}
          onChange={(restSec) => onChange({ restSec })}
          className="justify-self-end"
        />
      </div>
    </Reorder.Item>
  )
}
