import { useState } from 'react'
import { format } from 'date-fns'
import { ChevronRight, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { deleteWeight, logWeight } from '@/db/body'
import type { BodyWeight } from '@/db/types'
import { parseLocalDate } from '@/lib/dates'
import { kgToUnit, parseDecimal, unitToKg, type Unit } from '@/lib/units'

const r1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1)

/** Newest-first weigh-ins with the day-to-day change; tap to edit or delete. */
export function WeighInList({ weights, unit }: { weights: BodyWeight[]; unit: Unit }) {
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState<BodyWeight | null>(null)
  const newest = [...weights].reverse()
  const shown = showAll ? newest : newest.slice(0, 7)

  return (
    <section className="rounded-lg border bg-card" aria-label="Weigh-ins">
      <h2 className="px-4 pt-4 pb-1 font-bold">Weigh-ins</h2>
      <ul className="divide-y">
        {shown.map((w, i) => {
          const prev = newest[i + 1]
          const diff = prev ? kgToUnit(w.weightKg - prev.weightKg, unit) : null
          return (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => setEditing(w)}
                className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted/50"
              >
                <span className="flex-1 text-sm">
                  {format(parseLocalDate(w.date), 'EEE d MMM yyyy')}
                  {w.note && (
                    <span className="block truncate text-xs text-muted-foreground">{w.note}</span>
                  )}
                </span>
                {diff !== null && Math.abs(diff) >= 0.05 && (
                  <span className="text-xs text-muted-foreground">
                    {diff > 0 ? '+' : '−'}
                    {r1(Math.abs(diff))}
                  </span>
                )}
                <span className="w-20 text-right font-semibold">
                  {r1(kgToUnit(w.weightKg, unit))} {unit}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      {newest.length > 7 && (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="min-h-11 w-full border-t text-sm font-semibold text-accent-ink"
        >
          {showAll ? 'Show fewer' : `Show all ${newest.length}`}
        </button>
      )}
      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent
          title={editing ? format(parseLocalDate(editing.date), 'EEEE d MMMM yyyy') : 'Weigh-in'}
          description="Edit or delete this weigh-in."
        >
          <div className="overflow-y-auto px-5 pb-5">
            {editing && (
              <EditForm
                key={editing.id}
                entry={editing}
                unit={unit}
                onDone={() => setEditing(null)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  )
}

function EditForm({ entry, unit, onDone }: { entry: BodyWeight; unit: Unit; onDone: () => void }) {
  const [text, setText] = useState(r1(kgToUnit(entry.weightKg, unit)))
  const [note, setNote] = useState(entry.note)
  const v = parseDecimal(text)
  const kg = v === null ? null : unitToKg(v, unit)
  const valid = kg !== null && kg >= 20 && kg <= 400
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!valid || kg === null) return
        await logWeight(entry.date, Math.round(kg * 100) / 100, note.trim())
        toast.success('Weigh-in updated')
        onDone()
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="edit-weight">Weight ({unit})</Label>
        <Input
          id="edit-weight"
          inputMode="decimal"
          value={text}
          onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setText(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-note">Note</Label>
        <Input
          id="edit-note"
          value={note}
          placeholder="e.g. after a late dinner"
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="danger-ghost"
          onClick={async () => {
            await deleteWeight(entry.id)
            toast('Weigh-in deleted')
            onDone()
          }}
        >
          <Trash2 /> Delete
        </Button>
        <Button type="submit" disabled={!valid}>
          Save
        </Button>
      </div>
    </form>
  )
}
