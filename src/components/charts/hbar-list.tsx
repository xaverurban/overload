import { motion, useReducedMotion } from 'motion/react'

/** Horizontal bars in plain HTML: label, bar (≤ 24px thick, 4px rounded end), value at the tip. */
export function HBarList({
  rows,
  format,
}: {
  rows: { label: string; value: number; title?: string }[]
  format: (v: number) => string
}) {
  const reduce = useReducedMotion()
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => (
        <li
          key={r.label}
          className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-sm"
          title={r.title ?? `${r.label}: ${format(r.value)}`}
        >
          <span className="truncate text-muted-foreground">{r.label}</span>
          <span className="flex items-center gap-2">
            {r.value > 0 && (
              <motion.span
                className="h-3.5 rounded-r-[4px] bg-chart-1"
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${(r.value / max) * 82}%` }}
                transition={{ duration: 0.5, delay: i * 0.03, ease: [0.2, 0.8, 0.2, 1] }}
                aria-hidden
              />
            )}
            <span className="shrink-0 text-xs font-semibold">{format(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
