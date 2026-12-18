import { useEffect, useRef } from 'react'
import { useSettings } from '@/app/providers/settings'
import { muscleFocus } from '@/lib/muscle-focus'
import { cn } from '@/lib/cn'
import { Art3D } from './art-3d'

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/**
 * A template's icon: the body map zoomed into the muscles its exercises work, lit in the
 * template's colour (main muscles strong, secondary ones soft). An empty template shows a
 * lifter. The body-map library loads on demand, so the tile paints its tint first.
 */
export function MuscleTile({
  muscles,
  colour,
  className,
}: {
  muscles: { primaryMuscle: string; secondaryMuscles: string[] }[]
  colour: string
  className?: string
}) {
  const { theme } = useSettings()
  const ref = useRef<HTMLSpanElement>(null)
  const focus = muscleFocus(muscles)
  const key = JSON.stringify(focus)

  useEffect(() => {
    const el = ref.current
    if (!el || !focus) return
    let instance: { destroy: () => void } | null = null
    let cancelled = false
    void import('body-highlighter').then(({ default: create }) => {
      if (cancelled) return
      const bodyColor = cssVar('--muscle-base') || '#3a3a40'
      const host = document.createElement('div')
      el.replaceChildren(host)
      instance = create({
        container: host,
        type: focus.view,
        data: [
          { name: 'Secondary', muscles: focus.secondary, frequency: 1 },
          { name: 'Main', muscles: focus.primary, frequency: 2 },
        ],
        highlightedColors: [`${colour}80`, colour],
        bodyColor,
        style: { width: '100%', height: '100%' },
        svgStyle: { width: '100%', height: '100%' },
      })
      // Zoom into the lit muscles: their combined box, padded, square, never tighter than
      // a quarter of the body (so a single small muscle still reads as part of a body).
      const svg = host.querySelector('svg')
      if (!svg) return
      // Lit shapes are the ones not painted in the body colour. The library writes colours as
      // style fills, which the browser normalises (to rgb()), so normalise ours the same way.
      const shapes = [...svg.querySelectorAll<SVGGraphicsElement>('polygon, path')]
      const fillOf = (p: SVGGraphicsElement) => p.style.fill || p.getAttribute('fill') || ''
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      probe.style.fill = bodyColor
      const base = probe.style.fill
      const lit = shapes.filter((p) => fillOf(p) && fillOf(p) !== base)
      // Frame the main muscles (secondary ones are drawn softer, with alpha); a template with
      // only secondary work frames those instead.
      const main = lit.filter((p) => !fillOf(p).startsWith('rgba'))
      const framed = main.length > 0 ? main : lit
      const full = svg.viewBox.baseVal
      if (framed.length === 0 || !full?.height) return
      let x1 = Infinity,
        y1 = Infinity,
        x2 = -Infinity,
        y2 = -Infinity
      for (const p of framed) {
        const b = p.getBBox()
        x1 = Math.min(x1, b.x)
        y1 = Math.min(y1, b.y)
        x2 = Math.max(x2, b.x + b.width)
        y2 = Math.max(y2, b.y + b.height)
      }
      const side = Math.max(x2 - x1, y2 - y1, full.height * 0.25) * 1.12
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      svg.setAttribute('viewBox', `${cx - side / 2} ${cy - side / 2} ${side} ${side}`)
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    })
    return () => {
      cancelled = true
      instance?.destroy()
    }
    // `key` stands for `focus`; theme changes the body colour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, colour, theme])

  return (
    <span
      className={cn(
        'grid size-12 shrink-0 place-items-center overflow-hidden rounded-md',
        className,
      )}
      style={{ backgroundColor: `${colour}22` }}
      aria-hidden
    >
      {focus ? (
        <span ref={ref} className="block size-full" />
      ) : (
        <Art3D name="lifter" className="size-8" />
      )}
    </span>
  )
}
