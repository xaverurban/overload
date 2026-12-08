import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { DatabaseBackup } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { getMeta, setMeta } from '@/db/meta'
import { daysSinceBackup, shouldNudgeBackup } from '@/lib/backup'

/** Gentle reminder: data lives only on this device, so back it up every couple of weeks. */
export function BackupNudge({ workouts }: { workouts: number }) {
  const meta = useLiveQuery(async () => {
    const [lastBackupAt, snoozedUntil] = await Promise.all([
      getMeta<string>('lastBackupAt'),
      getMeta<string>('backupNudgeSnoozedUntil'),
    ])
    return { lastBackupAt, snoozedUntil }
  }, [])
  if (!meta) return null
  const now = new Date()
  if (!shouldNudgeBackup({ ...meta, workouts, now })) return null
  const days = daysSinceBackup(meta.lastBackupAt, now)

  return (
    <section
      aria-label="Backup reminder"
      className="flex items-start gap-3 rounded-lg border border-warn/40 bg-warn/10 p-4"
    >
      <DatabaseBackup className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {days === null ? 'Back up your training log' : `Last backup was ${days} days ago`}
        </p>
        <p className="text-sm text-muted-foreground">
          Your workouts live only on this phone. A backup file takes a few seconds.
        </p>
        <div className="mt-3 flex gap-2">
          <Link to="/settings" className={buttonVariants({ size: 'sm' })}>
            Back up now
          </Link>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              void setMeta('backupNudgeSnoozedUntil', addDays(new Date(), 7).toISOString())
            }
          >
            Remind me next week
          </Button>
        </div>
      </div>
    </section>
  )
}
