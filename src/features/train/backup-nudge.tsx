import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { DatabaseBackup, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { getMeta, setMeta } from '@/db/meta'
import { useSyncState } from '@/sync/store'
import { daysSinceBackup, shouldNudgeBackup } from '@/lib/backup'

/** Gentle reminder: data lives only on this device, so back it up every couple of weeks. */
export function BackupNudge({ workouts }: { workouts: number }) {
  // Signed in, the log is kept in the cloud: no reminder needed.
  const { user } = useSyncState()
  const meta = useLiveQuery(async () => {
    const [lastBackupAt, snoozedUntil] = await Promise.all([
      getMeta<string>('lastBackupAt'),
      getMeta<string>('backupNudgeSnoozedUntil'),
    ])
    return { lastBackupAt, snoozedUntil }
  }, [])
  if (!meta || user) return null
  const now = new Date()
  if (!shouldNudgeBackup({ ...meta, workouts, now })) return null
  const days = daysSinceBackup(meta.lastBackupAt, now)

  return (
    <section
      aria-label="Backup reminder"
      className="flex items-center gap-3 rounded-lg border border-warn/40 bg-warn/10 py-2 pr-2 pl-3"
    >
      <DatabaseBackup className="size-5 shrink-0 text-warn" aria-hidden />
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <span className="font-semibold">
          {days === null ? 'Not backed up yet' : `Last backup ${days} days ago`}
        </span>
        <span className="block text-xs text-muted-foreground">Your log lives on this phone.</span>
      </p>
      <Link to="/settings" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
        Back up
      </Link>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Remind me next week"
        onClick={() =>
          void setMeta('backupNudgeSnoozedUntil', addDays(new Date(), 7).toISOString())
        }
      >
        <X />
      </Button>
    </section>
  )
}
