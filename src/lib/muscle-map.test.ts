import { describe, expect, it } from 'vitest'
import { bodyMapRegions, regionsFor, unmappedMuscles } from './muscle-map'

describe('muscle map', () => {
  it('maps every known muscle to a body-map region', () => {
    expect(unmappedMuscles()).toEqual([])
  })

  it('maps free-exercise-db names to regions', () => {
    expect(regionsFor('lats')).toEqual(['upper-back'])
    expect(regionsFor('glutes')).toEqual(['gluteal'])
    expect(regionsFor('shoulders')).toEqual(['front-deltoids', 'back-deltoids'])
    expect(regionsFor('shoulders', 'rear')).toEqual(['back-deltoids'])
    expect(regionsFor('nonsense')).toEqual([])
  })

  it('keeps primary and secondary regions apart', () => {
    // Lats and middle back both map to the upper back: primary wins.
    expect(bodyMapRegions(['lats'], ['middle back', 'biceps'])).toEqual({
      primary: ['upper-back'],
      secondary: ['biceps'],
    })
    expect(bodyMapRegions(['chest'], ['shoulders', 'triceps'], 'front')).toEqual({
      primary: ['chest'],
      secondary: ['front-deltoids', 'triceps'],
    })
  })
})
