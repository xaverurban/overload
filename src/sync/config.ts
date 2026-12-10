/** Sync and accounts exist only in builds configured with a Supabase project. */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''
export const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ?? ''

export function syncConfigured(): boolean {
  return !!SUPABASE_URL && !!SUPABASE_ANON_KEY
}

/** Where supabase-js keeps the session: `sb-<project ref>-auth-token`. */
export function sessionStorageKey(): string {
  const ref = SUPABASE_URL.replace(/^https?:\/\//, '').split('.')[0]
  return `sb-${ref}-auth-token`
}

/**
 * Cheap check (no network, no supabase-js) for "this browser has signed in before", so the
 * sync code is only downloaded for people who use it. The Android app checks Preferences
 * after loading the sync module instead.
 */
export function maybeSignedIn(): boolean {
  try {
    return syncConfigured() && !!localStorage.getItem(sessionStorageKey())
  } catch {
    return false
  }
}
