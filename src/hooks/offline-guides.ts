import { allGuideImageUrls } from '@/features/exercises/guide/guide-data'

const CACHE = 'exercise-images'

/** How many guide images are already cached for offline use (web only). */
export async function cachedGuideImages(): Promise<{ cached: number; total: number }> {
  const urls = await allGuideImageUrls()
  if (!('caches' in window)) return { cached: 0, total: urls.length }
  const cache = await caches.open(CACHE)
  const keys = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
  const cached = urls.filter((u) => keys.has(new URL(u, location.href).pathname)).length
  return { cached, total: urls.length }
}

/**
 * Fetches every guide image into the same cache the service worker reads from, a few at a
 * time, reporting progress. Safe to run again: already-cached images are skipped.
 */
export async function downloadGuideImages(
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  const urls = await allGuideImageUrls()
  const cache = await caches.open(CACHE)
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
  const todo = urls.filter((u) => !have.has(new URL(u, location.href).pathname))
  let done = urls.length - todo.length
  onProgress(done, urls.length)
  let next = 0
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < todo.length) {
        const url = todo[next++]!
        const res = await fetch(url)
        if (res.ok) await cache.put(url, res)
        onProgress(++done, urls.length)
      }
    }),
  )
}
