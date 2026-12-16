import { lazy, Suspense, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { recentRecoverySets } from '@/db/recovery'
import { groupRecovery, muscleRecovery, type GroupRecovery } from '@/lib/recovery'

// The body map (and its library) only loads when the sheet opens.
const RecoverySheet = lazy(() => import('./recovery-sheet'))

const list = (gs: GroupRecovery[]) => gs.map((g) => g.group).join(', ')

/** Train card: which muscle groups are still recovering and which are fresh (an estimate). */
export function RecoveryCard() {
  const [open, setOpen] = useState(false)
  // Recomputed when sets change; the clock only matters to the hour.
  const data = useLiveQuery(async () => {
    const now = new Date()
    const byMuscle = muscleRecovery(await recentRecoverySets(now), now)
    return { byMuscle, groups: groupRecovery(byMuscle) }
  }, [])
  if (!data) return <div className="min-h-[74px]" aria-hidden />
  const recovering = data.groups.filter((g) => g.level === 'recovering')
  const nearly = data.groups.filter((g) => g.level === 'nearly')
  const fresh = data.groups.filter((g) => g.level === 'fresh')

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-lg border bg-card p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="font-bold">Recovery</span>
            <span className="text-xs text-muted-foreground">estimate</span>
          </span>
          {recovering.length + nearly.length === 0 ? (
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Every muscle group is fresh.
            </span>
          ) : (
            <span className="mt-1 block space-y-0.5 text-sm">
              {recovering.length > 0 && (
                <span className="block">
                  <span className="font-semibold text-down">Recovering:</span> {list(recovering)}
                </span>
              )}
              {nearly.length > 0 && (
                <span className="block">
                  <span className="font-semibold text-warn">Nearly there:</span> {list(nearly)}
                </span>
              )}
              <span className="line-clamp-1 block text-muted-foreground">
                <span className="font-semibold text-up">Fresh:</span> {list(fresh)}
              </span>
            </span>
          )}
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Show the body map</span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <RecoverySheet
            open={open}
            onOpenChange={setOpen}
            byMuscle={data.byMuscle}
            groups={data.groups}
          />
        </Suspense>
      )}
    </>
  )
}
