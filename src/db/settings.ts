import { db } from './db'
import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  updatedAt: new Date(0).toISOString(),
  unit: 'kg',
  weeklyWorkoutGoal: 3,
  defaultRestSec: 120,
  kgIncrement: 2.5,
  showRir: false,
  theme: 'dark',
  weekStartsOn: 1,
  restTimerSound: true,
}

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('settings')
  return { ...DEFAULT_SETTINGS, ...row }
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSettings()
    await db.settings.put({
      ...current,
      ...patch,
      id: 'settings',
      updatedAt: new Date().toISOString(),
    })
  })
}
