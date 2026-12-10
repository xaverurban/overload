import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js'
import { isNativeApp } from '@/native/platform'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config'

/** Android: keep the session in Capacitor Preferences (app storage the OS won't evict). */
const preferencesStorage: SupportedStorage = {
  async getItem(key) {
    const { Preferences } = await import('@capacitor/preferences')
    return (await Preferences.get({ key })).value
  },
  async setItem(key, value) {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key, value })
  },
  async removeItem(key) {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.remove({ key })
  },
}

let client: SupabaseClient | null = null

/**
 * The one Supabase client. The session persists (localStorage on the web, Preferences on
 * Android) and refreshes automatically, so people sign in once per device.
 */
export function supabase(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: !isNativeApp(),
      flowType: 'pkce',
      ...(isNativeApp() ? { storage: preferencesStorage } : {}),
    },
  })
  return client
}
