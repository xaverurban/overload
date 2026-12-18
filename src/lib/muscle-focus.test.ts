import { describe, expect, it } from 'vitest'
import { muscleFocus } from './muscle-focus'

const ex = (primaryMuscle: string, secondaryMuscles: string[] = []) => ({
  primaryMuscle,
  secondaryMuscles,
})

describe('muscleFocus', () => {
  it('shows the front for a push day, lighting what it works', () => {
    const f = muscleFocus([ex('chest', ['shoulders', 'triceps']), ex('shoulders'), ex('triceps')])!
    expect(f.view).toBe('anterior')
    expect(f.primary).toEqual(expect.arrayContaining(['chest', 'front-deltoids', 'triceps']))
  })

  it('shows the back for a pull day', () => {
    const f = muscleFocus([ex('lats', ['biceps']), ex('middle back'), ex('biceps')])!
    expect(f.view).toBe('posterior')
    expect(f.primary).toContain('upper-back')
    // Biceps are only on the front view, so they aren't drawn on the back.
    expect(f.primary).not.toContain('biceps')
  })

  it('keeps secondary-only muscles apart, and has nothing for an empty template', () => {
    const f = muscleFocus([ex('quadriceps', ['glutes', 'hamstrings']), ex('quadriceps')])!
    expect(f.view).toBe('anterior')
    expect(f.primary).toEqual(['quadriceps'])
    expect(muscleFocus([])).toBeNull()
  })
})
