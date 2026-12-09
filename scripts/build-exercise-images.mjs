#!/usr/bin/env node
/**
 * Downloads the start/end photos for every built-in exercise from free-exercise-db
 * (public domain / Unlicense) and converts them to small WebP files in public/exercises/.
 *
 * Usage:
 *   node scripts/build-exercise-images.mjs [path/to/source-exercises.json]
 *
 * Output files are committed, so normal builds never need the network. Existing files are
 * skipped; delete public/exercises/ to rebuild everything. Each image is resized to 480px wide
 * and encoded at the highest WebP quality that stays under 40 KB.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { CURATED, slug } from './exercise-list.mjs'

const SOURCE_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json'
const IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'
const WIDTH = 480
const MAX_BYTES = 40 * 1024

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(here, '..', 'public', 'exercises')

async function loadSource(arg) {
  if (arg) return JSON.parse(await readFile(arg, 'utf8'))
  const res = await fetch(SOURCE_URL)
  if (!res.ok) throw new Error(`Download failed: ${res.status}`)
  return res.json()
}

async function encode(input) {
  for (const quality of [72, 64, 56, 48, 40]) {
    const out = await sharp(input)
      .resize({ width: WIDTH, withoutEnlargement: true })
      .webp({ quality, effort: 6 })
      .toBuffer()
    if (out.length <= MAX_BYTES) return out
  }
  throw new Error('Could not get under the size limit')
}

async function fetchWithRetry(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`${res.status} ${url}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (i >= tries) throw e
      await new Promise((r) => setTimeout(r, 500 * 2 ** i))
    }
  }
}

const source = await loadSource(process.argv[2])
const byName = new Map(source.map((e) => [e.name, e]))
await mkdir(outDir, { recursive: true })

let made = 0
let skipped = 0
const queue = []
for (const [name, display] of CURATED) {
  const src = byName.get(name)
  if (!src) throw new Error(`Not in source: ${name}`)
  src.images.slice(0, 2).forEach((img, i) => {
    queue.push({ url: IMAGE_BASE + img, file: path.join(outDir, `${slug(display)}-${i}.webp`) })
  })
}

// A few downloads at a time: polite to GitHub, still quick.
const CONCURRENCY = 6
let next = 0
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < queue.length) {
      const job = queue[next++]
      if (existsSync(job.file)) {
        skipped++
        continue
      }
      const webp = await encode(await fetchWithRetry(job.url))
      await writeFile(job.file, webp)
      made++
    }
  }),
)

let total = 0
let largest = 0
for (const job of queue) {
  const { size } = await stat(job.file)
  total += size
  largest = Math.max(largest, size)
}
console.log(
  `${queue.length} images (${made} new, ${skipped} kept): ${(total / 1024 / 1024).toFixed(2)} MB total, ` +
    `${Math.round(total / queue.length / 1024)} KB average, ${Math.round(largest / 1024)} KB largest`,
)
