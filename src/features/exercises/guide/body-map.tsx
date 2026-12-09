import { useEffect, useRef } from 'react'
import { useSettings } from '@/app/providers/settings'
import { muscleLabel } from '@/lib/muscles'
import { bodyMapRegions, type ShoulderFocus } from '@/lib/muscle-map'

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** One view (front or back) rendered by body-highlighter into a plain div. */
function BodyView({
  type,
  primary,
  secondary,
  themeKey,
}: {
  type: 'anterior' | 'posterior'
  primary: string[]
  secondary: string[]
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
      const strong = cssVar('--chart-1') || '#c6f432'
      instance = create({
        container: el,
        type,
        data: [
          { name: 'Secondary', muscles: secondary, frequency: 1 },
          { name: 'Primary', muscles: primary, frequency: 2 },
        ],
        // index 0 = secondary (frequency 1), index 1 = primary (frequency 2)
        highlightedColors: [`${strong}66`, strong],
        bodyColor: cssVar('--muscle-base') || '#3f3f46',
        style: { width: '100%' },
        svgStyle: { width: '100%', height: 'auto' },
      })
    })
    return () => {
      cancelled = true
      instance?.destroy()
    }
  }, [type, primary, secondary, themeKey])
  return <div ref={ref} className="w-full" />
}

/**
 * Front and back body map: primary muscles strongly, secondary lightly. The drawing is
 * decorative for screen readers; the muscle list below it carries the same information.
 */
export function BodyMap({
  primaryMuscles,
  secondaryMuscles,
  shoulderFocus,
}: {
  primaryMuscles: string[]
  secondaryMuscles: string[]
  shoulderFocus?: ShoulderFocus
}) {
  const { theme } = useSettings()
  const regions = bodyMapRegions(primaryMuscles, secondaryMuscles, shoulderFocus)
  const secondaryOnly = secondaryMuscles.filter((m) => !primaryMuscles.includes(m))
  return (
    <div>
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-4" aria-hidden>
        <figure>
          <BodyView type="anterior" {...regions} themeKey={theme} />
          <figcaption className="mt-1 text-center text-xs text-muted-foreground">Front</figcaption>
        </figure>
        <figure>
          <BodyView type="posterior" {...regions} themeKey={theme} />
          <figcaption className="mt-1 text-center text-xs text-muted-foreground">Back</figcaption>
        </figure>
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <dt className="mr-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <span className="size-2.5 rounded-full bg-chart-1" aria-hidden /> Primary
          </dt>
          {primaryMuscles.map((m) => (
            <dd key={m} className="rounded-full bg-muted px-2.5 py-1 font-semibold">
              {muscleLabel(m)}
            </dd>
          ))}
        </div>
        {secondaryOnly.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <dt className="mr-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <span className="size-2.5 rounded-full bg-chart-1/40" aria-hidden /> Secondary
            </dt>
            {secondaryOnly.map((m) => (
              <dd key={m} className="rounded-full bg-muted px-2.5 py-1">
                {muscleLabel(m)}
              </dd>
            ))}
          </div>
        )}
      </dl>
    </div>
  )
}
