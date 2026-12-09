import { useEffect, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Pause, Play } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Start and end positions. Crossfades between them every 1.2 s (tap to pause); with reduced
 * motion the two frames sit side by side instead.
 */
export function ExerciseDemo({ urls, name }: { urls: string[]; name: string }) {
  const reduce = useReducedMotion()
  const [frame, setFrame] = useState(0)
  const [paused, setPaused] = useState(false)
  const animate = !reduce && urls.length > 1

  useEffect(() => {
    if (!animate || paused) return
    const t = setInterval(() => setFrame((f) => (f + 1) % urls.length), 1200)
    return () => clearInterval(t)
  }, [animate, paused, urls.length])

  const labels = ['Start position', 'End position']

  if (!animate)
    return (
      <div className={cn('grid gap-2', urls.length > 1 && 'grid-cols-2')}>
        {urls.map((u, i) => (
          <figure key={u}>
            <img
              src={u}
              alt={`${name}: ${labels[i] ?? 'photo'}`}
              className="aspect-[3/2] w-full rounded-lg bg-muted object-cover"
              loading="lazy"
              decoding="async"
            />
            {urls.length > 1 && (
              <figcaption className="mt-1 text-center text-xs text-muted-foreground">
                {i === 0 ? 'Start' : 'End'}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    )

  return (
    // Tapping anywhere on the photo pauses (a convenience); the corner button is the
    // accessible control.
    <div
      className="relative aspect-[3/2] w-full overflow-hidden rounded-lg bg-muted"
      onClick={() => setPaused((p) => !p)}
    >
      {urls.map((u, i) => (
        <img
          key={u}
          src={u}
          alt={i === frame ? `${name}: ${labels[i] ?? 'photo'}` : ''}
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-500',
            i === frame ? 'opacity-100' : 'opacity-0',
          )}
          decoding="async"
        />
      ))}
      <span
        className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white"
        aria-hidden
      >
        {frame === 0 ? 'Start' : 'End'}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setPaused((p) => !p)
        }}
        aria-pressed={paused}
        aria-label="Pause demo"
        className="absolute right-1 bottom-1 grid size-11 place-items-center rounded-full"
      >
        <span className="grid size-9 place-items-center rounded-full bg-black/60 text-white">
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </span>
      </button>
    </div>
  )
}
