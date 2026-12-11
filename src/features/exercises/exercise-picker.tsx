import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Info, Plus, Search } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { db } from '@/db/db'
import { recentExerciseIds } from '@/db/exercises'
import type { Exercise } from '@/db/types'
import { equipmentLabel, MUSCLE_GROUPS, muscleGroup, type MuscleGroup } from '@/lib/muscles'
import { searchExercises } from '@/lib/exercise-search'
import { cn } from '@/lib/cn'
import aliases from '@/data/exercise-aliases.json'
import { useGuide } from '@/app/providers/guide'
import { ExerciseForm } from './exercise-form'

/** Equipment filters, most common first. */
const PICKER_EQUIPMENT = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
  'smith machine',
  'kettlebell',
  'ez bar',
  'band',
]

interface ExercisePickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (exerciseIds: string[]) => void
  title?: string
  /** Exercise ids already in the workout/template; shown with a subtle marker. */
  existingIds?: string[]
  /** One tap picks one exercise (used to swap an exercise). */
  single?: boolean
  /** Muscle-group filter to start with. */
  initialGroup?: MuscleGroup | null
}

export function ExercisePicker({
  open,
  onOpenChange,
  onAdd,
  title = 'Add exercises',
  existingIds = [],
  single = false,
  initialGroup = null,
}: ExercisePickerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={title} className="h-[92dvh]">
        {open && (
          <PickerBody
            existingIds={existingIds}
            single={single}
            initialGroup={initialGroup}
            onAdd={(ids) => {
              onAdd(ids)
              onOpenChange(false)
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function PickerBody({
  onAdd,
  existingIds,
  single,
  initialGroup,
}: {
  onAdd: (ids: string[]) => void
  existingIds: string[]
  single: boolean
  initialGroup: MuscleGroup | null
}) {
  const exercises = useLiveQuery(() => db.exercises.filter((e) => !e.archivedAt).toArray(), [])
  const recent = useLiveQuery(() => recentExerciseIds(10), [])
  const favourites = useLiveQuery(
    async () => (await db.exerciseNotes.toArray()).filter((n) => n.favourite).map((n) => n.id),
    [],
  )
  const { openGuide } = useGuide()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(initialGroup)
  const [equip, setEquip] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const existing = useMemo(() => new Set(existingIds), [existingIds])

  const { favouriteList, recentList, allList } = useMemo(() => {
    const all = exercises ?? []
    const filtered = searchExercises(all, query, aliases).filter(
      (e) =>
        (!group || muscleGroup(e.primaryMuscle) === group) && (!equip || e.equipment === equip),
    )
    const byId = new Map(all.map((e) => [e.id, e]))
    const showRecent = !query && !group && !equip
    const pick = (ids: string[] | undefined) =>
      showRecent ? (ids ?? []).map((id) => byId.get(id)).filter((e): e is Exercise => !!e) : []
    const favouriteList = pick(favourites).sort((a, b) => a.name.localeCompare(b.name))
    return { favouriteList, recentList: pick(recent), allList: filtered }
  }, [exercises, recent, favourites, query, group, equip])

  const toggle = (id: string) =>
    single
      ? onAdd([id])
      : setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  if (creating) {
    return (
      <ExerciseForm
        initialName={query}
        onCancel={() => setCreating(false)}
        onSaved={(ex) => {
          setCreating(false)
          setQuery('')
          if (single) onAdd([ex.id])
          else setSelected((s) => [...s, ex.id])
        }}
      />
    )
  }

  const row = (e: Exercise) => {
    const isSel = selected.includes(e.id)
    return (
      <li key={e.id} className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => toggle(e.id)}
          aria-pressed={single ? undefined : isSel}
          className={cn(
            'flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2 text-left transition-colors',
            isSel ? 'bg-accent/15' : 'hover:bg-muted',
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">{e.name}</div>
            <div className="truncate text-xs text-muted-foreground">
              {muscleGroup(e.primaryMuscle) ?? e.primaryMuscle} · {equipmentLabel(e.equipment)}
              {e.isCustom && ' · Custom'}
              {existing.has(e.id) && ' · In workout'}
            </div>
          </div>
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors',
              single && 'hidden',
              isSel ? 'border-accent bg-accent text-accent-foreground' : 'border-input',
            )}
            aria-hidden
          >
            {isSel && <Check className="size-4" strokeWidth={3} />}
          </span>
        </button>
        <button
          type="button"
          onClick={() => openGuide(e.id)}
          aria-label={`How to do ${e.name}`}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Info className="size-5" />
        </button>
      </li>
    )
  }

  return (
    <>
      <div className="shrink-0 space-y-3 px-5 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search exercises"
            placeholder="Search exercises"
            className="pl-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div
          className="-mx-5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 pb-1"
          role="group"
          aria-label="Filter by muscle group"
        >
          {[null, ...MUSCLE_GROUPS].map((g) => (
            <button
              key={g ?? 'all'}
              type="button"
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
              className={cn(
                'h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors',
                group === g
                  ? 'border-foreground bg-foreground text-background'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {g ?? 'All'}
            </button>
          ))}
        </div>
        <div
          className="-mx-5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 pb-1"
          role="group"
          aria-label="Filter by equipment"
        >
          {[null, ...PICKER_EQUIPMENT].map((q) => (
            <button
              key={q ?? 'any'}
              type="button"
              aria-pressed={equip === q}
              onClick={() => setEquip(q)}
              className={cn(
                'h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors',
                equip === q
                  ? 'border-foreground bg-foreground text-background'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {q ? equipmentLabel(q) : 'Any equipment'}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {favouriteList.length > 0 && (
          <>
            <h3 className="px-3 pt-1 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Favourites
            </h3>
            <ul>{favouriteList.map(row)}</ul>
          </>
        )}
        {recentList.length > 0 && (
          <>
            <h3 className="px-3 pt-1 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Recent
            </h3>
            <ul>{recentList.map(row)}</ul>
          </>
        )}
        {(favouriteList.length > 0 || recentList.length > 0) && (
          <>
            <h3 className="px-3 pt-4 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
              All exercises
            </h3>
          </>
        )}
        <ul>{allList.map(row)}</ul>
        {allList.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No matches{query ? ` for “${query}”` : ''}. Create it as a custom exercise.
          </p>
        )}
        <div className="px-3 pt-3">
          <Button variant="outline" className="w-full" onClick={() => setCreating(true)}>
            <Plus /> Create custom exercise
          </Button>
        </div>
      </div>
      <div className={cn('shrink-0 border-t px-5 pt-3 pb-3', single && 'hidden')}>
        <Button
          size="lg"
          className="w-full"
          disabled={selected.length === 0}
          onClick={() => onAdd(selected)}
        >
          {selected.length === 0
            ? 'Select exercises'
            : `Add ${selected.length} exercise${selected.length === 1 ? '' : 's'}`}
        </Button>
      </div>
    </>
  )
}
