/**
 * Android-only setup, loaded with a dynamic import from main.tsx when running in the app.
 * Nothing here is part of the website's bundle.
 */
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { AppShortcuts } from '@capawesome/capacitor-app-shortcuts'
import { LocalNotifications } from '@capacitor/local-notifications'
import { liveQuery } from 'dexie'
import { db } from '@/db/db'
import { adjustRestTimer, clearRestTimer, getRestTimer } from '@/db/rest-timer'
import { getSettings } from '@/db/settings'
import { getActiveWorkout, startWorkout } from '@/db/workouts'
import { REMINDER_IDS, reminderSpecs } from '@/lib/reminders'
import { setNotificationAlerts } from '@/hooks/feedback'
import { formatClock } from './time'

type AppRouter = { navigate: (to: string) => unknown; state: { location: { pathname: string } } }

const REST_DONE = 1001
const RESTING = 1002
const ROOT_TABS = ['/train', '/history', '/progress', '/body']

export async function setUpNative(router: AppRouter): Promise<void> {
  followThemeForSystemBars()
  handleBackButton(router)
  await setUpNotifications(router)
  setUpShortcuts(router)
}

/** Dark theme → light status-bar icons, and vice versa. */
function followThemeForSystemBars() {
  const apply = () =>
    void SystemBars.setStyle({
      style: document.documentElement.classList.contains('dark')
        ? SystemBarsStyle.Dark
        : SystemBarsStyle.Light,
    })
  apply()
  new MutationObserver(apply).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
}

/**
 * Android back: close an open sheet, dialog or menu first; otherwise go back; on a root tab,
 * ask before leaving if a workout is running, else leave the app.
 */
function handleBackButton(router: AppRouter) {
  void App.addListener('backButton', async () => {
    const overlay = document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]',
    )
    if (overlay) {
      // Radix closes overlays on Escape, so reuse that path (focus returns correctly too).
      const target = document.activeElement ?? document.body
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      return
    }
    const path = router.state.location.pathname.replace(
      import.meta.env.BASE_URL.replace(/\/$/, ''),
      '',
    )
    if (!ROOT_TABS.includes(path)) {
      history.back()
      return
    }
    if (await getActiveWorkout()) {
      // The workout is saved either way; this just avoids leaving by accident mid-session.
      window.dispatchEvent(new CustomEvent('overload:confirm-exit'))
      return
    }
    void App.exitApp()
  })
}

async function setUpNotifications(router: AppRouter) {
  setNotificationAlerts((await LocalNotifications.checkPermissions()).display === 'granted')
  await LocalNotifications.createChannel({
    id: 'rest',
    name: 'Rest timer',
    description: 'Tells you when your rest is over',
    importance: 4,
    vibration: true,
  })
  await LocalNotifications.createChannel({
    id: 'resting',
    name: 'Rest countdown',
    description: 'Shows while you are resting between sets',
    importance: 2,
    vibration: false,
    sound: undefined,
  })
  await LocalNotifications.createChannel({
    id: 'reminders',
    name: 'Reminders',
    description: 'Workout and weigh-in reminders you turn on in Settings',
    importance: 3,
  })
  // Buttons on the "Resting" notice. Android opens the app for them; the change is instant.
  await LocalNotifications.registerActionTypes({
    types: [
      {
        id: 'REST',
        actions: [
          { id: 'rest-minus', title: '−15 s' },
          { id: 'rest-plus', title: '+15 s' },
          { id: 'rest-skip', title: 'Skip' },
        ],
      },
    ],
  })
  void LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    if (e.actionId === 'rest-minus') void adjustRestTimer(-15)
    else if (e.actionId === 'rest-plus') void adjustRestTimer(15)
    else if (e.actionId === 'rest-skip') void clearRestTimer()
    const route = (e.notification.extra as { route?: string } | undefined)?.route
    if (route) router.navigate(route)
  })

  // Rest timer: schedule "rest over" at the end time and show an ongoing "resting" notice.
  let permissionAsked = false
  liveQuery(getRestTimer).subscribe(async (timer) => {
    await LocalNotifications.cancel({ notifications: [{ id: REST_DONE }, { id: RESTING }] })
    if (!timer || Date.parse(timer.endsAt) <= Date.now()) return
    if (!permissionAsked) {
      permissionAsked = true
      const status = await LocalNotifications.checkPermissions()
      if (status.display === 'prompt' || status.display === 'prompt-with-rationale')
        await LocalNotifications.requestPermissions()
    }
    const granted = (await LocalNotifications.checkPermissions()).display === 'granted'
    setNotificationAlerts(granted)
    if (!granted) return
    const ends = new Date(timer.endsAt)
    await LocalNotifications.schedule({
      notifications: [
        {
          id: REST_DONE,
          channelId: 'rest',
          title: 'Rest over',
          body: 'Time for your next set.',
          schedule: { at: ends, allowWhileIdle: true },
          smallIcon: 'ic_stat_notify',
          extra: { route: '/workout' },
          autoCancel: true,
        },
        {
          id: RESTING,
          channelId: 'resting',
          title: `Resting · ends ${formatClock(ends)}`,
          body: timer.nextLabel ? `Next: ${timer.nextLabel}` : 'Then your next set.',
          actionTypeId: 'REST',
          ongoing: true,
          autoCancel: false,
          smallIcon: 'ic_stat_notify',
          extra: { route: '/workout' },
        },
      ],
    })
    // Drop the ongoing notice when the rest ends, if the app is still running.
    setTimeout(
      () => void LocalNotifications.cancel({ notifications: [{ id: RESTING }] }),
      Math.max(0, ends.getTime() - Date.now()),
    )
  })

  // Reminders: reschedule whenever the settings change.
  liveQuery(() => getSettings()).subscribe(async (settings) => {
    await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) })
    const specs = reminderSpecs(settings.reminders)
    if (specs.length === 0) return
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') {
      const res = await LocalNotifications.requestPermissions()
      if (res.display !== 'granted') return
    }
    await LocalNotifications.schedule({
      notifications: specs.map((s) => ({
        id: s.id,
        channelId: 'reminders',
        title: s.title,
        body: s.body,
        smallIcon: 'ic_stat_notify',
        extra: { route: s.route },
        schedule: {
          on: { ...(s.weekday ? { weekday: s.weekday } : {}), hour: s.hour, minute: s.minute },
          repeats: true,
          allowWhileIdle: true,
        },
      })),
    })
  })
}

/** Long-press shortcuts: empty workout, log weight, and the two most recent templates. */
function setUpShortcuts(router: AppRouter) {
  liveQuery(async () =>
    (await db.templates.toArray())
      .filter((t) => t.lastUsedAt)
      .sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''))
      .slice(0, 2),
  ).subscribe((recent) => {
    void AppShortcuts.set({
      shortcuts: [
        { id: 'empty-workout', title: 'Start empty workout' },
        { id: 'log-weight', title: 'Log weight' },
        ...recent.map((t) => ({ id: `template:${t.id}`, title: `Start ${t.name}` })),
      ],
    })
  })
  void AppShortcuts.addListener('click', async ({ shortcutId }) => {
    if (shortcutId === 'log-weight') return void router.navigate('/body')
    if (!(await getActiveWorkout())) {
      const templateId = shortcutId.startsWith('template:') ? shortcutId.slice(9) : undefined
      await startWorkout({ templateId })
    }
    router.navigate('/workout')
  })
}
