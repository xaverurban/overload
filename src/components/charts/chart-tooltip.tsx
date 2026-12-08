interface Payload {
  value?: number | string
  name?: string
  payload?: Record<string, unknown>
}

/** Recharts tooltip body: value first (strong), label second. Text via React (escaped). */
export function ChartTooltip({
  active,
  payload,
  label,
  format,
  labelFormat,
  seriesName,
}: {
  active?: boolean
  payload?: Payload[]
  label?: string | number
  format: (v: number) => string
  labelFormat?: (label: string | number, row?: Record<string, unknown>) => string
  seriesName: string
}) {
  const p = payload?.[0]
  if (!active || !p || p.value === undefined) return null
  return (
    <div className="rounded-md border bg-card-raised px-3 py-2 shadow-xl">
      <div className="text-xs text-muted-foreground">
        {labelFormat ? labelFormat(label ?? '', p.payload) : label}
      </div>
      <div className="mt-0.5 flex items-center gap-2">
        <span className="h-0.5 w-3 rounded-full bg-chart-1" aria-hidden />
        <span className="font-bold">{format(Number(p.value))}</span>
        <span className="text-xs text-muted-foreground">{seriesName}</span>
      </div>
    </div>
  )
}
