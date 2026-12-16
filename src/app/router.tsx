import { createBrowserRouter, Navigate } from 'react-router'
import { FullLayout, RootLayout, TabLayout } from './layout'
import NotFound from './not-found'
import TrainHome from '@/features/train/train-home'

/**
 * Everything except Train loads on demand (and is precached by the service worker, so it is
 * still instant and offline). Keeps the first screen's JavaScript small.
 */
const lazyPage = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      // Lazy routes resolve before the first paint; render nothing meanwhile.
      HydrateFallback: () => null,
      children: [
        { path: 'welcome', lazy: lazyPage(() => import('@/features/onboarding/welcome-page')) },
        {
          element: <TabLayout />,
          children: [
            { index: true, element: <Navigate to="/train" replace /> },
            { path: 'train', element: <TrainHome /> },
            { path: 'history', lazy: lazyPage(() => import('@/features/history/history-page')) },
            { path: 'progress', lazy: lazyPage(() => import('@/features/progress/progress-page')) },
            { path: 'body', lazy: lazyPage(() => import('@/features/body/body-page')) },
            { path: '*', element: <NotFound /> },
          ],
        },
        {
          element: <FullLayout />,
          children: [
            { path: 'settings', lazy: lazyPage(() => import('@/features/settings/settings-page')) },
            {
              path: 'workout',
              lazy: lazyPage(() => import('@/features/workout/active-workout-page')),
            },
            {
              path: 'progress/exercise/:id',
              lazy: lazyPage(() => import('@/features/progress/exercise-progress-page')),
            },
            {
              path: 'summary/:id',
              lazy: lazyPage(() => import('@/features/workout/summary-page')),
            },
            {
              path: 'history/:id',
              lazy: lazyPage(() => import('@/features/history/workout-detail-page')),
            },
            {
              path: 'review/:year',
              lazy: lazyPage(() => import('@/features/review/year-review-page')),
            },
            {
              path: 'templates/:id',
              lazy: lazyPage(() => import('@/features/templates/template-editor')),
            },
          ],
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)
