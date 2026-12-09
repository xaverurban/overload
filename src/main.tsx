import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { SettingsProvider } from '@/app/providers/settings'
import { ThemeSync } from '@/app/providers/theme'
import { bootstrap } from '@/app/bootstrap'
import { router } from '@/app/router'
import './index.css'

const root = createRoot(document.getElementById('root')!)

// Start-up work (seeding the exercise library, asking for persistent storage) runs alongside
// the first render instead of before it: the first screen doesn't need the library, and
// live queries update the moment seeding finishes.
void bootstrap().catch((err: unknown) => console.warn('Startup task failed', err))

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
