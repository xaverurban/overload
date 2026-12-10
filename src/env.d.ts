/// <reference types="vite/client" />

declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Supabase project URL. Public; sync is off when unset. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon (publishable) key. Public by design: Row Level Security protects data. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Google OAuth "Web client" ID, used for native Google sign-in on Android. Public. */
  readonly VITE_GOOGLE_WEB_CLIENT_ID?: string
}
