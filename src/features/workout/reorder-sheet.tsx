import { useState } from 'react'
import { Reorder, useDragControls } from 'motion/react'
import { GripVertical } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'

interface Entry {
  id: string
  name: string
}

export function ReorderSheet({
  open,
  onOpenChange,
  entries,
  onSave,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  entries: Entry[]
  onSave: (orderedIds: string[]) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Reorder exercises" description="Drag the handles">
        {open && (
          <Body
            entries={entries}
            onSave={(ids) => {
              onSave(ids)
              onOpenChange(false)
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function Body({ entries, onSave }: { entries: Entry[]; onSave: (ids: string[]) => void }) {
  const [items, setItems] = useState(entries)
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <Reorder.Group axis="y" values={items} onReorder={setItems} className="space-y-2">
          {items.map((e) => (
            <Row key={e.id} entry={e} />
          ))}
        </Reorder.Group>
      </div>
      <div className="shrink-0 border-t px-5 py-3">
        <Button size="lg" className="w-full" onClick={() => onSave(items.map((i) => i.id))}>
          Done
        </Button>
      </div>
    </>
  )
}

function Row({ entry }: { entry: Entry }) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={entry}
      dragListener={false}
      dragControls={controls}
      className="flex items-center gap-2 rounded-md border bg-card-raised pr-3"
    >
      <button
        type="button"
        aria-label={`Drag ${entry.name}`}
        className="grid size-12 touch-none place-items-center text-muted-foreground"
        onPointerDown={(e) => controls.start(e)}
      >
        <GripVertical className="size-5" />
      </button>
      <span className="truncate font-semibold">{entry.name}</span>
    </Reorder.Item>
  )
}
