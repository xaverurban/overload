import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { addStarterPlan } from '@/db/templates'
import { cn } from '@/lib/cn'
import { STARTER_PLANS, type StarterPlan } from '@/lib/starter-plans'

/** The plans as cards, the recommended one first and marked. */
export function StarterPlanList({
  recommendedId,
  onPick,
}: {
  recommendedId?: string
  onPick: (plan: StarterPlan) => void | Promise<void>
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const plans = [...STARTER_PLANS].sort(
    (a, b) => Number(b.id === recommendedId) - Number(a.id === recommendedId),
  )
  return (
    <ul className="space-y-2.5">
      {plans.map((p) => {
        const recommended = p.id === recommendedId
        return (
          <li
            key={p.id}
            className={cn(
              'rounded-lg border bg-card p-4',
              recommended && 'border-accent/50 bg-accent/5',
            )}
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                {recommended && (
                  <p className="mb-0.5 text-[11px] font-bold tracking-wider text-accent-ink uppercase">
                    Recommended for you
                  </p>
                )}
                <h3 className="font-bold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {p.days} · {p.summary}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {p.templates.map((t) => t.name).join(' · ')}
                </p>
              </div>
              <Button
                size="sm"
                variant={recommended ? 'primary' : 'secondary'}
                disabled={busy !== null}
                aria-label={`Use ${p.name}`}
                onClick={async () => {
                  setBusy(p.id)
                  try {
                    await onPick(p)
                  } finally {
                    setBusy(null)
                  }
                }}
              >
                {busy === p.id ? <Check /> : <Plus />} Use
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Bottom sheet with the starter plans (Train's empty state and the templates header). */
export default function StarterPlanSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Starter plans" className="max-h-[92dvh]">
        <div className="overflow-y-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="mb-3 text-sm text-muted-foreground">
            Each plan adds its workouts as templates. Change anything later.
          </p>
          <StarterPlanList
            onPick={async (p) => {
              await addStarterPlan(p)
              toast.success(`${p.name} added`)
              onOpenChange(false)
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
