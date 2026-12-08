/** Saves text as a file via a temporary object URL (works offline, no server round-trip). */
export function downloadText(filename: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export type SaveOutcome = 'downloaded' | 'shared' | 'cancelled'

/**
 * Saves a file. In an installed app on iOS, where downloads are unreliable, it opens the share
 * sheet instead (Save to Files, AirDrop, Mail...). Elsewhere it downloads.
 */
export async function saveFile(filename: string, text: string, type: string): Promise<SaveOutcome> {
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (standalone && typeof navigator.canShare === 'function') {
    const file = new File([text], filename, { type })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename })
        return 'shared'
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
        // Share failed for another reason: fall back to a download.
      }
    }
  }
  downloadText(filename, text, type)
  return 'downloaded'
}
