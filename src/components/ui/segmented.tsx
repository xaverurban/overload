import { ToggleGroup } from 'radix-ui'
import { cn } from '@/lib/cn'

interface SegmentedProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: { value: T; label: React.ReactNode }[]
  'aria-label': string
  className?: string
  size?: 'sm' | 'md'
}

/** Single-choice segmented control (iOS style). Always has exactly one value selected. */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  className,
  size = 'md',
  ...rest
}: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v as T)}
      aria-label={rest['aria-label']}
      className={cn('flex rounded-md bg-muted p-1', className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className={cn(
            'flex-1 rounded-sm font-semibold text-muted-foreground transition-colors data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm',
            size === 'sm' ? 'h-8 px-2 text-xs' : 'h-9 px-3 text-sm',
          )}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
