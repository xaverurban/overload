import { useId, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { importWeights } from '@/db/body'
import {
  detectDateOrder,
  guessColumns,
  hasNumericDates,
  looksLikeHeader,
  mapCsv,
  parseCsv,
  type DateOrder,
} from '@/lib/csv'
import { parseLocalDate } from '@/lib/dates'
import { kgToUnit, type Unit } from '@/lib/units'

export function CsvImportSheet({
  open,
  onOpenChange,
  unit,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  unit: Unit
  onImported?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Import weights from CSV"
        description="From a smart-scale or another app's export. Needs a date and a weight column."
      >
        <div className="overflow-y-auto px-5 pb-5">
          {open && (
            <Importer
              unit={unit}
              onDone={() => {
                onOpenChange(false)
                onImported?.()
              }}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

interface Loaded {
  name: string
  rows: string[][]
}

function Importer({ unit, onDone }: { unit: Unit; onDone: () => void }) {
  const [file, setFile] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  if (!file)
    return (
      <div className="space-y-3">
        <label
          htmlFor={inputId}
          className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center hover:bg-muted/50"
        >
          <FileUp className="size-7 text-muted-foreground" />
          <span className="font-semibold">Choose a CSV file</span>
          <span className="text-xs text-muted-foreground">
            Comma, semicolon or tab separated. Nothing leaves your phone.
          </span>
        </label>
        <input
          id={inputId}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            const rows = parseCsv(await f.text())
            if (rows.length === 0) setError("That file looks empty, or isn't a CSV.")
            else {
              setError(null)
              setFile({ name: f.name, rows })
            }
          }}
        />
        {error && (
          <p className="text-sm text-down" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  return <Mapper file={file} unit={unit} onBack={() => setFile(null)} onDone={onDone} />
}

function Mapper({
  file,
  unit: displayUnit,
  onBack,
  onDone,
}: {
  file: Loaded
  unit: Unit
  onBack: () => void
  onDone: () => void
}) {
  const { rows } = file
  const initial = useMemo(() => {
    const hasHeader = looksLikeHeader(rows[0] ?? [])
    const g = guessColumns(rows, hasHeader)
    const dates = rows.slice(hasHeader ? 1 : 0).map((r) => r[g.date] ?? '')
    return {
      hasHeader,
      ...g,
      numericDates: hasNumericDates(dates),
      detected: detectDateOrder(dates),
    }
  }, [rows])

  const [hasHeader, setHasHeader] = useState(initial.hasHeader)
  const [dateCol, setDateCol] = useState(initial.date)
  const [weightCol, setWeightCol] = useState(initial.weight)
  const [unit, setUnit] = useState<Unit>(initial.unit ?? displayUnit)
  const [dateOrder, setDateOrder] = useState<DateOrder>(initial.detected ?? 'dmy')
  const [overwrite, setOverwrite] = useState(false)
  const [busy, setBusy] = useState(false)

  const width = Math.max(...rows.map((r) => r.length))
  const header = rows[0] ?? []
  const colName = (i: number) =>
    hasHeader && header[i] ? header[i] : `Column ${i + 1} (${rows[hasHeader ? 1 : 0]?.[i] ?? ''})`
  const result = mapCsv(rows, { hasHeader, dateCol, weightCol, unit, dateOrder })
  const first = result.entries[0]
  const last = result.entries.at(-1)

  const select =
    'h-11 w-full rounded-md border bg-muted px-3 text-sm focus:border-ring focus:outline-none'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">{file.name}</span>
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 shrink-0 px-2 text-muted-foreground"
        >
          Change file
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="csv-header">First row is column names</Label>
        <Switch id="csv-header" checked={hasHeader} onCheckedChange={setHasHeader} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="csv-date">Date column</Label>
          <select
            id="csv-date"
            className={select}
            value={dateCol}
            onChange={(e) => setDateCol(Number(e.target.value))}
          >
            {Array.from({ length: width }, (_, i) => (
              <option key={i} value={i}>
                {colName(i)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csv-weight">Weight column</Label>
          <select
            id="csv-weight"
            className={select}
            value={weightCol}
            onChange={(e) => setWeightCol(Number(e.target.value))}
          >
            {Array.from({ length: width }, (_, i) => (
              <option key={i} value={i}>
                {colName(i)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Weights are in</Label>
        <Segmented<Unit>
          aria-label="Weight unit in file"
          value={unit}
          onValueChange={setUnit}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
      </div>
      {initial.numericDates && (
        <div className="space-y-1.5">
          <Label>Date format</Label>
          <Segmented<DateOrder>
            aria-label="Date format"
            value={dateOrder}
            onValueChange={setDateOrder}
            options={[
              { value: 'dmy', label: 'Day / month' },
              { value: 'mdy', label: 'Month / day' },
            ]}
          />
          {!initial.detected && (
            <p className="text-xs text-muted-foreground">
              Couldn't tell from the file. Check the preview dates look right.
            </p>
          )}
        </div>
      )}

      <div className="rounded-md border">
        <div className="border-b px-3 py-2 text-sm">
          {result.entries.length === 0 ? (
            <span className="text-down">No weigh-ins found with these columns.</span>
          ) : (
            <>
              <span className="font-bold">{result.entries.length} weigh-ins</span>
              {first && last && (
                <span className="text-muted-foreground">
                  {' '}
                  · {format(parseLocalDate(first.date), 'd MMM yyyy')} –{' '}
                  {format(parseLocalDate(last.date), 'd MMM yyyy')}
                </span>
              )}
            </>
          )}
          {(result.skipped > 0 || result.duplicates > 0) && (
            <p className="text-xs text-muted-foreground">
              {result.skipped > 0 && `${result.skipped} unreadable rows skipped. `}
              {result.duplicates > 0 &&
                `${result.duplicates} extra same-day readings skipped (first one kept).`}
            </p>
          )}
        </div>
        {result.entries.length > 0 && (
          <table className="w-full text-sm">
            <caption className="sr-only">Preview</caption>
            <tbody className="divide-y">
              {result.entries.slice(-5).map((e) => (
                <tr key={e.date}>
                  <td className="px-3 py-1.5">
                    {format(parseLocalDate(e.date), 'EEE d MMM yyyy')}
                  </td>
                  <td className="px-3 py-1.5 text-right font-semibold">
                    {(Math.round(kgToUnit(e.weightKg, displayUnit) * 10) / 10).toFixed(1)}{' '}
                    {displayUnit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="csv-overwrite">Replace days you already logged</Label>
        <Switch id="csv-overwrite" checked={overwrite} onCheckedChange={setOverwrite} />
      </div>

      <Button
        className="w-full"
        size="lg"
        disabled={result.entries.length === 0 || busy}
        onClick={async () => {
          setBusy(true)
          try {
            const r = await importWeights(result.entries, overwrite)
            const parts = [`${r.added} added`]
            if (r.updated) parts.push(`${r.updated} replaced`)
            if (r.kept) parts.push(`${r.kept} existing days kept`)
            toast.success(`Imported: ${parts.join(', ')}`)
            onDone()
          } finally {
            setBusy(false)
          }
        }}
      >
        Import {result.entries.length || ''} weigh-ins
      </Button>
    </div>
  )
}
