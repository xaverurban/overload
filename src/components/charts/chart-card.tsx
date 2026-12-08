import { cn } from '@/lib/cn'

export interface TableView {
  columns: string[]
  rows: (string | number)[][]
}

/** Card wrapper for a chart, with a collapsible table view so no value is hover-only. */
export function ChartCard({
  title,
  subtitle,
  action,
  table,
  children,
  className,
}: {
  title: string
  subtitle?: React.ReactNode
  action?: React.ReactNode
  table?: TableView
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-lg border bg-card p-4', className)} aria-label={title}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
      {table && table.rows.length > 0 && (
        <details className="group mt-2">
          <summary className="cursor-pointer py-1 text-xs font-semibold text-muted-foreground select-none hover:text-foreground">
            View as table
          </summary>
          <div className="mt-2 max-h-64 overflow-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-card-raised text-xs text-muted-foreground">
                <tr>
                  {table.columns.map((c, i) => (
                    <th key={c} className={cn('px-3 py-2 font-semibold', i > 0 && 'text-right')}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {table.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, j) => (
                      <td key={j} className={cn('px-3 py-1.5', j > 0 && 'text-right')}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}
