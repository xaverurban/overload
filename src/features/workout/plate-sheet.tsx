import { useState } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/providers/settings'
import { defaultBar, DEFAULT_PLATES, groupPlates, platesFor } from '@/lib/plates'

const fmt = (v: number) => String(Math.round(v * 100) / 100)

/** Plates per side for a target weight, drawn as a loaded bar end plus a plain list. */
export function PlateSheet({
  open,
  onOpenChange,
  target,
  equipment,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Target weight in the display unit. */
  target: number
  equipment?: string
}) {
  const settings = useSettings()
  const { unit } = settings
  const plates = settings.plateSet ?? DEFAULT_PLATES[unit].plates
  const barbell = settings.plateBar ?? DEFAULT_PLATES[unit].bar
  const initialBar = defaultBar(equipment, unit, barbell)
  const barOptions = [...new Set([barbell, initialBar, unit === 'kg' ? 15 : 35, 0])]
  const [bar, setBar] = useState(initialBar)
  const result = platesFor(target, { bar, plates })
  const largest = Math.max(...plates)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={`${fmt(target)} ${unit}`}
        description={bar ? `On a ${fmt(bar)} ${unit} bar` : 'No bar weight counted'}
      >
        <div className="space-y-5 px-5 pb-6">
          <div className="space-y-1.5">
            <span className="text-sm font-semibold">Bar</span>
            <Segmented<string>
              aria-label="Bar weight"
              size="sm"
              value={String(bar)}
              onValueChange={(v) => setBar(Number(v))}
              options={barOptions.map((b) => ({
                value: String(b),
                label: b === 0 ? 'None' : `${fmt(b)} ${unit}`,
              }))}
            />
          </div>

          {result.perSide.length === 0 ? (
            <p className="rounded-md bg-muted px-4 py-6 text-center text-sm">
              {target <= bar ? 'Just the bar.' : 'No plates needed.'}
            </p>
          ) : (
            <>
              {/* One side of the bar, plates from the collar outwards. Decorative. */}
              <div className="flex h-28 items-center justify-center gap-0.5" aria-hidden>
                <div className="h-3 w-10 rounded-l-sm bg-muted-foreground/40" />
                <div className="h-7 w-2 rounded-sm bg-muted-foreground/60" />
                {result.perSide.map((p, i) => (
                  <div
                    key={i}
                    className="grid w-4 place-items-center rounded-sm bg-chart-1 text-[9px] font-bold text-accent-foreground [writing-mode:vertical-rl]"
                    style={{ height: `${30 + (p / largest) * 70}%` }}
                  >
                    {fmt(p)}
                  </div>
                ))}
                <div className="h-3 w-8 rounded-r-sm bg-muted-foreground/40" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Each side</h3>
                <ul className="mt-1 text-lg font-bold">
                  {groupPlates(result.perSide).map(([p, n]) => (
                    <li key={p}>
                      {n} × {fmt(p)} {unit}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
          {result.short > 0 && (
            <p
              className="rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-sm"
              role="status"
            >
              Your plates can’t make exactly {fmt(target)} {unit}. Closest:{' '}
              <strong>
                {fmt(result.loaded)} {unit}
              </strong>
              .
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Plates available: {plates.map(fmt).join(', ')} {unit}. Change them in Settings.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  )
}
