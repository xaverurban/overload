import { afterEach, describe, expect, it, vi } from 'vitest'
import { newId } from './ids'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('returns a v4 uuid', () => {
    expect(newId()).toMatch(UUID)
  })

  it('falls back when randomUUID is unavailable (insecure LAN context)', () => {
    vi.stubGlobal('isSecureContext', false)
    const ids = new Set(Array.from({ length: 100 }, newId))
    expect(ids.size).toBe(100)
    for (const id of ids) expect(id).toMatch(UUID)
  })
})
