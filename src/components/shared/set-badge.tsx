import { Trophy } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Trend } from '@/lib/compare'

export function TrendBadge({ trend, label }: { trend: Trend; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center rounded-full border px-1.5 text-[11px] font-bold shadow-sm',
        trend === 'up' && 'border-up/30 bg-card text-up',
        trend === 'down' && 'border-down/30 bg-card text-down',
        trend === 'same' && 'border-border bg-card text-muted-foreground',
      )}
    >
      {label}
    </span>
  )
}

export function PRBadge({ className, label = 'PR' }: { className?: string; label?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-0.5 rounded-full bg-gold px-1.5 text-[11px] font-extrabold text-black shadow-sm shadow-gold/40',
        className,
      )}
    >
      <Trophy className="size-3" strokeWidth={2.75} aria-hidden />
      {label}
    </span>
  )
}
