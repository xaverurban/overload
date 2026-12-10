import type { DBCore, DBCoreMutateRequest, DBCoreTransaction, Middleware } from 'dexie'
import { DIRTY, REV, SYNC_TABLES } from './tables'

/**
 * Change tracking for sync (the "outbox"). Every local add/put on a synced table marks the
 * row `_dirty: 1` and stamps `_rev` (a per-device, always-increasing millisecond time) in the
 * same write, so no change can slip between "saved" and "queued". Writes made while applying
 * rows from the server run in a transaction tagged with REMOTE and are left unmarked.
 * Deletes are queued by the repositories as tombstones in `deletions`.
 */
export const REMOTE = Symbol('sync-remote')

let lastRev = 0
/** Milliseconds since epoch, strictly increasing within this device session. */
export function nextRev(): number {
  lastRev = Math.max(Date.now(), lastRev + 1)
  return lastRev
}

export function isRemote(trans: DBCoreTransaction): boolean {
  return !!(trans as unknown as Record<symbol, boolean>)[REMOTE]
}

/** Marks the native transaction so tracking ignores its writes (used when applying pulls). */
export function markRemote(idbtrans: unknown): void {
  ;(idbtrans as Record<symbol, boolean>)[REMOTE] = true
}

export const syncTracking: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'sync-tracking',
  create(down) {
    return {
      ...down,
      table(name) {
        const table = down.table(name)
        const spec = SYNC_TABLES[name]
        if (!spec) return table
        return {
          ...table,
          mutate(req: DBCoreMutateRequest) {
            if ((req.type === 'add' || req.type === 'put') && !isRemote(req.trans)) {
              const rev = nextRev()
              const values = req.values.map((v: Record<string, unknown>) =>
                spec.syncs(v) ? { ...v, [DIRTY]: 1, [REV]: rev } : v,
              )
              return table.mutate({ ...req, values } as DBCoreMutateRequest)
            }
            return table.mutate(req)
          },
        }
      },
    }
  },
}
