import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cachedGuideImages, downloadGuideImages } from '@/hooks/offline-guides'
import { Section } from './section'
import { isNativeApp } from '@/native/platform'

/**
 * Web only: guide photos are cached as you view them. This downloads all of them (about
 * 5 MB) so every guide works offline. Hidden where the Cache API isn't available.
 */
export function OfflineGuides() {
  // The Android app bundles the photos, so this is for the website only.
  const supported = typeof window !== 'undefined' && 'caches' in window && !isNativeApp()
  const [status, setStatus] = useState<{ cached: number; total: number } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supported) return
    let live = true
    void cachedGuideImages().then((s) => live && setStatus(s))
    return () => {
      live = false
    }
  }, [supported])

  if (!supported || !status) return null
  const complete = status.cached >= status.total
  return (
    <Section title="Exercise guides">
      <div className="space-y-3 p-4">
        <div>
          <p className="font-medium" aria-live="polite">
            {complete
              ? 'All guide photos are saved for offline use'
              : `${status.cached} of ${status.total} guide photos saved offline`}
          </p>
          <p className="text-xs text-muted-foreground">
            Steps and muscle maps always work offline. Photos are saved as you view them, or all at
            once here (about 5 MB).
          </p>
        </div>
        {!complete && (
          <Button
            variant="secondary"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await downloadGuideImages((cached, total) => setStatus({ cached, total }))
                toast.success('Guide photos saved for offline use')
              } catch {
                toast.error('Download stopped', {
                  description: 'Check your connection and try again; finished photos are kept.',
                })
              } finally {
                setBusy(false)
              }
            }}
          >
            <Download /> {busy ? 'Downloading…' : 'Download all guide photos'}
          </Button>
        )}
      </div>
    </Section>
  )
}
