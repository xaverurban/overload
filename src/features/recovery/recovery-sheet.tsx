import { useEffect, useRef } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useSettings } from '@/app/providers/settings'
import { regionsFor, type BodyMapMuscle } from '@/lib/muscle-map'
import { recoveryLevel, type GroupRecovery } from '@/lib/recovery'
import { cn } from '@/lib/cn'

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** body-highlighter regions by how tired they are: strong = recovering, light = nearly. */
function regions(byMuscle: Map<string, number>) {
  const recovering = new Set<BodyMapMuscle>()
  const nearly = new Set<BodyMapMuscle>()
  for (const [m, pct] of byMuscle) {
    const level = recoveryLevel(pct)
    for (const r of regionsFor(m))
      if (level === 'recovering') recovering.add(r)
      else if (level === 'nearly') nearly.add(r)
  }
  for (const r of recovering) nearly.delete(r)
  return { recovering: [...recovering], nearly: [...nearly] }
}

function HeatView({
  type,
  recovering,
  nearly,
  themeKey,
}: {
  type: 'anterior' | 'posterior'
  recovering: string[]
  nearly: string[]
  themeKey: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let instance: { destroy: () => void } | null = null
    let cancelled = false
    void import('body-highlighter').then(({ default: create }) => {
      if (cancelled) return
      const hot = cssVar('--down') || '#ff8a4c'
      const warm = cssVar('--warn') || '#fbbf24'
      instance = create({
        container: el,
        type,
        data: [
          { name: 'Nearly', muscles: nearly, frequency: 1 },
          { name: 'Recovering', muscles: recovering, frequency: 2 },
        ],
        highlightedColors: [warm, hot],
        bodyColor: cssVar('--muscle-base') || '#3f3f46',
        style: { width: '100%' },
        svgStyle: { width: '100%', height: 'auto' },
      })
    })
    return () => {
      cancelled = true
      instance?.destroy()
    }
  }, [type, recovering, nearly, themeKey])
  return <div ref={ref} className="w-full" />
}

const LEVEL_TEXT = { recovering: 'Recovering', nearly: 'Nearly there', fresh: 'Fresh' } as const

export default function RecoverySheet({
  open,
  onOpenChange,
  byMuscle,
  groups,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  byMuscle: Map<string, number>
  groups: GroupRecovery[]
}) {
  const { theme } = useSettings()
  const r = regions(byMuscle)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Muscle recovery" className="max-h-[92dvh]">
        {/* Focusable so keyboard users can scroll it: it holds no buttons. */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Recovery by muscle group"
          className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] focus-visible:outline-2 focus-visible:outline-ring"
        >
          <p className="text-sm text-muted-foreground">
            An estimate from the sets you logged in the last 7 days. Sleep, food and how hard the
            sets felt aren’t in it, so go by how you feel too.
          </p>
          <div className="mx-auto mt-4 grid max-w-xs grid-cols-2 gap-4" aria-hidden>
            <figure>
              <HeatView type="anterior" {...r} themeKey={theme} />
              <figcaption className="mt-1 text-center text-xs text-muted-foreground">
                Front
              </figcaption>
            </figure>
            <figure>
              <HeatView type="posterior" {...r} themeKey={theme} />
              <figcaption className="mt-1 text-center text-xs text-muted-foreground">
                Back
              </figcaption>
            </figure>
          </div>
          <p className="mt-2 flex justify-center gap-4 text-xs text-muted-foreground" aria-hidden>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-down" /> Recovering
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-warn" /> Nearly there
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: 'var(--muscle-base)' }}
              />{' '}
              Fresh
            </span>
          </p>
          <ul className="mt-5 space-y-2.5">
            {groups.map((g) => (
              <li key={g.group} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
                <span className="text-sm font-semibold">{g.group}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span
                    className={cn(
                      'block h-full rounded-full',
                      g.level === 'recovering'
                        ? 'bg-down'
                        : g.level === 'nearly'
                          ? 'bg-warn'
                          : 'bg-up',
                    )}
                    style={{ width: `${Math.max(4, g.pct)}%` }}
                  />
                </span>
                <span className="w-28 text-right text-xs text-muted-foreground">
                  {LEVEL_TEXT[g.level]} · {g.pct}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}
