import { liveQuery } from 'dexie'
import type { Session } from '@supabase/supabase-js'
import { db } from '@/db/db'
import { getMeta } from '@/db/meta'
import { supabase } from './client'
import {
  hasData,
  localCounts,
  mergeWithAccount,
  remoteCountsSummary,
  replaceWithAccount,
  syncNow,
} from './engine'
import { SupabaseTransport } from './supabase-transport'
import { DIRTY, SYNC_TABLE_NAMES } from './tables'
import { getSyncState, setSyncState } from './store'

const INTERVAL_MS = 5 * 60_000
const DEBOUNCE_MS = 4000

let session: Session | null = null
let running = false
let again = false
let timer: ReturnType<typeof setInterval> | null = null
let debounce: ReturnType<typeof setTimeout> | null = null
let unsubscribeLocal: (() => void) | null = null

function transport(): SupabaseTransport {
  return new SupabaseTransport(supabase(), session!.user.id)
}

/** Runs one sync round in the background; overlapping requests coalesce into one more round. */
export async function requestSync(): Promise<void> {
  if (!session || getSyncState().choice) return
  if (running) {
    again = true
    return
  }
  if (!navigator.onLine) {
    setSyncState({ status: 'offline' })
    return
  }
  running = true
  setSyncState({ status: 'syncing', error: null })
  try {
    await syncNow(transport())
    setSyncState({
      status: 'synced',
      lastSyncAt: (await getMeta<string>('lastSyncAt')) ?? null,
    })
  } catch (e) {
    setSyncState({
      status: navigator.onLine ? 'error' : 'offline',
      error: e instanceof Error ? e.message : 'Sync failed',
    })
  } finally {
    running = false
    if (again) {
      again = false
      void requestSync()
    }
  }
}

/** First sign-in on this device: decide between upload, merge and replace. */
async function onSignedIn(s: Session): Promise<void> {
  session = s
  setSyncState({
    user: { id: s.user.id, email: s.user.email ?? null },
    lastSyncAt: (await getMeta<string>('lastSyncAt')) ?? null,
  })
  const syncedUser = await getMeta<string>('syncUserId')
  if (syncedUser === s.user.id) {
    startLoop()
    return
  }
  setSyncState({ status: 'syncing' })
  try {
    const [local, remote] = await Promise.all([
      localCounts(),
      transport().counts().then(remoteCountsSummary),
    ])
    if (!hasData(local)) {
      // Nothing to lose here: take the account's data.
      await replaceWithAccount(transport(), s.user.id)
      setSyncState({ status: 'synced', lastSyncAt: new Date().toISOString() })
      startLoop()
    } else {
      setSyncState({ choice: { local, remote }, status: 'synced' })
    }
  } catch (e) {
    setSyncState({ status: 'error', error: e instanceof Error ? e.message : 'Sync failed' })
  }
}

/** The person's answer to the first-sign-in question. */
export async function resolveChoice(choice: 'merge' | 'replace' | 'cancel'): Promise<void> {
  if (!session) return
  if (choice === 'cancel') {
    setSyncState({ choice: null })
    await supabase().auth.signOut()
    return
  }
  setSyncState({ choice: null, status: 'syncing' })
  try {
    if (choice === 'merge') await mergeWithAccount(transport(), session.user.id)
    else await replaceWithAccount(transport(), session.user.id)
    setSyncState({ status: 'synced', lastSyncAt: new Date().toISOString() })
    startLoop()
  } catch (e) {
    setSyncState({ status: 'error', error: e instanceof Error ? e.message : 'Sync failed' })
  }
}

function startLoop(): void {
  stopLoop()
  void requestSync()
  timer = setInterval(() => void requestSync(), INTERVAL_MS)
  // Push soon after any local change (finishing a workout, a weigh-in…).
  const sub = liveQuery(async () => {
    let n = 0
    for (const t of SYNC_TABLE_NAMES) n += await db.table(t).where(DIRTY).equals(1).count()
    return n + (await db.deletions.count())
  }).subscribe((pending) => {
    if (!pending) return
    if (debounce) clearTimeout(debounce)
    debounce = setTimeout(() => void requestSync(), DEBOUNCE_MS)
  })
  unsubscribeLocal = () => sub.unsubscribe()
}

function stopLoop(): void {
  if (timer) clearInterval(timer)
  if (debounce) clearTimeout(debounce)
  unsubscribeLocal?.()
  timer = null
  debounce = null
  unsubscribeLocal = null
}

/** Called once when the sync code loads. */
export async function start(): Promise<void> {
  setSyncState({ loading: true })
  const sb = supabase()
  sb.auth.onAuthStateChange((event, s) => {
    if (event === 'SIGNED_OUT' || !s) {
      session = null
      stopLoop()
      setSyncState({ user: null, status: 'signed-out', choice: null, error: null })
      return
    }
    if (event === 'SIGNED_IN' && (!session || session.user.id !== s.user.id)) {
      // Defer: supabase-js warns against awaiting other auth calls inside this callback.
      setTimeout(() => void onSignedIn(s), 0)
    } else session = s
  })
  const { data } = await sb.auth.getSession()
  if (data.session) await onSignedIn(data.session)
  setSyncState({ loading: false })

  addEventListener('online', () => void requestSync())
  addEventListener('offline', () => setSyncState({ status: 'offline' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void requestSync()
  })
}
