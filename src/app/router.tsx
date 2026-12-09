import { createBrowserRouter, Navigate } from 'react-router'
import { FullLayout, RootLayout, TabLayout } from './layout'
import NotFound from './not-found'
import TrainHome from '@/features/train/train-home'
import HistoryPage from '@/features/history/history-page'
import ActiveWorkoutPage from '@/features/workout/active-workout-page'

/** Chart-heavy screens load on demand so Recharts stays out of the first bundle. */
const lazyPage = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      children: [
        {
          element: <TabLayout />,
          children: [
            { index: true, element: <Navigate to="/train" replace /> },
            { path: 'train', element: <TrainHome /> },
            { path: 'history', element: <HistoryPage /> },
            { path: 'progress', lazy: lazyPage(() => import('@/features/progress/progress-page')) },
            { path: 'body', lazy: lazyPage(() => import('@/features/body/body-page')) },
            { path: '*', element: <NotFound /> },
          ],
        },
        {
          element: <FullLayout />,
          children: [
            { path: 'settings', lazy: lazyPage(() => import('@/features/settings/settings-page')) },
            { path: 'workout', element: <ActiveWorkoutPage /> },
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
