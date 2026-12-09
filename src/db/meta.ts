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
