import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { DatabaseBackup, FileUp, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import {
  builtInExerciseIds,
  createBackup,
  deleteAllData,
  markBackedUp,
  restoreBackup,
} from '@/db/backup'
import { loadDemoData } from '@/db/demo'
import { getMeta } from '@/db/meta'
import { daysSinceBackup, parseBackupText, type Backup, type BackupSummary } from '@/lib/backup'
import { localDateKey } from '@/lib/dates'
import { saveFile } from '@/lib/download'
import { Section } from './section'

/** Demo data is a dev/preview tool: shown in dev builds or with ?demo in the URL. */
const showDemo = import.meta.env.DEV || new URLSearchParams(location.search).has('demo')

function lastBackupText(lastBackupAt: string | undefined): string {
  const days = daysSinceBackup(lastBackupAt, new Date())
  if (days === null || !lastBackupAt) return 'Never backed up'
  if (days === 0) return 'Last backup: today'
  if (days === 1) return 'Last backup: yesterday'
  return `Last backup: ${days} days ago (${format(new Date(lastBackupAt), 'd MMM')})`
}

export function DataSection() {
  const navigate = useNavigate()
  const fileId = useId()
  const lastBackupAt = useLiveQuery(() => getMeta<string>('lastBackupAt'), [])
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ backup: Backup; summary: BackupSummary } | null>(null)
  const [confirmDemo, setConfirmDemo] = useState(false)
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0)
  const [typed, setTyped] = useState('')
  const overdue = (daysSinceBackup(lastBackupAt, new Date()) ?? Infinity) >= 14

  const backUp = async () => {
    setBusy(true)
    try {
      const backup = await createBackup()
      const outcome = await saveFile(
        `urban-workout-backup-${localDateKey(new Date())}.json`,
        JSON.stringify(backup),
        'application/json',
      )
      if (outcome === 'cancelled') return
      await markBackedUp()
      toast.success('Backup saved', {
        description: 'Keep it somewhere safe: cloud drive, email to yourself, or your computer.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Section title="Backup">
        <div className="space-y-3 p-4">
          <div>
            <p className={overdue ? 'font-semibold text-warn' : 'font-medium'}>
              {lastBackupText(lastBackupAt)}
            </p>
            <p className="text-xs text-muted-foreground">
              Your data lives only on this device. A backup file is the only way to move it to a new
              phone or recover it if the browser clears its storage.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={backUp} disabled={busy}>
              <DatabaseBackup /> Back up now
            </Button>
            <label
              htmlFor={fileId}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-muted px-4 text-[15px] font-semibold hover:bg-muted/80 has-focus-visible:ring-2 has-focus-visible:ring-ring [&_svg]:size-[18px]"
            >
              <FileUp /> Restore
            </label>
            <input
              id={fileId}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                const result = parseBackupText(await f.text(), await builtInExerciseIds())
                if (!result.ok)
                  toast.error("Can't restore that file", { description: result.error })
                else setPending({ backup: result.backup, summary: result.summary })
              }}
            />
          </div>
        </div>
      </Section>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Replace everything with this backup?"
        description="All workouts, templates, weigh-ins and settings on this device will be replaced. This can't be undone."
        confirmLabel="Restore"
        destructive
        onConfirm={async () => {
          if (!pending) return
          await restoreBackup(pending.backup)
          setPending(null)
          toast.success('Backup restored')
          navigate('/train')
        }}
      >
        {pending && (
          <ul className="space-y-1 rounded-md bg-muted px-3 py-2 text-sm">
            {pending.summary.exportedAt && (
              <li>
                Saved{' '}
                <strong>{format(new Date(pending.summary.exportedAt), 'd MMM yyyy, HH:mm')}</strong>
              </li>
            )}
            <li>
              <strong>{pending.summary.workouts}</strong> workouts,{' '}
              <strong>{pending.summary.sets}</strong> sets
            </li>
            <li>
              <strong>{pending.summary.templates}</strong> templates,{' '}
              <strong>{pending.summary.bodyWeights}</strong> weigh-ins
            </li>
            {pending.summary.customExercises > 0 && (
              <li>
                <strong>{pending.summary.customExercises}</strong> custom exercises
              </li>
            )}
            {pending.summary.orphansDropped > 0 && (
              <li className="text-muted-foreground">
                {pending.summary.orphansDropped} broken entries will be skipped.
              </li>
            )}
          </ul>
        )}
      </ConfirmDialog>

      {showDemo && (
        <Section title="Demo">
          <div className="p-3">
            <Button variant="secondary" className="w-full" onClick={() => setConfirmDemo(true)}>
              Load demo data
            </Button>
          </div>
          <ConfirmDialog
            open={confirmDemo}
            onOpenChange={setConfirmDemo}
            title="Load demo data?"
            description="This replaces your workouts, templates and weigh-ins with 16 weeks of sample data."
            confirmLabel="Load demo"
            destructive
            onConfirm={async () => {
              await loadDemoData()
              toast.success('Demo data loaded')
              navigate('/progress')
            }}
          />
        </Section>
      )}

      <Section title="Danger zone">
        <div className="p-3">
          <Button
            variant="danger-ghost"
            className="w-full"
            onClick={() => {
              setTyped('')
              setDeleteStep(1)
            }}
          >
            <Trash2 /> Delete all data
          </Button>
        </div>
      </Section>
      <ConfirmDialog
        open={deleteStep === 1}
        onOpenChange={(o) => !o && setDeleteStep((s) => (s === 1 ? 0 : s))}
        title="Delete all data?"
        description="Every workout, template, weigh-in, PR and setting on this device will be erased. Consider backing up first."
        confirmLabel="Continue"
        destructive
        onConfirm={() => setDeleteStep(2)}
      />
      <ConfirmDialog
        open={deleteStep === 2}
        onOpenChange={(o) => !o && setDeleteStep(0)}
        title="Are you absolutely sure?"
        description="This cannot be undone. Type DELETE to confirm."
        confirmLabel="Delete everything"
        destructive
        confirmDisabled={typed.trim().toUpperCase() !== 'DELETE'}
        onConfirm={async () => {
          await deleteAllData()
          location.replace(import.meta.env.BASE_URL)
        }}
      >
        <Input
          aria-label="Type DELETE to confirm"
          autoComplete="off"
          autoCapitalize="characters"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="DELETE"
        />
      </ConfirmDialog>
    </>
  )
}
