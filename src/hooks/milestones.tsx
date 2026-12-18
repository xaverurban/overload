import { toast } from 'sonner'
import { Art3D } from '@/components/shared/art-3d'
import { checkMilestones } from '@/db/milestones'
import { celebrate } from './confetti'
import { haptics } from './feedback'

/**
 * Checks for newly reached milestones and celebrates them: one toast each (a few at most),
 * confetti for the big ones. Safe to call after any change that could cross a threshold.
 */
export async function announceMilestones(): Promise<void> {
  const fresh = await checkMilestones()
  if (fresh.length === 0) return
  const shown = fresh.slice(-3)
  shown.forEach((m, i) =>
    setTimeout(
      () =>
        toast(m.title, {
          description: m.body,
          icon: <Art3D name="medal" className="size-6" />,
          duration: 4500,
        }),
      i * 600,
    ),
  )
  if (fresh.some((m) => m.big)) celebrate()
  haptics.pr()
}
