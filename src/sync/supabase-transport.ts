import type { SupabaseClient } from '@supabase/supabase-js'
import { SYNC_TABLE_NAMES } from './tables'
import type { RemoteRow, SyncTransport } from './types'

const COLUMNS = 'table_name,id,data,client_updated_at,server_updated_at,deleted_at'

/** The real server: the `sync_rows` table, protected by Row Level Security. */
export class SupabaseTransport implements SyncTransport {
  private sb: SupabaseClient
  private userId: string

  constructor(sb: SupabaseClient, userId: string) {
    this.sb = sb
    this.userId = userId
  }

  async push(rows: RemoteRow[]): Promise<void> {
    const { error } = await this.sb.from('sync_rows').upsert(
      rows.map((r) => ({
        user_id: this.userId,
        table_name: r.table_name,
        id: r.id,
        data: r.data,
        client_updated_at: r.client_updated_at,
        deleted_at: r.deleted_at,
      })),
      { onConflict: 'user_id,table_name,id' },
    )
    if (error) throw new Error(error.message)
  }

  async pull(since: string | null, limit: number, offset: number): Promise<RemoteRow[]> {
    let q = this.sb.from('sync_rows').select(COLUMNS)
    if (since) q = q.gt('server_updated_at', since)
    const { data, error } = await q
      .order('server_updated_at', { ascending: true })
      .order('table_name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + limit - 1)
    if (error) throw new Error(error.message)
    return (data ?? []) as RemoteRow[]
  }

  async counts(): Promise<Record<string, number>> {
    const out: Record<string, number> = {}
    await Promise.all(
      SYNC_TABLE_NAMES.map(async (t) => {
        const { count, error } = await this.sb
          .from('sync_rows')
          .select('id', { count: 'exact', head: true })
          .eq('table_name', t)
          .is('deleted_at', null)
        if (error) throw new Error(error.message)
        out[t] = count ?? 0
      }),
    )
    return out
  }
}
