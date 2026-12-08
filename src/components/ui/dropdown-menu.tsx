import * as React from 'react'
import { DropdownMenu as DM } from 'radix-ui'
import { cn } from '@/lib/cn'

export const DropdownMenu = DM.Root
export const DropdownMenuTrigger = DM.Trigger

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  align = 'end',
  ...props
}: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={sideOffset}
        align={align}
        collisionPadding={12}
        className={cn(
          'z-50 min-w-48 overflow-hidden rounded-lg border bg-card-raised p-1 shadow-xl data-[state=open]:animate-fade-in',
          className,
        )}
        {...props}
      />
    </DM.Portal>
  )
}

export function DropdownMenuItem({
  className,
  destructive,
  ...props
}: React.ComponentProps<typeof DM.Item> & { destructive?: boolean }) {
  return (
    <DM.Item
      className={cn(
        'flex h-11 cursor-default items-center gap-3 rounded-md px-3 text-[15px] outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-muted [&_svg]:size-[18px] [&_svg]:text-muted-foreground',
        destructive && 'text-danger [&_svg]:text-danger',
        className,
      )}
      {...props}
    />
  )
}

export function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DM.Separator>) {
  return <DM.Separator className={cn('my-1 h-px bg-border', className)} {...props} />
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof DM.Label>) {
  return (
    <DM.Label
      className={cn('px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground', className)}
      {...props}
    />
  )
}
