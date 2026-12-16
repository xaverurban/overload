import { db } from './db'

export type MetaKey =
  | 'seedVersion'
  | 'lastBackupAt'
  | 'persistRequested'
  | 'restTimer'
  /** Ids of milestones already celebrated. */
  | 'milestones'
  /** ISO time until which the backup reminder stays hidden. */
  | 'backupNudgeSnoozedUntil'
  /** ISO time the first-run onboarding was finished or skipped. */
  | 'onboardedAt'
  /** Sync: server time of the newest row pulled (the pull cursor). */
  | 'syncCursor'
  /** Sync: the account this device last synced with. */
  | 'syncUserId'
  /** Sync: ISO time of the last successful sync. */
  | 'lastSyncAt'
  /** Strength levels: which standards to compare with ('men' | 'women' | 'off'). Never synced. */
  | 'strengthStandards'

export async function getMeta<T>(key: MetaKey): Promise<T | undefined> {
  const row = await db.meta.get(key)
  return row?.value as T | undefined
}

export async function setMeta(key: MetaKey, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

export async function deleteMeta(key: MetaKey): Promise<void> {
  await db.meta.delete(key)
}
