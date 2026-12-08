import { useNavigate } from 'react-router'
import { ChevronLeft } from 'lucide-react'

/** Goes back in history, or to `fallback` when the page was opened directly. */
export function BackButton({
  fallback = '/train',
  label = 'Back',
}: {
  fallback?: string
  label?: string
}) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
        if (idx > 0) navigate(-1)
        else navigate(fallback, { replace: true })
      }}
      className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted"
    >
      <ChevronLeft className="size-7" />
    </button>
  )
}
