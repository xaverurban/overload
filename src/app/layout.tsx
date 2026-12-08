import { Outlet, ScrollRestoration } from 'react-router'
import { TabBar } from './tab-bar'
import { ResumeBar } from '@/features/train/resume-bar'

/** Tabbed screens: centred mobile-width column with the bottom tab bar. */
export function TabLayout() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg pt-safe px-safe pb-[calc(9rem+env(safe-area-inset-bottom))]">
      <Outlet />
      <ResumeBar />
      <TabBar />
      <ScrollRestoration />
    </div>
  )
}

/** Full-screen flows (active workout, editors, settings): no tab bar. */
export function FullLayout() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg pt-safe px-safe pb-safe">
      <Outlet />
      <ScrollRestoration />
    </div>
  )
}
