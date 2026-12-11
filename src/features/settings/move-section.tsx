import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { format, parseISO } from 'date-fns'
import { FileDown, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useSettings } from '@/app/providers/settings'
import { planImport, runImport, workoutCsvRows, type ImportPlan } from '@/db/import-workouts'
import { workoutsToCsv } from '@/lib/csv'
import { localDateKey } from '@/lib/dates'
import { saveFile } from '@/lib/download'
import { parseWorkoutExport, type ImportSource } from '@/lib/workout-import'
import type { Unit } from '@/lib/units'
import { Section } from './section'

const SOURCE_NAME: Record<ImportSource, string> = { strong: 'Strong', hevy: 'Hevy' }

interface Pending {
  text: string
  source: ImportSource
  unit: Unit
  unitAssumed: boolean
  plan: ImportPlan
}

/** Bring history in from Strong or Hevy, and take every set out as a spreadsheet. */
export function MoveSection() {
  const fileId = useId()
  const navigate = useNavigate()
  const settings = useSettings()
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async (text: string, unit: Unit) => {
    const parsed = parseWorkoutExport(text, unit)
    if (!parsed.ok) {
      toast.error('Can’t import that file', { description: parsed.error })
      return
    }
    if (parsed.workouts.length === 0) {
      toast.error('No workouts found in that file')
      return
    }
    setPending({
      text,
      unit,
      source: parsed.source,
      unitAssumed: parsed.unitAssumed,
      plan: await planImport(parsed.workouts),
    })
  }

  const exportCsv = async () => {
    const rows = await workoutCsvRows()
    if (rows.length === 0) {
      toast('No finished workouts to export yet')
      return
    }
    const outcome = await saveFile(
      `urban-workout-sets-${localDateKey(new Date())}.csv`,
      workoutsToCsv(rows),
      'text/csv',
    )
    if (outcome !== 'cancelled') toast.success(`${rows.length} sets exported`)
  }

  const newExercises = pending
    ? [...pending.plan.exercises].filter(([, id]) => id === null).map(([name]) => name)
    : []
  const matched = pending ? pending.plan.exercises.size - newExercises.length : 0
  const day = (iso: string | null) => (iso ? format(parseISO(iso), 'd MMM yyyy') : '')

  return (
    <>
      <Section title="Move your history">
        <div className="space-y-3 p-4">
          <p className="text-xs text-muted-foreground">
            Coming from Strong or Hevy? Export your workouts as CSV in that app’s settings, then
            import the file here. Nothing is replaced, and workouts already here are skipped.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label
              htmlFor={fileId}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-muted px-4 text-[15px] font-semibold hover:bg-muted/80 has-focus-visible:ring-2 has-focus-visible:ring-ring [&_svg]:size-[18px]"
            >
              <FileUp /> Import CSV
            </label>
            <input
              id={fileId}
              type="file"
              accept=".csv,text/csv,text/comma-separated-values"
              className="sr-only"
              aria-label="Import workouts from Strong or Hevy"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) await load(await f.text(), settings.unit)
              }}
            />
            <Button variant="secondary" onClick={() => void exportCsv()}>
              <FileDown /> Export CSV
            </Button>
          </div>
        </div>
      </Section>

      <Sheet open={pending !== null} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <SheetContent
          title={pending ? `Import from ${SOURCE_NAME[pending.source]}` : 'Import'}
          className="max-h-[92dvh]"
        >
          {pending && (
            <div className="space-y-4 overflow-y-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {pending.plan.workouts.length === 0 ? (
                <p className="text-sm">
                  All {pending.plan.duplicates} workouts in this file are already in your log.
                </p>
              ) : (
                <ul className="space-y-1 rounded-md bg-muted px-3 py-2 text-sm">
                  <li>
                    <strong>{pending.plan.workouts.length}</strong> workouts,{' '}
                    <strong>{pending.plan.sets}</strong> sets
                  </li>
                  <li>
                    {day(pending.plan.firstAt)} to {day(pending.plan.lastAt)}
                  </li>
                  <li>
                    <strong>{matched}</strong> exercises matched
                    {newExercises.length > 0 && (
                      <>
                        , <strong>{newExercises.length}</strong> added as custom exercises
                      </>
                    )}
                  </li>
                  {pending.plan.duplicates > 0 && (
                    <li className="text-muted-foreground">
                      {pending.plan.duplicates} already here, skipped
                    </li>
                  )}
                </ul>
              )}

              {pending.unitAssumed && (
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold">Weights in this file are in</p>
                  <Segmented<Unit>
                    aria-label="Weight unit in the file"
                    value={pending.unit}
                    onValueChange={(u) => void load(pending.text, u)}
                    options={[
                      { value: 'kg', label: 'kg' },
                      { value: 'lb', label: 'lb' },
                    ]}
                  />
                </div>
              )}

              {newExercises.length > 0 && (
                <details className="rounded-md border px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    New custom exercises ({newExercises.length})
                  </summary>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Their muscle and equipment are guessed from the name. Fix them any time from the
                    exercise list.
                  </p>
                  <ul className="mt-2 list-disc space-y-0.5 pl-5">
                    {newExercises.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </details>
              )}

              <Button
                size="lg"
                className="w-full"
                disabled={busy || pending.plan.workouts.length === 0}
                onClick={async () => {
                  setBusy(true)
                  try {
                    const r = await runImport(pending.plan)
                    toast.success(`${r.workouts} workouts imported`)
                    setPending(null)
                    navigate('/history')
                  } catch {
                    toast.error('Import failed. Nothing was changed.')
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                <FileUp /> {busy ? 'Importing…' : 'Import'}
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
