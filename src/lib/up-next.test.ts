import { describe, expect, it } from 'vitest'
import { upNextTemplate } from './up-next'

const now = new Date('2026-12-11T12:00:00Z')
const t = (id: string, createdAt: string, lastUsedAt?: string) => ({ id, createdAt, lastUsedAt })

describe('upNextTemplate', () => {
  it('rotates: the one done longest ago comes next', () => {
    const list = [
      t('push', '2026-10-01', '2026-12-09'),
      t('pull', '2026-10-01', '2026-12-07'),
      t('legs', '2026-10-01', '2026-12-05'),
    ]
    expect(upNextTemplate(list, now)?.id).toBe('legs')
  })

  it('starts a fresh plan with its first template', () => {
    const list = [t('a', '2026-12-11T10:00:00Z'), t('b', '2026-12-11T10:00:01Z')]
    expect(upNextTemplate(list, now)?.id).toBe('a')
  })

  it('ignores templates nobody has used for weeks', () => {
    const list = [t('old', '2025-01-01', '2025-06-01'), t('push', '2026-10-01', '2026-12-09')]
    expect(upNextTemplate(list, now)?.id).toBe('push')
    expect(upNextTemplate([t('old', '2025-01-01', '2025-06-01')], now)?.id).toBe('old')
    expect(upNextTemplate([], now)).toBeNull()
  })
})
