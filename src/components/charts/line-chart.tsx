import {
  CartesianGrid,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import { ChartTooltip } from './chart-tooltip'
import { AXIS_TICK, compactTick } from './axis'

/** Single-series line with ≥8px markers and a crosshair tooltip. */
export function TrendLine({
  data,
  xKey,
  yKey,
  seriesName,
  format,
  xFormat,
  height = 200,
}: {
  data: object[]
  xKey: string
  yKey: string
  seriesName: string
  format: (v: number) => string
  xFormat: (v: string | number) => string
  height?: number
}) {
  const reduce = useReducedMotion()
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <RLineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-border)' }}
            tick={AXIS_TICK}
            tickFormatter={xFormat}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            width={40}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            tickFormatter={compactTick}
            domain={['auto', 'auto']}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-muted-foreground)', strokeWidth: 1 }}
            content={
              <ChartTooltip
                format={format}
                seriesName={seriesName}
                labelFormat={(l) => xFormat(l)}
              />
            }
          />
          <Line
            dataKey={yKey}
            name={seriesName}
            stroke="var(--color-chart-1)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{
              r: 4,
              fill: 'var(--color-chart-1)',
              stroke: 'var(--color-card)',
              strokeWidth: 2,
            }}
            activeDot={{
              r: 6,
              fill: 'var(--color-chart-1)',
              stroke: 'var(--color-card)',
              strokeWidth: 2,
            }}
            isAnimationActive={!reduce}
            animationDuration={600}
            connectNulls
          />
        </RLineChart>
      </ResponsiveContainer>
    </div>
  )
}
