import { Link } from 'react-router'
import { Settings as SettingsIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSyncState } from '@/sync/store'

/**
 * A small dot on the Settings gear when signed in: blue synced, amber offline, and an orange
 * "!" for an error (a shape too, so it doesn't rely on colour).
 */
function SyncDot() {
  const { user, status } = useSyncState()
  if (!user) return null
  const colour =
    status === 'error'
      ? 'bg-down'
      : status === 'offline'
        ? 'bg-warn'
        : status === 'syncing'
          ? 'bg-muted-foreground'
          : 'bg-up'
  const label =
    status === 'error'
      ? 'Sync failed'
      : status === 'offline'
        ? 'Offline'
        : status === 'syncing'
          ? 'Syncing'
          : 'Synced'
  if (status === 'error')
    return (
      <>
        <span
          className="absolute top-1.5 right-1.5 grid size-3.5 place-items-center rounded-full bg-down text-[9px] leading-none font-black text-background ring-2 ring-background"
          aria-hidden
        >
          !
        </span>
        <span className="sr-only">, {label}</span>
      </>
    )
  return (
    <>
      <span
        className={cn(
          'absolute top-2 right-2 size-2.5 rounded-full ring-2 ring-background',
          colour,
        )}
        aria-hidden
      />
      <span className="sr-only">, {label}</span>
    </>
  )
}

interface PageHeaderProps {
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** Left slot, e.g. a back button. */
  leading?: React.ReactNode
  /** Right slot. Defaults to the settings gear. */
  trailing?: React.ReactNode
  showSettings?: boolean
  className?: string
}

export function PageHeader({
  title,
  subtitle,
  leading,
  trailing,
  showSettings = true,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex items-end gap-2 px-4 pt-4 pb-3', className)}>
      {leading}
      <div className="min-w-0 flex-1">
        {subtitle && <p className="text-sm font-medium text-muted-foreground">{subtitle}</p>}
        <h1 className="truncate text-[28px] leading-tight font-extrabold tracking-tight">
          {title}
        </h1>
      </div>
      {trailing}
      {showSettings && (
        <Link
          to="/settings"
          aria-label="Settings"
          className="relative grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <SettingsIcon className="size-[22px]" />
          <SyncDot />
        </Link>
      )}
    </header>
  )
}
