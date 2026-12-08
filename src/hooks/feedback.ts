/**
 * Haptics + sound. `navigator.vibrate` is unsupported on iOS Safari (silently does nothing).
 * Audio must be unlocked by a user gesture before it can play later from a timer, so call
 * unlockAudio() from tap handlers (starting a workout, ticking a set).
 */
let ctx: AudioContext | null = null

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    // no Web Audio
  }
}

/** Two short rising beeps. */
export function playRestDone(): void {
  if (!ctx) return
  try {
    const t = ctx.currentTime
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const start = t + i * 0.18
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.16)
    }
  } catch {
    // ignore
  }
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // ignore
  }
}

export const haptics = {
  tick: () => vibrate(12),
  pr: () => vibrate([20, 40, 20, 40, 60]),
  restDone: () => vibrate([120, 80, 120]),
}
