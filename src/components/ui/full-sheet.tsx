import * as React from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { motion, useDragControls, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Full-height sheet that slides up over the current screen. Drag the header down (or tap ✕,
 * or press Escape/back) to close. Dragging starts only from the header, so the body scrolls
 * normally on touch screens.
 */
export function FullSheet({
  open,
  onOpenChange,
  title,
  description,
  headerExtra,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  /** Extra controls next to the close button (e.g. a favourite star). */
  headerExtra?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  const controls = useDragControls()
  const reduce = useReducedMotion()
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content asChild>
          <motion.div
            drag={reduce ? false : 'y'}
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onOpenChange(false)
            }}
            className={cn(
              'fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] bottom-0 z-50 mx-auto flex w-full max-w-lg flex-col rounded-t-xl border border-b-0 bg-background shadow-2xl data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in',
              className,
            )}
          >
            <div
              className="shrink-0 cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={(e) => controls.start(e)}
            >
              <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted" aria-hidden />
              <div className="flex items-start gap-2 px-5 pt-3 pb-3">
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="text-xl leading-tight font-extrabold tracking-tight">
                    {title}
                  </DialogPrimitive.Title>
                  {description ? (
                    <DialogPrimitive.Description asChild>
                      <div className="mt-1.5">{description}</div>
                    </DialogPrimitive.Description>
                  ) : (
                    <DialogPrimitive.Description className="sr-only">
                      {title}
                    </DialogPrimitive.Description>
                  )}
                </div>
                {headerExtra}
                <DialogPrimitive.Close
                  className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  aria-label="Close"
                >
                  <X className="size-5" />
                </DialogPrimitive.Close>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-safe">
              {children}
            </div>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
