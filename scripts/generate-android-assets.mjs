#!/usr/bin/env node
/**
 * Android launcher icon layers, themed (monochrome) icon, notification icon and splash, all
 * from the same mark as scripts/icon.svg. Then run:
 *   npx @capacitor/assets generate --android
 * which turns assets/*.png into every mipmap density. This script also writes the monochrome
 * and notification drawables, which that tool doesn't produce.
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const res = path.join(root, 'android', 'app', 'src', 'main', 'res')
const BG = '#0a0a0b'
const LIME = '#c6f432'

/** The mark alone (ring + chevron), centred in a `size` square, scaled to `scale` of it. */
function mark(size, colour, scale) {
  const s = (size * scale) / 360 // the mark is ~360 units wide in icon.svg
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${size / 2} ${size / 2}) scale(${s})">
      <circle r="150" fill="none" stroke="${colour}" stroke-width="56"/>
      <path d="M-62 40 L0 -26 L62 40" fill="none" stroke="${colour}" stroke-width="44"
        stroke-linecap="round" stroke-linejoin="round"/>
    </g></svg>`)
}

const png = (svg) => sharp(svg).png().toBuffer()
await mkdir(path.join(root, 'assets'), { recursive: true })

// Adaptive icon: the system masks a 108dp canvas to ~66dp, and the icon XML insets the layer
// by 16.7%, so the mark fills 72% of its canvas.
await writeFile(path.join(root, 'assets', 'icon-foreground.png'), await png(mark(1024, LIME, 0.72)))
await writeFile(
  path.join(root, 'assets', 'icon-background.png'),
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } })
    .png()
    .toBuffer(),
)
await writeFile(
  path.join(root, 'assets', 'icon-only.png'),
  await sharp(await readFile(path.join(here, 'icon.svg')))
    .resize(1024, 1024)
    .png()
    .toBuffer(),
)
for (const name of ['splash.png', 'splash-dark.png']) {
  await writeFile(
    path.join(root, 'assets', name),
    await sharp({ create: { width: 2732, height: 2732, channels: 4, background: BG } })
      .composite([{ input: await png(mark(2732, LIME, 0.22)) }])
      .png()
      .toBuffer(),
  )
}

// Themed (monochrome) icon layer: Android tints it, so only the alpha matters.
const mipmaps = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 }
for (const [density, px] of Object.entries(mipmaps)) {
  const dir = path.join(res, `mipmap-${density}`)
  await mkdir(dir, { recursive: true })
  await writeFile(
    path.join(dir, 'ic_launcher_monochrome.png'),
    await png(mark(px, '#ffffff', 0.72)),
  )
}

// Notification small icon: white on transparent, 24dp.
const notif = { mdpi: 24, hdpi: 36, xhdpi: 48, xxhdpi: 72, xxxhdpi: 96 }
for (const [density, px] of Object.entries(notif)) {
  const dir = path.join(res, `drawable-${density}`)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, 'ic_stat_notify.png'), await png(mark(px, '#ffffff', 0.92)))
}
console.log('wrote assets/*.png, monochrome mipmaps and notification icons')
