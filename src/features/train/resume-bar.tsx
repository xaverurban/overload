import { Link } from 'react-router'
import { ChevronUp } from 'lucide-react'
import { useActiveWorkout } from '@/hooks/use-active-workout'
import { useNow } from '@/hooks/use-now'
import { formatDuration } from '@/lib/dates'

/** Sticky bar above the tab bar while a workout is in progress. */
export function ResumeBar() {
  const active = useActiveWorkout()
  const now = useNow(1000, !!active)
  if (!active) return null
  const elapsed = (now.getTime() - Date.parse(active.startedAt)) / 1000
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-3 pb-2">
      <Link
        to="/workout"
        className="mx-auto flex h-13 max-w-lg animate-in-up items-center gap-3 rounded-lg bg-accent px-4 text-accent-foreground shadow-lg shadow-black/30"
      >
        <span className="relative flex size-2.5" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-foreground/60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-accent-foreground" />
        </span>
        <span className="min-w-0 flex-1 truncate font-bold">Resume {active.name}</span>
        <span className="font-mono text-sm font-semibold">{formatDuration(elapsed)}</span>
        <ChevronUp className="size-5" aria-hidden />
      </Link>
    </div>
  )
}
