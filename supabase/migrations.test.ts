/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * Runs the real migration in PGlite (Postgres in WebAssembly) with a minimal stand-in for
 * Supabase's `auth` schema, then checks the conflict rule and row-level security.
 */
const ALICE = '00000000-0000-0000-0000-00000000000a'
const BOB = '00000000-0000-0000-0000-00000000000b'
let pg: PGlite

const as = async (user: string, sql: string, params: unknown[] = []) => {
  await pg.exec(`set role authenticated; set request.jwt.claim.sub = '${user}';`)
  try {
    return await pg.query(sql, params)
  } finally {
    await pg.exec('reset role;')
  }
}

beforeAll(async () => {
  pg = new PGlite()
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
  `)
  const sql = readFileSync(
    fileURLToPath(new URL('./migrations/20261210000000_sync_rows.sql', import.meta.url)),
    'utf8',
  )
  await pg.exec(sql)
})

const upsert = `insert into public.sync_rows (table_name, id, data, client_updated_at)
  values ($1, $2, $3, $4)
  on conflict (user_id, table_name, id) do update set data = excluded.data,
    client_updated_at = excluded.client_updated_at, deleted_at = excluded.deleted_at`

describe('sync_rows migration', () => {
  it('fills user_id from the session and stamps server time', async () => {
    await as(ALICE, upsert, ['settings', 'settings', { goal: 3 }, '2026-01-01T10:00:00Z'])
    const r = await as(ALICE, 'select user_id, server_updated_at from public.sync_rows')
    expect(r.rows).toHaveLength(1)
    expect((r.rows[0] as { user_id: string }).user_id).toBe(ALICE)
  })

  it('keeps the newer write when an older one arrives later (last write wins)', async () => {
    await as(ALICE, upsert, ['settings', 'settings', { goal: 5 }, '2026-01-01T12:00:00Z'])
    await as(ALICE, upsert, ['settings', 'settings', { goal: 4 }, '2026-01-01T11:00:00Z'])
    const r = await as(ALICE, `select data from public.sync_rows where id = 'settings'`)
    expect((r.rows[0] as { data: { goal: number } }).data.goal).toBe(5)
  })

  it('hides and protects other people’s rows', async () => {
    await as(BOB, upsert, ['bodyWeights', 'b1', { kg: 90 }, '2026-01-01T10:00:00Z'])
    expect((await as(ALICE, `select * from public.sync_rows where id = 'b1'`)).rows).toHaveLength(0)
    await as(ALICE, `update public.sync_rows set data = '{"kg":1}' where id = 'b1'`)
    await as(ALICE, `delete from public.sync_rows where id = 'b1'`)
    const bob = await as(BOB, `select data from public.sync_rows where id = 'b1'`)
    expect((bob.rows[0] as { data: { kg: number } }).data.kg).toBe(90)
    // Writing a row for someone else is refused outright.
    await expect(
      as(
        ALICE,
        `insert into public.sync_rows (user_id, table_name, id, data, client_updated_at)
         values ('${BOB}', 'x', 'y', '{}', now())`,
      ),
    ).rejects.toThrow(/row-level security/)
  })

  it('gives anonymous visitors nothing', async () => {
    await pg.exec('set role anon;')
    await expect(pg.query('select * from public.sync_rows')).rejects.toThrow(/permission denied/)
    await pg.exec('reset role;')
  })
})
