import { ensureSeed } from '@/db/seed'
import { getMeta, setMeta } from '@/db/meta'

/**
 * Runs once before the first render: seeds the exercise library and asks the browser not to
 * evict our IndexedDB data. (Safari largely ignores persist(); backups are the real safety net.)
 */
export async function bootstrap(): Promise<void> {
  await ensureSeed()
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      const granted = await navigator.storage.persist()
      await setMeta('persistRequested', { at: new Date().toISOString(), granted })
    }
  } catch {
    // Not supported or not allowed: nothing else to do.
  }
}

export async function storagePersisted(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null
    return await navigator.storage.persisted()
  } catch {
    return (await getMeta<{ granted: boolean }>('persistRequested'))?.granted ?? null
  }
}
