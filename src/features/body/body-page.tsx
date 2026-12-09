import { useState } from 'react'
import { format } from 'date-fns'
import { Download, EllipsisVertical, FileUp, Scale, Target } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChartCard } from '@/components/charts/chart-card'
import { useSettings } from '@/app/providers/settings'
import { emaTrend, expectedWeight, goalFromSettings, weeklyRate } from '@/lib/body'
import { weightsToCsv } from '@/lib/csv'
import { localDateKey, parseLocalDate } from '@/lib/dates'
import { downloadText } from '@/lib/download'
import { rangeStart, RANGES, type Range } from '@/lib/progress'
import { kgToUnit } from '@/lib/units'
import { cn } from '@/lib/cn'
import { announceMilestones } from '@/hooks/milestones'
import { BmiCard } from './bmi-card'
import { CsvImportSheet } from './csv-import-sheet'
import { GoalCard } from './goal-card'
import { GoalSheet } from './goal-sheet'
import { LogWeightCard } from './log-weight-card'
import { useBodyData } from './use-body-data'
import { WaistCard } from './waist-card'
import { WeighInList } from './weigh-in-list'
import { WeightChart, type WeightChartRow } from './weight-chart'

const r1 = (v: number) => Math.round(v * 10) / 10

export default function BodyPage() {
  const settings = useSettings()
  const { unit } = settings
  const data = useBodyData()
  const [range, setRange] = useState<Range>('3M')
  const [goalOpen, setGoalOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const today = localDateKey(new Date())
  const weights = data?.weights ?? []
  // Extend the trend to today so "trend weight" and the plan comparison are for today.
  const trend = emaTrend(weights, undefined, weights.length ? today : undefined)
  const trendKg = trend.at(-1)?.trendKg ?? null
  const rate = weeklyRate(trend)
  const goal = goalFromSettings(settings)

  const exportCsv = () => {
    if (weights.length === 0) return void toast('No weigh-ins to export yet')
    downloadText(`urban-workout-weights-${today}.csv`, weightsToCsv(weights), 'text/csv')
  }

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Body options"
        className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <EllipsisVertical className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setGoalOpen(true)}>
          <Target /> {goal ? 'Edit goal' : 'Set a goal'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setImportOpen(true)}>
          <FileUp /> Import CSV
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={exportCsv}>
          <Download /> Export CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const sheets = (
    <>
      <GoalSheet
        open={goalOpen}
        onOpenChange={setGoalOpen}
        settings={settings}
        currentKg={trendKg}
      />
      <CsvImportSheet
        open={importOpen}
        onOpenChange={setImportOpen}
        unit={unit}
        onImported={() => void announceMilestones()}
      />
    </>
  )

  if (!data) return null

  if (weights.length === 0)
    return (
      <>
        <PageHeader title="Body" trailing={menu} />
        <div className="space-y-3 px-4 pb-6">
          <LogWeightCard weights={weights} unit={unit} onLogged={() => void announceMilestones()} />
          <EmptyState
            icon={Scale}
            title="Your trend starts here"
            body="Log a weigh-in most mornings. After a week or two the trend line shows where you're really heading, without the daily noise."
            action={
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <FileUp /> Import from a CSV
              </Button>
            }
          />
        </div>
        {sheets}
      </>
    )

  const start = rangeStart(range, new Date())
  const startKey = start ? localDateKey(start) : ''
  const rows: WeightChartRow[] = trend
    .filter((p) => p.date >= startKey)
    .map((p) => ({
      date: p.date,
      weight: p.weightKg === null ? null : r1(kgToUnit(p.weightKg, unit)),
      trend: r1(kgToUnit(p.trendKg, unit)),
      ...(goal && p.date >= goal.startDate
        ? { plan: r1(kgToUnit(expectedWeight(goal, p.date), unit)) }
        : {}),
    }))
  const latest = weights.at(-1)!
  const rateDisplay = rate === null ? null : kgToUnit(rate, unit)

  return (
    <>
      <PageHeader title="Body" trailing={menu} />
      <div className="space-y-3 px-4 pb-6">
        <LogWeightCard weights={weights} unit={unit} onLogged={() => void announceMilestones()} />

        <section className="grid grid-cols-2 gap-2" aria-label="Trend summary">
          <div className="rounded-lg border bg-card px-3 py-3">
            <div className="text-2xl leading-tight font-extrabold tracking-tight nums-prop">
              {trendKg === null ? '—' : r1(kgToUnit(trendKg, unit)).toFixed(1)}
              <span className="ml-1 text-sm font-semibold text-muted-foreground">{unit}</span>
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">Trend weight</div>
          </div>
          <div className="rounded-lg border bg-card px-3 py-3">
            <div
              className={cn(
                'text-2xl leading-tight font-extrabold tracking-tight nums-prop',
                rateDisplay === null && 'text-muted-foreground',
              )}
            >
              {rateDisplay === null
                ? '—'
                : `${rateDisplay > 0.005 ? '+' : rateDisplay < -0.005 ? '−' : ''}${Math.abs(
                    rateDisplay,
                  ).toFixed(2)}`}
              <span className="ml-1 text-sm font-semibold text-muted-foreground">{unit}/wk</span>
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {rate === null ? 'Needs a week of data' : 'Average, last 4 weeks'}
            </div>
          </div>
        </section>

        <ChartCard
          title="Weight trend"
          subtitle="The trend smooths out water and food swings; it matters more than any single day."
          table={{
            columns: ['Date', `Weigh-in (${unit})`, `Trend (${unit})`, ...(goal ? ['Plan'] : [])],
            rows: rows
              .filter((r) => r.weight !== null)
              .reverse()
              .map((r) => [
                format(parseLocalDate(r.date), 'd MMM yyyy'),
                r.weight!.toFixed(1),
                r.trend.toFixed(1),
                ...(goal ? [r.plan === undefined ? '—' : r.plan.toFixed(1)] : []),
              ]),
          }}
        >
          <Segmented<Range>
            aria-label="Chart range"
            size="sm"
            className="mb-3"
            value={range}
            onValueChange={setRange}
            options={RANGES.map((r) => ({ value: r, label: r }))}
          />
          {rows.length < 2 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Log another day and the trend line appears.
            </p>
          ) : (
            <WeightChart data={rows} unit={unit} />
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Last weigh-in {format(parseLocalDate(latest.date), 'EEE d MMM')}:{' '}
            <span className="font-semibold text-foreground">
              {r1(kgToUnit(latest.weightKg, unit)).toFixed(1)} {unit}
            </span>
          </p>
        </ChartCard>

        <GoalCard
          goal={goal}
          trendKg={trendKg}
          rateKgPerWeek={rate}
          today={today}
          unit={unit}
          heightCm={settings.heightCm}
          onEdit={() => setGoalOpen(true)}
        />
        <BmiCard trendKg={trendKg} heightCm={settings.heightCm} />
        <WeighInList weights={weights} unit={unit} />
        <WaistCard entries={data.waist} unit={unit} />
      </div>
      {sheets}
    </>
  )
}
