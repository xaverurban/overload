import { useEffect, useState } from 'react'
import { ConfirmDialog } from '@/components/ui/alert-dialog'

/**
 * Android only: the back button on a main tab asks before leaving the app while a workout is
 * running (native/setup.ts sends the event). The workout is saved either way.
 */
export function ExitGuard() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ask = () => setOpen(true)
    window.addEventListener('overload:confirm-exit', ask)
    return () => window.removeEventListener('overload:confirm-exit', ask)
  }, [])
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="Leave the app?"
      description="Your workout is saved and will be here when you come back."
      confirmLabel="Leave"
      cancelLabel="Stay"
      onConfirm={() => void import('@capacitor/app').then(({ App }) => App.exitApp())}
    />
  )
}
