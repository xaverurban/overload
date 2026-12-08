import { Outlet, ScrollRestoration } from 'react-router'
import { TabBar } from './tab-bar'

/** Tabbed screens: centred mobile-width column with the bottom tab bar. */
export function TabLayout() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg pt-safe px-safe pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <Outlet />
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
