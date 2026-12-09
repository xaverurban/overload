/**
 * True inside the Android (Capacitor) app. Checked without importing @capacitor/core, so the
 * website's bundle doesn't carry any native code: the native bridge defines window.Capacitor
 * before the page loads.
 */
export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return !!cap?.isNativePlatform?.()
}
