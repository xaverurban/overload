import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createCustomExercise } from '@/db/exercises'
import type { Exercise } from '@/db/types'
import { EQUIPMENT, equipmentLabel, MUSCLES, muscleLabel } from '@/lib/muscles'

const selectClass =
  'h-11 w-full rounded-md border border-input bg-card px-3 text-[16px] text-foreground focus-visible:border-ring focus-visible:outline-none'

export function CreateExerciseForm({
  initialName = '',
  onCreated,
  onCancel,
}: {
  initialName?: string
  onCreated: (ex: Exercise) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialName)
  const [muscle, setMuscle] = useState<string>('chest')
  const [equipment, setEquipment] = useState<string>('barbell')
  const [saving, setSaving] = useState(false)

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setSaving(true)
        const ex = await createCustomExercise({ name, primaryMuscle: muscle, equipment })
        onCreated(ex)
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
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t px-5 pt-3 pb-3">
        <Button variant="secondary" onClick={onCancel}>
          Back
        </Button>
        <Button type="submit" disabled={!name.trim() || saving}>
          Create
        </Button>
      </div>
    </form>
  )
}
