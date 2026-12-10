import type { RemoteRow, SyncTransport } from './types'

/**
 * In-memory stand-in for the server, with the same rules as the real `sync_rows` table:
 * an upsert only replaces a row if its client_updated_at isn't older, and every accepted
 * write gets a new, increasing server_updated_at. Used by the sync tests.
 */
export class FakeTransport implements SyncTransport {
  rows = new Map<string, RemoteRow>()
  offline = false
  private clock = Date.parse('2026-01-01T00:00:00Z')

  private tick(): string {
    this.clock += 1000
    return new Date(this.clock).toISOString()
  }

  async push(rows: RemoteRow[]): Promise<void> {
    if (this.offline) throw new Error('offline')
    for (const r of rows) {
      const key = `${r.table_name}/${r.id}`
      const old = this.rows.get(key)
      if (old && r.client_updated_at < old.client_updated_at) continue
      this.rows.set(key, { ...structuredClone(r), server_updated_at: this.tick() })
    }
  }

  async pull(since: string | null, limit: number, offset: number): Promise<RemoteRow[]> {
    if (this.offline) throw new Error('offline')
    return [...this.rows.values()]
      .filter((r) => !since || r.server_updated_at! > since)
      .sort(
        (a, b) =>
          a.server_updated_at!.localeCompare(b.server_updated_at!) || a.id.localeCompare(b.id),
      )
      .slice(offset, offset + limit)
      .map((r) => structuredClone(r))
  }

  async counts(): Promise<Record<string, number>> {
    const out: Record<string, number> = {}
    for (const r of this.rows.values())
      if (!r.deleted_at) out[r.table_name] = (out[r.table_name] ?? 0) + 1
    return out
  }

  /** Simulates another device writing to the account. */
  seed(row: Omit<RemoteRow, 'server_updated_at'>): void {
    this.rows.set(`${row.table_name}/${row.id}`, { ...row, server_updated_at: this.tick() })
  }

  live(table: string): RemoteRow[] {
    return [...this.rows.values()].filter((r) => r.table_name === table && !r.deleted_at)
  }
}
