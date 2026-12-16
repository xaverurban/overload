import type { YearReview } from '@/lib/year-review'

const W = 1080
const H = 1920
const FONT = '"Geist Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const C = { bg: '#0a0a0b', card: '#18181b', text: '#f4f4f5', muted: '#a1a1aa', lime: '#c6f432' }

export interface ReviewRow {
  label: string
  value: string
}

/** A 1080×1920 story image of the year's headline numbers. */
export async function drawReviewImage(
  review: YearReview,
  rows: ReviewRow[],
  appName: string,
): Promise<HTMLCanvasElement> {
  await document.fonts?.ready
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const pad = 88
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = C.lime
  ctx.font = `800 40px ${FONT}`
  ctx.fillText(`MY ${review.year}`, pad, 220)
  ctx.fillStyle = C.text
  ctx.font = `800 120px ${FONT}`
  ctx.fillText('in the gym', pad, 350)

  let y = 520
  for (const r of rows) {
    ctx.fillStyle = C.card
    ctx.beginPath()
    ctx.roundRect(pad, y - 96, W - pad * 2, 150, 28)
    ctx.fill()
    ctx.fillStyle = C.muted
    ctx.font = `600 32px ${FONT}`
    ctx.fillText(r.label, pad + 40, y - 30)
    ctx.fillStyle = C.text
    ctx.font = `800 54px ${FONT}`
    ctx.fillText(r.value, pad + 40, y + 30)
    y += 176
  }

  ctx.fillStyle = C.muted
  ctx.font = `500 30px ${FONT}`
  ctx.fillText('Logged with ' + appName, pad, H - 90)
  return canvas
}
