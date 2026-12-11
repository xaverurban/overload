import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion, AnimatePresence } from 'motion/react'
import { adjustRestTimer, clearRestTimer, getRestTimer } from '@/db/rest-timer'
import { useSettings } from '@/app/providers/settings'
import { useNow } from '@/hooks/use-now'
import { haptics, playRestDone } from '@/hooks/feedback'
import { formatDuration } from '@/lib/dates'
import { remainingSec, restProgress } from '@/lib/rest'

/** Slim bar pinned to the bottom of the active workout while resting. */
export function RestTimerBar({ next }: { next?: string }) {
  const settings = useSettings()
  const timer = useLiveQuery(getRestTimer, [])
  const now = useNow(250, !!timer)
  const [doneAt, setDoneAt] = useState<string | null>(null)

  // Fire the alert exactly at the end time; a reload after the end clears silently.
  useEffect(() => {
    if (!timer) return
    const ms = Date.parse(timer.endsAt) - Date.now()
    if (ms <= 0) {
      void clearRestTimer()
      return
    }
    const id = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        if (settings.restTimerSound) playRestDone()
        haptics.restDone()
      }
      setDoneAt(timer.endsAt)
      void clearRestTimer()
    }, ms)
    return () => clearTimeout(id)
  }, [timer, settings.restTimerSound])

  useEffect(() => {
    if (!doneAt) return
    const id = setTimeout(() => setDoneAt(null), 2500)
    return () => clearTimeout(id)
  }, [doneAt])

  const left = timer ? remainingSec(timer, now) : 0
  const progress = timer ? restProgress(timer, now) : 1

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <AnimatePresence>
        {timer && (
          <motion.div
            key="timer"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="pointer-events-auto relative mx-auto max-w-lg overflow-hidden rounded-lg border bg-card-raised shadow-2xl shadow-black/40"
            role="timer"
            aria-label={`Rest: ${formatDuration(left)} left`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-accent/15"
              style={{ width: `${(1 - progress) * 100}%` }}
              aria-hidden
            />
            <div className="relative flex items-center gap-1 px-2 py-2">
              <button
                type="button"
                onClick={() => void adjustRestTimer(-15)}
                className="h-11 rounded-md px-3 text-sm font-bold hover:bg-muted"
                aria-label="Subtract 15 seconds"
              >
                −15
              </button>
              <div className="min-w-0 flex-1 text-center">
                <div className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  Rest
                </div>
                <div className="font-mono text-2xl leading-none font-bold" aria-live="off">
                  {formatDuration(left)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void adjustRestTimer(15)}
                className="h-11 rounded-md px-3 text-sm font-bold hover:bg-muted"
                aria-label="Add 15 seconds"
              >
                +15
              </button>
              <button
                type="button"
                onClick={() => void clearRestTimer()}
                className="h-11 rounded-md bg-muted px-4 text-sm font-bold"
              >
                Skip
              </button>
            </div>
            {next && (
              <div className="relative -mt-1 truncate px-3 pb-2 text-center text-xs text-muted-foreground">
                Next: {next}
              </div>
            )}
          </motion.div>
        )}
        {!timer && doneAt && (
          <motion.div
            key="done"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="mx-auto max-w-lg rounded-lg bg-accent px-4 py-3.5 text-center font-bold text-accent-foreground shadow-2xl"
            role="status"
          >
            Rest over. Next set.
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
