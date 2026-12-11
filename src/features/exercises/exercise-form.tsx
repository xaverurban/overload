import { useId, useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createCustomExercise, updateExercise } from '@/db/exercises'
import type { Exercise } from '@/db/types'
import { compressPhoto } from '@/hooks/photo'
import { EQUIPMENT, equipmentLabel, MUSCLES, muscleLabel } from '@/lib/muscles'
import { cn } from '@/lib/cn'
import { TRACK_TYPES, type TrackType } from '@/lib/track'
import type { LoadType } from '@/lib/load'

const selectClass =
  'h-11 w-full rounded-md border border-input bg-card px-3 text-[16px] text-foreground focus-visible:border-ring focus-visible:outline-none'

/**
 * Creates a custom exercise, or edits one (`existing`). Besides name, muscles and equipment,
 * custom exercises can have their own steps (one per line) and a photo.
 */
export function ExerciseForm({
  existing,
  initialName = '',
  onSaved,
  onCancel,
}: {
  existing?: Exercise
  initialName?: string
  onSaved: (ex: Exercise) => void
  onCancel: () => void
}) {
  const photoId = useId()
  const [name, setName] = useState(existing?.name ?? initialName)
  const [muscle, setMuscle] = useState<string>(existing?.primaryMuscle ?? 'chest')
  const [secondary, setSecondary] = useState<string[]>(existing?.secondaryMuscles ?? [])
  const [equipment, setEquipment] = useState<string>(existing?.equipment ?? 'barbell')
  const [loadType, setLoadType] = useState<LoadType>(existing?.loadType ?? 'weighted')
  const [track, setTrack] = useState<TrackType>(existing?.trackType ?? 'reps')
  const [stepsText, setStepsText] = useState((existing?.steps ?? []).join('\n'))
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo)
  const [busy, setBusy] = useState(false)

  const toggleSecondary = (m: string) =>
    setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setBusy(true)
        const steps = stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
        const fields = {
          name: name.trim(),
          primaryMuscle: muscle,
          equipment,
          secondaryMuscles: secondary.filter((m) => m !== muscle),
          steps,
          photo,
          loadType,
          trackType: track,
        }
        if (existing) {
          await updateExercise(existing.id, fields)
          toast.success('Exercise updated')
          onSaved({ ...existing, ...fields })
        } else {
          onSaved(await createCustomExercise(fields))
        }
      }}
    >
      <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
        <div className="space-y-1.5">
          <Label htmlFor="ex-name">Name</Label>
          <Input
            id="ex-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Landmine Press"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ex-muscle">Primary muscle</Label>
            <select
              id="ex-muscle"
              className={selectClass}
              value={muscle}
              onChange={(e) => setMuscle(e.target.value)}
            >
              {MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {muscleLabel(m)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ex-equipment">Equipment</Label>
            <select
              id="ex-equipment"
              className={selectClass}
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
            >
              {EQUIPMENT.map((m) => (
                <option key={m} value={m}>
                  {equipmentLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ex-track">Each set records</Label>
          <select
            id="ex-track"
            className={selectClass}
            value={track}
            onChange={(e) => setTrack(e.target.value as TrackType)}
          >
            {TRACK_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} ({t.hint.toLowerCase()})
              </option>
            ))}
          </select>
        </div>
        <div className={cn('space-y-1.5', track === 'cardio' && 'hidden')}>
          <Label htmlFor="ex-load">The weight you enter is</Label>
          <select
            id="ex-load"
            className={selectClass}
            value={loadType}
            onChange={(e) => setLoadType(e.target.value as LoadType)}
          >
            <option value="weighted">The weight lifted</option>
            <option value="bodyweight">Added to your bodyweight (dips, pull-ups)</option>
            <option value="assisted">Assistance (assisted machines, bands)</option>
          </select>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Also works (optional)</legend>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLES.filter((m) => m !== muscle).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={secondary.includes(m)}
                onClick={() => toggleSecondary(m)}
                className={cn(
                  'min-h-9 rounded-full border px-3 text-sm transition-colors',
                  secondary.includes(m)
                    ? 'border-foreground bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {muscleLabel(m)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="ex-steps">How to do it (optional, one step per line)</Label>
          <Textarea
            id="ex-steps"
            rows={4}
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder={'Set the seat to 4\nPull the handle to your chest\nLower slowly'}
          />
        </div>
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold">Photo (optional)</span>
          {photo ? (
            <div className="flex items-center gap-3">
              <img src={photo} alt="Exercise photo" className="h-20 w-28 rounded-md object-cover" />
              <Button
                type="button"
                variant="danger-ghost"
                size="sm"
                onClick={() => setPhoto(undefined)}
              >
                <Trash2 /> Remove
              </Button>
            </div>
          ) : (
            <>
              <label
                htmlFor={photoId}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-muted px-4 text-sm font-semibold hover:bg-muted/80 has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <Camera className="size-4" /> Take or choose a photo
              </label>
              <input
                id={photoId}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  try {
                    setBusy(true)
                    setPhoto(await compressPhoto(f))
                  } catch (err) {
                    toast.error("Couldn't use that photo", {
                      description: err instanceof Error ? err.message : undefined,
                    })
                  } finally {
                    setBusy(false)
                  }
                }}
              />
            </>
          )}
          <p className="text-xs text-muted-foreground">Stored on this device, compressed.</p>
        </div>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t px-5 pt-3 pb-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {existing ? 'Cancel' : 'Back'}
        </Button>
        <Button type="submit" disabled={!name.trim() || busy}>
          {existing ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  )
}
