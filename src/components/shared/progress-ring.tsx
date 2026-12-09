import { useEffect, useState } from 'react'

interface ProgressRingProps {
  value: number
  max: number
  size?: number
  stroke?: number
  children?: React.ReactNode
  label: string
}

/**
 * Circular progress (weekly goal). Fills with the accent colour and animates with a plain CSS
 * transition (no animation library on the first screen); the global reduced-motion rule in
 * index.css turns the transition off.
 */
export function ProgressRing({
  value,
  max,
  size = 84,
  stroke = 9,
  children,
  label,
}: ProgressRingProps) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    // Start empty, then fill on the next frame so the ring animates in.
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={shown ? c * (1 - pct) : c}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
