import { cn } from '@/lib/cn'

/** Stat tile: label · value (proportional digits) · optional delta. */
export function StatCard({
  label,
  value,
  delta,
  deltaTrend,
}: {
  label: string
  value: React.ReactNode
  delta?: React.ReactNode
  deltaTrend?: number
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-card px-3 py-3">
      <div className="truncate text-2xl leading-tight font-extrabold tracking-tight nums-prop">
        {value}
      </div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{label}</div>
      {delta && (
        <div
          className={cn(
            'mt-1 text-xs font-bold',
            (deltaTrend ?? 0) > 0 && 'text-up',
            (deltaTrend ?? 0) < 0 && 'text-down',
            !deltaTrend && 'text-muted-foreground',
          )}
        >
          {delta}
        </div>
      )}
    </div>
  )
}
