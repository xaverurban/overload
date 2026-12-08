import * as React from 'react'
import { AlertDialog as AD } from 'radix-ui'
import { cn } from '@/lib/cn'
import { buttonVariants } from './button'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  /** Keeps the confirm button disabled, e.g. until a phrase is typed. */
  confirmDisabled?: boolean
  children?: React.ReactNode
}

/** Accessible confirm dialog for destructive or irreversible actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive,
  onConfirm,
  confirmDisabled,
  children,
}: ConfirmDialogProps) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-fade-in" />
        <AD.Content className="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border bg-card p-5 shadow-2xl data-[state=open]:animate-dialog-in">
          <div className="grid gap-1.5">
            <AD.Title className="text-lg font-bold">{title}</AD.Title>
            {description ? (
              <AD.Description className="text-sm text-muted-foreground">
                {description}
              </AD.Description>
            ) : (
              <AD.Description className="sr-only">{title}</AD.Description>
            )}
          </div>
          {children}
          <div className="grid grid-cols-2 gap-2">
            <AD.Cancel className={cn(buttonVariants({ variant: 'secondary' }))}>
              {cancelLabel}
            </AD.Cancel>
            <AD.Action
              className={cn(buttonVariants({ variant: destructive ? 'danger' : 'primary' }))}
              onClick={onConfirm}
              disabled={confirmDisabled}
            >
              {confirmLabel}
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}
