import { toast } from 'sonner'
import { restoreSnapshot, type UndoSnapshot } from '@/db/undo'

/**
 * Deletes something and offers Undo for 5 seconds. `snapshot` runs before the delete so the
 * exact rows (ids and order) can be put back.
 */
export async function deleteWithUndo(
  message: string,
  snapshot: () => Promise<UndoSnapshot | null>,
  remove: () => Promise<void>,
  onUndone?: () => void,
): Promise<void> {
  const snap = await snapshot()
  await remove()
  if (!snap) return
  toast(message, {
    duration: 5000,
    action: {
      label: 'Undo',
      onClick: () => {
        void restoreSnapshot(snap).then(() => onUndone?.())
      },
    },
  })
}
