import { createContext, useContext, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { DEFAULT_SETTINGS } from '@/db/settings'
import type { Settings } from '@/db/types'

const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS)

/**
 * Loads the settings row reactively and holds rendering until it is read, so the app never
 * flashes kg before switching to lb. (null = no row yet → defaults; undefined = still loading.)
 */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const row = useLiveQuery(async () => (await db.settings.get('settings')) ?? null, [])
  const value = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(row ?? {}) }), [row])
  if (row === undefined) return null
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): Settings {
  return useContext(SettingsContext)
}
