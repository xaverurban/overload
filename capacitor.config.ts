import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Android app shell. The web build in dist/ is bundled into the app, so it works offline
 * without a service worker (which is disabled on native; see src/app/native.ts).
 *
 * appId can never change after the first Play Store upload.
 */
const config: CapacitorConfig = {
  appId: 'io.github.xaverurban.overload',
  appName: 'Urban Workout',
  webDir: 'dist',
  android: {
    // Keep the WebView's own scroll bounce and overscroll off, like a native screen.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#0a0a0b',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    SystemBars: {
      // Insets reach the page as env(safe-area-inset-*), which the layout already uses.
      insetsHandling: 'native',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_notify',
      iconColor: '#c6f432',
    },
  },
}

export default config
