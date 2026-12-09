import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState } from 'react'

const ExerciseGuideSheet = lazy(() => import('@/features/exercises/guide/exercise-guide-sheet'))

interface GuideContextValue {
  /** Opens the how-to guide for an exercise over the current screen. */
  openGuide: (exerciseId: string) => void
}

const GuideContext = createContext<GuideContextValue>({ openGuide: () => {} })

/**
 * Hosts the single exercise-guide sheet for the whole app, so any screen (including the
 * active workout) can open a guide without navigating away. The sheet's code loads on first use.
 */
export function GuideProvider({ children }: { children: React.ReactNode }) {
  const [exerciseId, setExerciseId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const openGuide = useCallback((id: string) => {
    setExerciseId(id)
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ openGuide }), [openGuide])
  return (
    <GuideContext.Provider value={value}>
      {children}
      {exerciseId && (
        <Suspense fallback={null}>
          <ExerciseGuideSheet exerciseId={exerciseId} open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </GuideContext.Provider>
  )
}

export function useGuide(): GuideContextValue {
  return useContext(GuideContext)
}
