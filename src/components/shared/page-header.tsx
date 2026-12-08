import { Link } from 'react-router'
import { Settings as SettingsIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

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
          className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <SettingsIcon className="size-[22px]" />
        </Link>
      )}
    </header>
  )
}
