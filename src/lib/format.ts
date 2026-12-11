import type { PRType } from '@/db/types'
import { formatWeight, kgToUnit, type Unit } from './units'
import { formatDistance, formatSeconds } from './track'

/** Big-number volume: "12,450 kg", "1.2 t" style is avoided; plain grouped digits read best. */
export function formatVolume(kg: number, unit: Unit): string {
  return `${Math.round(kgToUnit(kg, unit)).toLocaleString('en-US')} ${unit}`
}

export function formatPRValue(
  pr: { type: PRType; value: number; weightKg?: number },
  unit: Unit,
): string {
  switch (pr.type) {
    case 'weight':
    case 'e1rm':
      return `${formatWeight(pr.value, unit, 1)} ${unit}`
    case 'reps-at-weight':
      return `${pr.value} reps @ ${formatWeight(pr.weightKg ?? 0, unit)} ${unit}`
    case 'volume':
      return formatVolume(pr.value, unit)
    case 'duration':
      return formatSeconds(pr.value)
    case 'distance':
      return formatDistance(pr.value, unit)
  }
}

export function signedPct(pct: number): string {
  const r = Math.round(pct * 10) / 10
  return `${r > 0 ? '▲' : r < 0 ? '▼' : ''} ${Math.abs(r)}%`.trim()
}
