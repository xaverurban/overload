/** Largest side of a stored exercise photo, in pixels. */
const MAX_SIDE = 720
/** Photos are kept under this size; larger ones stay on the device when sync arrives. */
export const PHOTO_MAX_BYTES = 150 * 1024

/** Approximate decoded size of a base64 data URL, in bytes. */
export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return Math.floor((base64.length * 3) / 4)
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error ?? new Error('Could not read the photo'))
    r.readAsDataURL(blob)
  })
}

/**
 * Shrinks a camera or gallery photo to at most 720px on its longest side and re-encodes it
 * (WebP, falling back to JPEG), lowering quality until it fits under 150 KB.
 */
export async function compressPhoto(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  let last: Blob | null = null
  for (const type of ['image/webp', 'image/jpeg']) {
    for (const quality of [0.82, 0.7, 0.58, 0.46, 0.34]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
      // Some browsers silently ignore WebP and return PNG; try JPEG then.
      if (!blob || blob.type !== type) break
      last = blob
      if (blob.size <= PHOTO_MAX_BYTES) return blobToDataUrl(blob)
    }
  }
  if (!last) throw new Error('This browser could not process the photo')
  return blobToDataUrl(last)
}
