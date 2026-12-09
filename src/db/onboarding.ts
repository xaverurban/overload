import { db } from './db'
import { getMeta, setMeta } from './meta'

/**
 * Whether to show first-run onboarding: never finished or skipped, and nothing logged yet.
 * People who already have workouts, templates or weigh-ins (e.g. upgrading from v1) are
 * marked as onboarded instead.
 */
const FLAG = 'overload-onboarded'

export async function needsOnboarding(): Promise<boolean> {
  if (readFlag() || (await getMeta<string>('onboardedAt'))) return false
  const [workouts, templates, weights] = await Promise.all([
    db.workouts.count(),
    db.templates.count(),
    db.bodyWeights.count(),
  ])
  if (workouts + templates + weights > 0) {
    await markOnboarded()
    return false
  }
  return true
}

export async function markOnboarded(): Promise<void> {
  await setMeta('onboardedAt', new Date().toISOString())
  try {
    localStorage.setItem(FLAG, '1')
  } catch {
    // Storage unavailable: the database flag is enough.
  }
}

function readFlag(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(FLAG) === '1'
  } catch {
    return false
  }
}
