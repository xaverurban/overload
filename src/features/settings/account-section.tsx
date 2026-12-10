import { useState } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { Cloud, CloudOff, LoaderCircle, LogOut, Mail, RefreshCw, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { deleteAllData } from '@/db/backup'
import { loadSync, useSyncState } from '@/sync/store'
import { Section } from './section'

const policy = (path: string) => `${import.meta.env.BASE_URL}${path}/index.html`

/** Optional account: sign in, sync status, sign out and account deletion. */
export function AccountSection() {
  const sync = useSyncState()
  if (!sync.configured) return null
  return <Section title="Account and sync">{sync.user ? <SignedIn /> : <SignIn />}</Section>
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'start' | 'code'>('start')
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast.error('Sign-in didn’t work', {
        description: e instanceof Error ? e.message : undefined,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="font-semibold">Back up and sync</p>
        <p className="text-sm text-muted-foreground">
          Optional. Sign in to keep your training safe if you change or lose your phone, and to use
          it on more than one device. The app works fully without an account.
        </p>
      </div>
      {step === 'start' ? (
        <>
          <Button
            className="w-full"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const { signInWithGoogle } = await import('@/sync/auth')
                await loadSync()
                await signInWithGoogle()
              })
            }
          >
            <GoogleMark /> Continue with Google
          </Button>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                const { sendEmailCode } = await import('@/sync/auth')
                await loadSync()
                await sendEmailCode(email)
                setStep('code')
                toast.success('Code sent', { description: `Check ${email} for a 6-digit code.` })
              })
            }}
          >
            <label htmlFor="signin-email" className="text-sm font-semibold">
              Or use your email
            </label>
            <div className="flex gap-2">
              <Input
                id="signin-email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" variant="secondary" disabled={busy || !email.includes('@')}>
                <Mail /> Send code
              </Button>
            </div>
          </form>
        </>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              const { verifyEmailCode } = await import('@/sync/auth')
              await verifyEmailCode(email, code)
              setStep('start')
              setCode('')
            })
          }}
        >
          <label htmlFor="signin-code" className="text-sm font-semibold">
            Enter the 6-digit code sent to {email}
          </label>
          <div className="flex gap-2">
            <Input
              id="signin-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <Button type="submit" disabled={busy || code.length !== 6}>
              Sign in
            </Button>
          </div>
          <button
            type="button"
            className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setStep('start')}
          >
            Use a different email
          </button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">
        By signing in you agree to the{' '}
        <a className="underline" href={policy('terms')}>
          terms
        </a>
        . Your data is stored securely and never sold or shared:{' '}
        <a className="underline" href={policy('privacy')}>
          privacy policy
        </a>
        .
      </p>
    </div>
  )
}

function StatusLine() {
  const sync = useSyncState()
  const ago = sync.lastSyncAt
    ? formatDistanceToNow(new Date(sync.lastSyncAt), { addSuffix: true })
    : null
  const map = {
    syncing: { icon: LoaderCircle, text: 'Syncing…', cls: 'animate-spin' },
    synced: { icon: Cloud, text: ago ? `Synced ${ago}` : 'Synced', cls: 'text-up' },
    offline: {
      icon: CloudOff,
      text: 'Offline: changes will sync when you’re back online',
      cls: '',
    },
    error: { icon: TriangleAlert, text: 'Sync failed', cls: 'text-down' },
    'signed-out': { icon: CloudOff, text: 'Not signed in', cls: '' },
  } as const
  const m = map[sync.status]
  return (
    <p className="flex items-center gap-2 text-sm" role="status">
      <m.icon className={`size-4 shrink-0 ${m.cls}`} aria-hidden /> {m.text}
    </p>
  )
}

function SignedIn() {
  const sync = useSyncState()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [typed, setTyped] = useState('')
  const [wipeLocal, setWipeLocal] = useState(false)

  return (
    <div className="space-y-3 p-4">
      <div>
        <p className="text-xs text-muted-foreground">Signed in as</p>
        <p className="font-semibold break-all">{sync.user?.email ?? 'your account'}</p>
      </div>
      <StatusLine />
      {sync.status === 'error' && sync.error && (
        <p className="text-xs text-muted-foreground">{sync.error}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          disabled={sync.status === 'syncing'}
          onClick={async () => (await loadSync()).requestSync()}
        >
          <RefreshCw /> {sync.status === 'error' ? 'Retry' : 'Sync now'}
        </Button>
        <Button
          variant="secondary"
          onClick={async () => {
            const { signOut } = await import('@/sync/auth')
            await signOut()
            toast('Signed out. Your data stays on this device.')
          }}
        >
          <LogOut /> Sign out
        </Button>
      </div>
      <Button
        variant="danger-ghost"
        className="w-full"
        onClick={() => {
          setTyped('')
          setStep(1)
        }}
      >
        Delete account
      </Button>

      <ConfirmDialog
        open={step === 1}
        onOpenChange={(o) => !o && setStep(0)}
        title="Delete your account?"
        description="Your account and everything synced to it will be permanently deleted. Type DELETE to confirm."
        confirmLabel="Delete account"
        destructive
        confirmDisabled={typed.trim().toUpperCase() !== 'DELETE'}
        onConfirm={async () => {
          try {
            const { deleteAccount } = await import('@/sync/auth')
            await deleteAccount()
            setTimeout(() => setStep(2), 0)
          } catch (e) {
            toast.error('Couldn’t delete the account', {
              description: e instanceof Error ? e.message : undefined,
            })
          }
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
      <ConfirmDialog
        open={step === 2}
        onOpenChange={(o) => {
          if (!o && !wipeLocal) {
            setStep(0)
            toast('Account deleted. Your data is still on this device.')
          }
        }}
        title="Account deleted"
        description="Also delete the data on this device? Keep it if you want to go on using the app without an account."
        confirmLabel="Delete from this device"
        cancelLabel="Keep it"
        destructive
        onConfirm={async () => {
          setWipeLocal(true)
          await deleteAllData()
          location.replace(import.meta.env.BASE_URL)
        }}
      />
    </div>
  )
}

/** Google's "G", in its own colours (allowed by Google's sign-in branding guidelines). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  )
}
