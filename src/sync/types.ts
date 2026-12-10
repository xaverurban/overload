/** One row as stored on the server (table `sync_rows`). */
export interface RemoteRow {
  table_name: string
  id: string
  /** The row as the app stores it (without local bookkeeping); null once deleted. */
  data: Record<string, unknown> | null
  /** When the change was made on its device; decides conflicts (last write wins). */
  client_updated_at: string
  /** Set by the server on every accepted write; drives the pull cursor. */
  server_updated_at?: string
  deleted_at: string | null
}

/** The server, as the sync engine sees it. Real: Supabase. Tests: an in-memory fake. */
export interface SyncTransport {
  /** Upserts rows; the server keeps whichever version has the newer client_updated_at. */
  push(rows: RemoteRow[]): Promise<void>
  /** Rows changed after `since` (exclusive), oldest first, one page at a time. */
  pull(since: string | null, limit: number, offset: number): Promise<RemoteRow[]>
  /** Live (not deleted) rows per table, for the first-sign-in choice. */
  counts(): Promise<Record<string, number>>
}
