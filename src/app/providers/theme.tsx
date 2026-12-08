import { useEffect } from 'react'
import type { Theme } from '@/db/types'
import { useSettings } from './settings'

export const THEME_STORAGE_KEY = 'overload-theme'

function resolve(theme: Theme): 'dark' | 'light' {
  if (theme !== 'system') return theme
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function apply(theme: Theme) {
  const resolved = resolve(theme)
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', resolved === 'dark' ? '#0a0a0b' : '#f5f5f2')
}

/**
 * Applies the theme from settings to <html>. index.html applies the cached value from
 * localStorage before first paint, so there is no flash on load.
 */
export function ThemeSync() {
  const { theme } = useSettings()
  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    apply(theme)
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => apply('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])
  return null
}
