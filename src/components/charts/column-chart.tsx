import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import { ChartTooltip } from './chart-tooltip'
import { AXIS_TICK, compactTick } from './axis'

/** Single-series column chart (weekly volume, workouts per week). */
export function ColumnChart({
  data,
  xKey,
  yKey,
  seriesName,
  format,
  height = 180,
  goal,
  allowDecimals = true,
}: {
  data: object[]
  xKey: string
  yKey: string
  seriesName: string
  format: (v: number) => string
  height?: number
  goal?: number
  allowDecimals?: boolean
}) {
  const reduce = useReducedMotion()
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          barCategoryGap="20%"
        >
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeWidth={1} />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-border)' }}
            tick={AXIS_TICK}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            width={40}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            tickFormatter={compactTick}
            allowDecimals={allowDecimals}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-muted)', opacity: 0.5 }}
            content={<ChartTooltip format={format} seriesName={seriesName} />}
          />
          <Bar
            dataKey={yKey}
            name={seriesName}
            fill="var(--color-chart-1)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={!reduce}
            animationDuration={500}
          />
          {goal !== undefined && (
            <ReferenceLine
              y={goal}
              stroke="var(--color-foreground)"
              strokeOpacity={0.6}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
