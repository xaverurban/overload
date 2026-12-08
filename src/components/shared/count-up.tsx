import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'motion/react'

/** Number that counts up from 0 on mount. Renders the final value for reduced motion. */
export function CountUp({
  value,
  format = (v) => String(Math.round(v)),
  duration = 0.9,
}: {
  value: number
  format?: (v: number) => string
  duration?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce) {
      el.textContent = format(value)
      return
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = format(v)),
    })
    return () => controls.stop()
  }, [value, format, duration, reduce])
  return (
    <span ref={ref} aria-label={format(value)}>
      {format(reduce ? value : 0)}
    </span>
  )
}
