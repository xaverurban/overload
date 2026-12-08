import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format } from 'date-fns'
import { useReducedMotion } from 'motion/react'
import { AXIS_TICK } from '@/components/charts/axis'
import { parseLocalDate } from '@/lib/dates'

export interface WeightChartRow {
  date: string
  /** Weigh-in that day (display unit), or null. */
  weight: number | null
  trend: number
  /** Planned weight that day (display unit), if a goal is set. */
  plan?: number
}

interface TooltipProps {
  active?: boolean
  payload?: { payload?: WeightChartRow }[]
  unit: string
}

function WeightTooltip({ active, payload, unit }: TooltipProps) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="rounded-md border bg-card-raised px-3 py-2 text-sm shadow-xl">
      <div className="text-xs text-muted-foreground">
        {format(parseLocalDate(row.date), 'EEE d MMM yyyy')}
      </div>
      <div className="mt-0.5 flex items-center gap-2">
        <span className="h-0.5 w-3 rounded-full bg-chart-1" aria-hidden />
        <span className="font-bold">
          {row.trend.toFixed(1)} {unit}
        </span>
        <span className="text-xs text-muted-foreground">trend</span>
      </div>
      {row.weight !== null && (
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-chart-1/60" aria-hidden />
          <span>
            {row.weight.toFixed(1)} {unit}
          </span>
          <span className="text-xs text-muted-foreground">weigh-in</span>
        </div>
      )}
      {row.plan !== undefined && (
        <div className="flex items-center gap-2">
          <span className="h-0 w-3 border-t border-dashed border-foreground/60" aria-hidden />
          <span>
            {row.plan.toFixed(1)} {unit}
          </span>
          <span className="text-xs text-muted-foreground">plan</span>
        </div>
      )}
    </div>
  )
}

/** Legend row: dots = weigh-ins, solid = trend, dashed = plan. */
export function WeightLegend({ showPlan }: { showPlan: boolean }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-chart-1/50" aria-hidden /> Weigh-ins
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded-full bg-chart-1" aria-hidden /> Trend
      </li>
      {showPlan && (
        <li className="flex items-center gap-1.5">
          <span
            className="h-0 w-4 border-t-[1.5px] border-dashed border-foreground/60"
            aria-hidden
          />{' '}
          Plan
        </li>
      )}
    </ul>
  )
}

export function WeightChart({
  data,
  unit,
  height = 220,
}: {
  data: WeightChartRow[]
  unit: string
  height?: number
}) {
  const reduce = useReducedMotion()
  const values = data.flatMap((r) => [r.weight, r.trend, r.plan]).filter((v) => v != null)
  const lo = Math.floor(Math.min(...values) - 0.5)
  const hi = Math.ceil(Math.max(...values) + 0.5)
  const showPlan = data.some((r) => r.plan !== undefined)
  const span = data.length
  const tickFormat = span > 200 ? 'MMM yy' : 'd MMM'

  return (
    <>
      <WeightLegend showPlan={showPlan} />
      <div style={{ height }} className="-ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border)' }}
              tick={AXIS_TICK}
              tickFormatter={(v: string) => format(parseLocalDate(v), tickFormat)}
              interval="preserveStartEnd"
              minTickGap={32}
            />
            <YAxis
              width={40}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              domain={[lo, hi]}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ stroke: 'var(--color-muted-foreground)', strokeWidth: 1 }}
              content={<WeightTooltip unit={unit} />}
            />
            {showPlan && (
              <Line
                dataKey="plan"
                stroke="var(--color-foreground)"
                strokeOpacity={0.55}
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            )}
            <Line
              dataKey="weight"
              stroke="none"
              dot={{ r: 3, fill: 'var(--color-chart-1)', fillOpacity: 0.5, strokeWidth: 0 }}
              activeDot={{
                r: 5,
                fill: 'var(--color-chart-1)',
                stroke: 'var(--color-card)',
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />
            <Line
              dataKey="trend"
              stroke="var(--color-chart-1)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={false}
              activeDot={false}
              isAnimationActive={!reduce}
              animationDuration={600}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}
