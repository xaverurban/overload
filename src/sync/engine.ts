import { Dexie, type Table } from 'dexie'
import { db } from '@/db/db'
import { USER_DATA_TABLES } from '@/db/demo'
import { getMeta, setMeta } from '@/db/meta'
import { recomputeAllPRs } from '@/db/prs'
import { dataUrlBytes } from '@/hooks/photo'
import { DIRTY, MAX_SYNCED_PHOTO_BYTES, REV, SYNC_TABLES, SYNC_TABLE_NAMES } from './tables'
import { markRemote } from './tracking'
import type { RemoteRow, SyncTransport } from './types'

type AnyRow = Record<string, unknown>
const PAGE = 500
/** Pull a little before the cursor: rows committed out of order are caught; applying is idempotent. */
const CURSOR_OVERLAP_MS = 60_000
const TRAINING_TABLES = new Set(['workouts', 'workoutExercises', 'sets'])

const table = (name: string) => db.table(name) as Table<AnyRow, string>

/** The row as it goes to the server: no local bookkeeping, large photos left behind. */
function forUpload(name: string, row: AnyRow): AnyRow {
  const { [DIRTY]: _d, [REV]: _r, ...data } = row
  if (
    name === 'exercises' &&
    typeof data.photo === 'string' &&
    dataUrlBytes(data.photo) > MAX_SYNCED_PHOTO_BYTES
  ) {
    delete data.photo
  }
  return data
}

function revTime(row: AnyRow): string {
  const rev = typeof row[REV] === 'number' ? (row[REV] as number) : Date.now()
  return new Date(rev).toISOString()
}

/** Ids belonging to the workout in progress: it only syncs once finished. */
async function activeIds(): Promise<{ workouts: Set<string>; wes: Set<string> }> {
  const workouts = new Set(await db.workouts.where('status').equals('active').primaryKeys())
  const wes = new Set(
    workouts.size
      ? await db.workoutExercises
          .where('workoutId')
          .anyOf([...workouts])
          .primaryKeys()
      : [],
  )
  return { workouts, wes }
}

export interface PendingPush {
  rows: RemoteRow[]
  /** Local revision of each pushed row, to clear its flag only if unchanged since. */
  revs: Map<string, number>
  tombstoneIds: string[]
}

/** Everything waiting to upload: dirty rows (except the active workout) and tombstones. */
export async function collectPush(): Promise<PendingPush> {
  const active = await activeIds()
  const rows: RemoteRow[] = []
  const revs = new Map<string, number>()
  for (const name of SYNC_TABLE_NAMES) {
    const spec = SYNC_TABLES[name]!
    for (const row of await table(name).where(DIRTY).equals(1).toArray()) {
      if (!spec.syncs(row)) continue
      if (name === 'workouts' && active.workouts.has(row.id as string)) continue
      if (name === 'workoutExercises' && active.workouts.has(row.workoutId as string)) continue
      if (name === 'sets' && active.wes.has(row.workoutExerciseId as string)) continue
      const id = String(row[spec.key])
      rows.push({
        table_name: name,
        id,
        data: forUpload(name, row),
        client_updated_at: revTime(row),
        deleted_at: null,
      })
      revs.set(`${name}/${id}`, row[REV] as number)
    }
  }
  const tombstones = (await db.deletions.toArray()).filter((d) => SYNC_TABLES[d.table])
  for (const t of tombstones)
    rows.push({
      table_name: t.table,
      id: t.id,
      data: null,
      client_updated_at: t.deletedAt,
      deleted_at: t.deletedAt,
    })
  return { rows, revs, tombstoneIds: tombstones.map((t) => t.id) }
}

/** Uploads pending changes. On failure nothing is cleared, so it simply retries next time. */
export async function push(transport: SyncTransport): Promise<number> {
  const pending = await collectPush()
  if (pending.rows.length === 0) return 0
  for (let i = 0; i < pending.rows.length; i += PAGE)
    await transport.push(pending.rows.slice(i, i + PAGE))
  await db.transaction('rw', [...SYNC_TABLE_NAMES, 'deletions'], async () => {
    markRemote(Dexie.currentTransaction!.idbtrans)
    for (const [key, rev] of pending.revs) {
      const [name, id] = key.split('/') as [string, string]
      const row = await table(name).get(id)
      // Edited again while uploading? Keep it dirty for the next round.
      if (row && row[REV] === rev) {
        const { [DIRTY]: _d, ...clean } = row
        await table(name).put(clean)
      }
    }
    await db.deletions.bulkDelete(pending.tombstoneIds)
  })
  return pending.rows.length
}

/**
 * Applies server rows locally (last write wins per row): a local row with unsent changes
 * that are newer than the server's version is kept and will win on the next push.
 * Returns whether any training rows changed (so PRs need recomputing).
 */
