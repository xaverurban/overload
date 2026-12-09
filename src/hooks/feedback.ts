/**
 * Haptics + sound. On the web, `navigator.vibrate` (unsupported on iOS Safari, where it
 * silently does nothing) and a Web Audio beep. In the Android app, native haptics, and the
 * rest-over alert comes from the scheduled notification instead of the in-app beep.
 * Audio must be unlocked by a user gesture before it can play later from a timer, so call
 * unlockAudio() from tap handlers (starting a workout, ticking a set).
 */
import { isNativeApp } from '@/native/platform'

let ctx: AudioContext | null = null
/** Set by the Android app once notification permission is granted (see native/setup.ts). */
let notificationAlerts = false

export function setNotificationAlerts(on: boolean): void {
  notificationAlerts = on
}

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    // no Web Audio
  }
}

/** Two short rising beeps (skipped when the app's notification already alerts). */
export function playRestDone(): void {
  if (!ctx || notificationAlerts) return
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

type NativeHaptics = typeof import('@capacitor/haptics')
let nativeHaptics: Promise<NativeHaptics> | null = null
const native = () => (nativeHaptics ??= import('@capacitor/haptics'))

export const haptics = {
  tick: () =>
    isNativeApp()
      ? void native().then(({ Haptics, ImpactStyle }) =>
          Haptics.impact({ style: ImpactStyle.Light }),
        )
      : vibrate(12),
  pr: () =>
    isNativeApp()
      ? void native().then(({ Haptics, NotificationType }) =>
          Haptics.notification({ type: NotificationType.Success }),
        )
      : vibrate([20, 40, 20, 40, 60]),
  restDone: () => {
    if (notificationAlerts) return
    if (isNativeApp())
      void native().then(({ Haptics, NotificationType }) =>
        Haptics.notification({ type: NotificationType.Warning }),
      )
    else vibrate([120, 80, 120])
  },
}
