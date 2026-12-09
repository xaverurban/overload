import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { markOnboarded, needsOnboarding } from './onboarding'
import { logWeight } from './body'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
})

describe('onboarding', () => {
  it('shows once for a fresh install, then never after finishing or skipping', async () => {
    expect(await needsOnboarding()).toBe(true)
    await markOnboarded()
    expect(await needsOnboarding()).toBe(false)
  })

  it('is skipped for people who already have data', async () => {
    await logWeight('2026-01-01', 80)
    expect(await needsOnboarding()).toBe(false)
    expect(await db.meta.get('onboardedAt')).toBeDefined()
  })
})
