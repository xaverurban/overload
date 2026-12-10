import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { SettingsProvider } from '@/app/providers/settings'
import { ThemeSync } from '@/app/providers/theme'
import { bootstrap } from '@/app/bootstrap'
import { router } from '@/app/router'
import { isNativeApp } from '@/native/platform'
import { maybeSignedIn, syncConfigured } from '@/sync/config'
import { loadSync } from '@/sync/store'
import './index.css'

const root = createRoot(document.getElementById('root')!)

// Start-up work (seeding the exercise library, asking for persistent storage) runs alongside
// the first render instead of before it: the first screen doesn't need the library, and
// live queries update the moment seeding finishes.
void bootstrap().catch((err: unknown) => console.warn('Startup task failed', err))

// Accounts are optional: the sync code (supabase-js) only loads for people who signed in,
// or who are coming back from a Google sign-in redirect.
if (
  syncConfigured() &&
  (isNativeApp() || maybeSignedIn() || /[?&#](code|error)=/.test(location.href))
)
  setTimeout(() => void loadSync(), 0)

if (isNativeApp()) {
  // Android app: assets are bundled, so no service worker; set up native features instead.
  void import('@/native/setup').then((m) => m.setUpNative(router))
} else if ('serviceWorker' in navigator) {
  // Website: the service worker makes it work offline and updates it in the background.
  addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    })
  })
}

root.render(
  <StrictMode>
    <SettingsProvider>
      <ThemeSync />
      <RouterProvider router={router} />
      <Toaster
        position="top-center"
        theme="system"
        duration={2500}
        offset={{ top: 'calc(env(safe-area-inset-top) + 8px)' }}
        toastOptions={{
          className: '!bg-card !text-foreground !border-border !rounded-lg',
        }}
      />
    </SettingsProvider>
  </StrictMode>,
)
