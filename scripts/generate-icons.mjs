#!/usr/bin/env node
/**
 * Renders scripts/icon.svg into the PNG icons the PWA manifest and iOS need.
 * Uses Playwright's Chromium. Run: node scripts/generate-icons.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const pub = path.join(here, '..', 'public')
const svg = await readFile(path.join(here, 'icon.svg'), 'utf8')
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/** padding: fraction of the canvas left as background around the icon (maskable safe zone). */
const targets = [
  { file: 'pwa-192x192.png', size: 192, padding: 0, square: false },
  { file: 'pwa-512x512.png', size: 512, padding: 0, square: false },
  { file: 'maskable-512x512.png', size: 512, padding: 0.12, square: true },
  { file: 'apple-touch-icon.png', size: 180, padding: 0.04, square: true },
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const t of targets) {
  const inner = Math.round(t.size * (1 - t.padding * 2))
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(`<!doctype html><html><body style="margin:0;background:${
    t.square ? '#0a0a0b' : 'transparent'
  };display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
    <img src="${dataUrl}" width="${inner}" height="${inner}"></body></html>`)
  await page.waitForFunction(() => document.querySelector('img').complete)
  const buf = await page.screenshot({ omitBackground: !t.square, type: 'png' })
  await writeFile(path.join(pub, t.file), buf)
  console.log('wrote', t.file)
}
await browser.close()
await writeFile(path.join(pub, 'favicon.svg'), svg)
console.log('wrote favicon.svg')
