import confetti from 'canvas-confetti'

/** Gold + lime burst for PRs. Disabled automatically for prefers-reduced-motion. */
export function celebrate(): void {
  const colors = ['#f5c542', '#c6f432', '#ffffff']
  const base = { colors, disableForReducedMotion: true, ticks: 220, zIndex: 60 }
  void confetti({ ...base, particleCount: 90, spread: 75, startVelocity: 45, origin: { y: 0.65 } })
  setTimeout(() => {
    void confetti({ ...base, particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } })
    void confetti({ ...base, particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } })
  }, 220)
}
