import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import type { DataCounts } from '@/sync/engine'
import { loadSync, useSyncState } from '@/sync/store'

const describe = (c: DataCounts) =>
  `${c.workouts} workout${c.workouts === 1 ? '' : 's'}, ${c.bodyWeights} weigh-in${c.bodyWeights === 1 ? '' : 's'}, ${c.templates} template${c.templates === 1 ? '' : 's'}`

/**
 * First sign-in on a device that already has data: upload it, merge it with the account,
 * or replace it with the account's copy. Shows the counts on both sides first.
 */
export function SyncChoiceDialog() {
  const { choice } = useSyncState()
  const [busy, setBusy] = useState(false)
  if (!choice) return null
  const remoteEmpty =
    choice.remote.workouts + choice.remote.bodyWeights + choice.remote.templates === 0
  const pick = async (c: 'merge' | 'replace' | 'cancel') => {
    setBusy(true)
    try {
      await (await loadSync()).resolveChoice(c)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && void pick('cancel')}>
      <SheetContent
        title={remoteEmpty ? 'Upload this device’s data?' : 'Your account already has data'}
        description="Choose what happens to the training log on this device."
      >
        <div className="space-y-3 px-5 pb-6">
          <dl className="space-y-2 rounded-lg border bg-card p-3 text-sm">
            <div>
              <dt className="text-xs font-semibold text-muted-foreground">On this device</dt>
              <dd className="font-semibold">{describe(choice.local)}</dd>
            </div>
            {!remoteEmpty && (
              <div>
                <dt className="text-xs font-semibold text-muted-foreground">In your account</dt>
                <dd className="font-semibold">{describe(choice.remote)}</dd>
              </div>
            )}
          </dl>
          {remoteEmpty ? (
            <Button size="lg" className="w-full" disabled={busy} onClick={() => void pick('merge')}>
              Upload and keep in sync
            </Button>
          ) : (
            <>
              <Button
                size="lg"
                className="h-auto w-full flex-col py-3"
                disabled={busy}
                onClick={() => void pick('merge')}
              >
                Merge both
                <span className="text-xs font-normal opacity-80">
                  Keeps everything from both; nothing is lost
                </span>
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="h-auto w-full flex-col py-3"
                disabled={busy}
                onClick={() => void pick('replace')}
              >
                Use the account’s data
                <span className="text-xs font-normal text-muted-foreground">
                  Replaces what’s on this device
                </span>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={() => void pick('cancel')}
          >
            Cancel and sign out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
