import { useSyncExternalStore } from 'react'
import { syncConfigured } from './config'
import type { DataCounts } from './engine'

export type SyncStatus = 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'

export interface SyncState {
  configured: boolean
  /** Still finding out whether a session exists. */
  loading: boolean
  user: { id: string; email: string | null } | null
  status: SyncStatus
  lastSyncAt: string | null
  error: string | null
  /** First sign-in on a device that has data, with an account that may have some too. */
  choice: { local: DataCounts; remote: DataCounts } | null
}

let state: SyncState = {
  configured: syncConfigured(),
  loading: false,
  user: null,
  status: 'signed-out',
  lastSyncAt: null,
  error: null,
  choice: null,
}
const listeners = new Set<() => void>()

export function getSyncState(): SyncState {
  return state
}

export function setSyncState(patch: Partial<SyncState>): void {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Sync status for screens. Light: doesn't load supabase-js. */
export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, getSyncState)
}

type Manager = typeof import('./manager')
let manager: Promise<Manager> | null = null

/** Loads and starts the sync code (supabase-js) the first time it's needed. */
export function loadSync(): Promise<Manager> {
  manager ??= import('./manager').then(async (m) => {
    await m.start()
    return m
  })
  return manager
}