export async function applyRemote(rows: RemoteRow[]): Promise<boolean> {
  let training = false
  await db.transaction('rw', SYNC_TABLE_NAMES, async () => {
    markRemote(Dexie.currentTransaction!.idbtrans)
    for (const r of rows) {
      const spec = SYNC_TABLES[r.table_name]
      if (!spec) continue
      const t = table(r.table_name)
      const local = await t.get(r.id)
      const remoteRev = Date.parse(r.client_updated_at)
      if (
        local &&
        local[DIRTY] &&
        typeof local[REV] === 'number' &&
        (local[REV] as number) > remoteRev
      )
        continue
      if (r.deleted_at || !r.data) {
        if (local) await t.delete(r.id)
      } else {
        // Keep a large local photo the server never received.
        const keepPhoto =
          r.table_name === 'exercises' && local?.photo && !('photo' in r.data)
            ? { photo: local.photo }
            : {}
        await t.put({ ...r.data, ...keepPhoto, [spec.key]: r.id, [REV]: remoteRev })
      }
      if (TRAINING_TABLES.has(r.table_name)) training = true
    }
  })
  return training
}

/** Downloads everything changed since the last pull and applies it. */
export async function pull(transport: SyncTransport): Promise<number> {
  const cursor = await getMeta<string>('syncCursor')
  const since = cursor ? new Date(Date.parse(cursor) - CURSOR_OVERLAP_MS).toISOString() : null
  let newest = cursor ?? null
  let applied = 0
  let training = false
  for (let offset = 0; ; offset += PAGE) {
    const page = await transport.pull(since, PAGE, offset)
    if (page.length === 0) break
    training = (await applyRemote(page)) || training
    applied += page.length
    for (const r of page)
      if (r.server_updated_at && (!newest || r.server_updated_at > newest))
        newest = r.server_updated_at
    if (page.length < PAGE) break
  }
  if (newest) await setMeta('syncCursor', newest)
  if (training) await recomputeAllPRs()
  return applied
}

/** One full round: upload local changes, then download the server's. */
export async function syncNow(
  transport: SyncTransport,
): Promise<{ pushed: number; pulled: number }> {
  const pushed = await push(transport)
  const pulled = await pull(transport)
  await setMeta('lastSyncAt', new Date().toISOString())
  return { pushed, pulled }
}

// ---- First sign-in on a device ----

export interface DataCounts {
  workouts: number
  bodyWeights: number
  templates: number
}

export async function localCounts(): Promise<DataCounts> {
  return {
    workouts: await db.workouts.where('status').equals('done').count(),
    bodyWeights: await db.bodyWeights.count(),
    templates: await db.templates.count(),
  }
}

export function remoteCountsSummary(c: Record<string, number>): DataCounts {
  return { workouts: c.workouts ?? 0, bodyWeights: c.bodyWeights ?? 0, templates: c.templates ?? 0 }
}

export const hasData = (c: DataCounts) => c.workouts + c.bodyWeights + c.templates > 0

/** Marks every syncing row as unsent, so the next push uploads this whole device. */
export async function markAllDirty(): Promise<void> {
  await db.transaction('rw', SYNC_TABLE_NAMES, async () => {
    for (const name of SYNC_TABLE_NAMES) {
      const spec = SYNC_TABLES[name]!
      const rows = (await table(name).toArray()).filter((r) => spec.syncs(r))
      // A normal (tracked) write: the middleware stamps _dirty and _rev.
      if (rows.length) await table(name).bulkPut(rows)
    }
  })
}

/** Upload this device's data, then pull anything else in the account (merge by id). */
export async function mergeWithAccount(transport: SyncTransport, userId: string): Promise<void> {
  await markAllDirty()
  await setMeta('syncCursor', null)
  await syncNow(transport)
  await setMeta('syncUserId', userId)
}

/** Replace this device's data with the account's copy. */
export async function replaceWithAccount(transport: SyncTransport, userId: string): Promise<void> {
  await db.transaction(
    'rw',
    [...USER_DATA_TABLES, 'exercises', 'settings', 'deletions', 'meta'],
    async () => {
      markRemote(Dexie.currentTransaction!.idbtrans)
      for (const name of USER_DATA_TABLES) await db.table(name).clear()
      await db.exercises.filter((e) => e.isCustom).delete()
      await db.settings.clear()
      await db.deletions.clear()
      await db.meta.bulkDelete(['milestones', 'syncCursor', 'restTimer'])
    },
  )
  await pull(transport)
  await recomputeAllPRs()
  await setMeta('lastSyncAt', new Date().toISOString())
  await setMeta('syncUserId', userId)
}
