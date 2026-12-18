import { ART_3D } from '@/lib/art-3d'
import { formatSetShort } from '@/lib/sets'
import { format, parseISO } from 'date-fns'
import type { WorkoutStats } from '@/db/history'
import type { Exercise, PersonalRecord } from '@/db/types'
import { exerciseName } from '@/db/exercises'
import { bestSet } from '@/lib/calc'
import { formatDurationShort } from '@/lib/dates'
import { formatPRValue } from '@/lib/format'
import { MAJOR_PR_TYPES, prLabel } from '@/lib/prs'
import { formatWeight, kgToUnit, type Unit } from '@/lib/units'
import { isNativeApp } from '@/native/platform'

const W = 1080
const H = 1350
const C = {
  bg: '#0a0a0b',
  card: '#18181b',
  text: '#f4f4f5',
  muted: '#a1a1aa',
  lime: '#c6f432',
  gold: '#f5c542',
}
const FONT = '"Geist Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t}…`
}

/** Draws a 1080×1350 summary card: name, date, stats, exercises with best sets, and PRs. */
export async function drawShareCard(
  stats: WorkoutStats,
  exercises: Map<string, Exercise>,
  prs: PersonalRecord[],
  unit: Unit,
  appName: string,
): Promise<HTMLCanvasElement> {
  await document.fonts?.ready
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)
  const pad = 80

  ctx.fillStyle = C.lime
  ctx.font = `800 34px ${FONT}`
  ctx.fillText(appName.toUpperCase(), pad, 120)
  ctx.fillStyle = C.text
  ctx.font = `800 76px ${FONT}`
  ctx.fillText(ellipsize(ctx, stats.workout.name, W - pad * 2), pad, 220)
  ctx.fillStyle = C.muted
  ctx.font = `500 36px ${FONT}`
  ctx.fillText(format(parseISO(stats.workout.startedAt), 'EEEE d MMMM yyyy'), pad, 280)

  // Stat tiles.
  const tiles = [
    ['Duration', formatDurationShort(stats.durationSec)],
    [`Volume (${unit})`, Math.round(kgToUnit(stats.volume, unit)).toLocaleString('en-US')],
    ['Sets', String(stats.workingSets)],
  ] as const
  const tileW = (W - pad * 2 - 40) / 3
  tiles.forEach(([label, value], i) => {
    const x = pad + i * (tileW + 20)
    ctx.fillStyle = C.card
    ctx.beginPath()
    ctx.roundRect(x, 330, tileW, 170, 28)
    ctx.fill()
    ctx.fillStyle = C.text
    ctx.font = `800 60px ${FONT}`
    ctx.fillText(ellipsize(ctx, value, tileW - 56), x + 28, 425)
    ctx.fillStyle = C.muted
    ctx.font = `500 28px ${FONT}`
    ctx.fillText(label, x + 28, 470)
  })

  // Exercises with their best set.
  let y = 580
  ctx.font = `700 30px ${FONT}`
  ctx.fillStyle = C.muted
  ctx.fillText('EXERCISES', pad, y)
  y += 56
  const list = stats.exercises.filter((e) => e.sets.some((s) => s.completed))
  const maxRows = prs.length ? 6 : 9
  for (const e of list.slice(0, maxRows)) {
    const top = bestSet(e.sets.filter((s) => s.completed))
    const right =
      top && top.reps == null
        ? formatSetShort(top, (kg) => formatWeight(kg, unit, 1), unit).replace('—', '')
        : top?.weightKg
          ? `${formatWeight(top.weightKg, unit, 1)} ${unit} × ${top.reps ?? 0}`
          : top?.reps
            ? `${top.reps} reps`
            : ''
    ctx.font = `600 38px ${FONT}`
    ctx.fillStyle = C.text
    const rw = ctx.measureText(right).width
    ctx.fillText(
      ellipsize(ctx, exerciseName(exercises.get(e.we.exerciseId)), W - pad * 2 - rw - 40),
      pad,
      y,
    )
    ctx.fillStyle = C.muted
    ctx.fillText(right, W - pad - rw, y)
    y += 64
  }
  if (list.length > maxRows) {
    ctx.fillStyle = C.muted
    ctx.font = `500 32px ${FONT}`
    ctx.fillText(`+ ${list.length - maxRows} more`, pad, y)
    y += 56
  }

  // PRs, in gold.
  if (prs.length) {
    y += 24
    const trophy = await loadImage(ART_3D.trophy)
    if (trophy) ctx.drawImage(trophy, pad, y - 40, 48, 48)
    ctx.fillStyle = C.gold
    ctx.font = `800 34px ${FONT}`
    ctx.fillText(
      `${prs.length} PERSONAL RECORD${prs.length === 1 ? '' : 'S'}`,
      pad + (trophy ? 62 : 0),
      y,
    )
    y += 58
    const sorted = [...prs].sort(
      (a, b) => Number(!MAJOR_PR_TYPES.includes(a.type)) - Number(!MAJOR_PR_TYPES.includes(b.type)),
    )
    for (const p of sorted.slice(0, 3)) {
      ctx.font = `600 34px ${FONT}`
      ctx.fillStyle = C.text
      const value = formatPRValue(p, unit)
      const vw = ctx.measureText(value).width
      ctx.fillText(
        ellipsize(
          ctx,
          `${exerciseName(exercises.get(p.exerciseId))} · ${prLabel(p.type)}`,
          W - pad * 2 - vw - 40,
        ),
        pad,
        y,
      )
      ctx.fillStyle = C.gold
      ctx.fillText(value, W - pad - vw, y)
      y += 58
    }
  }

  ctx.fillStyle = C.muted
  ctx.font = `500 28px ${FONT}`
  ctx.fillText('Logged with ' + appName, pad, H - 70)
  return canvas
}

/** Loads an image for the canvas; null if it can't (the card is drawn without it). */
async function loadImage(src: string): Promise<HTMLImageElement | null> {
  const img = new Image()
  img.src = src
  try {
    await img.decode()
    return img
  } catch {
    return null
  }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not create the image'))),
      'image/png',
    ),
  )
}

/** Shares the card: native share sheet in the app, Web Share on phones, else a download. */
export async function shareCard(
  canvas: HTMLCanvasElement,
  title: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const fileName = `workout-${Date.now()}.png`
  if (isNativeApp()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ])
    const data = canvas.toDataURL('image/png').split(',')[1]!
    const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache })
    try {
      await Share.share({ title, files: [uri] })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  const blob = await toBlob(canvas)
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
