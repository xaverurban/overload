import { ART_3D, type Art3DName } from '@/lib/art-3d'
import { cn } from '@/lib/cn'

export function Art3D({ name, className }: { name: Art3DName; className?: string }) {
  return (
    <img
      src={ART_3D[name]}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('inline-block size-5 shrink-0 select-none', className)}
    />
  )
}
