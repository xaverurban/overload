import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { updateSettings } from '@/db/settings'
import type { Settings } from '@/db/types'
import { DEFAULT_REMINDERS } from '@/lib/reminders'
import { cn } from '@/lib/cn'
import { Row, Section } from './section'

type Status = 'granted' | 'denied' | 'prompt' | 'unknown'
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const notifications = () =>
  import('@capacitor/local-notifications').then((m) => m.LocalNotifications)

/** Android app only: notification permission, precise rest alarms and reminders. */
export function NativeSettings({ s }: { s: Settings }) {
  const [display, setDisplay] = useState<Status>('unknown')
  const [exact, setExact] = useState<Status>('unknown')

  const refresh = async () => {
    const n = await notifications()
    const p = await n.checkPermissions()
    setDisplay(p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt')
    try {
      setExact(
        (await n.checkExactNotificationSetting()).exact_alarm === 'granted' ? 'granted' : 'denied',
      )
    } catch {
      setExact('granted') // Older Android versions don't need the extra permission.
    }
  }
  useEffect(() => {
    queueMicrotask(() => void refresh())
    // Come back from the system settings screen with fresh values.
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const workout = { ...DEFAULT_REMINDERS.workout, ...s.reminders?.workout }
  const weighIn = { ...DEFAULT_REMINDERS.weighIn, ...s.reminders?.weighIn }
  const save = (patch: Partial<NonNullable<Settings['reminders']>>) =>
    void updateSettings({ reminders: { workout, weighIn, ...patch } })

  return (
    <>
      <Section title="Notifications">
        <Row
          label="Rest timer alerts"
          hint={
            display === 'granted'
              ? 'A notification tells you when rest is over, even with the screen off'
              : 'Allow notifications so the rest timer can alert you with the screen off'
          }
        >
          {display === 'granted' ? (
            <span className="text-sm text-muted-foreground">On</span>
          ) : (
            <Button
              size="sm"
              onClick={async () => {
                await (await notifications()).requestPermissions()
                void refresh()
              }}
            >
              Allow
            </Button>
          )}
        </Row>
        {display === 'granted' && exact !== 'granted' && (
          <Row
            label="Precise rest timing"
            hint="Without the “Alarms & reminders” permission, Android may deliver the alert a little late"
          >
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await (await notifications()).changeExactNotificationSetting()
                void refresh()
              }}
            >
              Turn on
            </Button>
          </Row>
        )}
      </Section>

      <Section title="Reminders">
        <Row label="Workout reminder" hint="On the days you train" htmlFor="rem-workout">
          <Switch
            id="rem-workout"
            checked={workout.enabled}
            onCheckedChange={(enabled) => save({ workout: { ...workout, enabled } })}
          />
        </Row>
        {workout.enabled && (
          <div className="space-y-3 px-4 py-3">
            <div className="flex justify-between gap-1" role="group" aria-label="Reminder days">
              {DAYS.map((d, i) => {
                const on = workout.days.includes(i)
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    aria-label={DAY_NAMES[i]}
                    onClick={() =>
                      save({
                        workout: {
                          ...workout,
                          days: on ? workout.days.filter((x) => x !== i) : [...workout.days, i],
                        },
                      })
                    }
                    className={cn(
                      'grid size-10 place-items-center rounded-full border text-sm font-bold',
                      on
                        ? 'border-foreground bg-foreground text-background'
                        : 'text-muted-foreground',
                    )}
                  >
                    {d}
                  </button>
                )
              })}
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              Time
              <Input
                type="time"
                className="w-32"
                value={workout.time}
                onChange={(e) =>
                  e.target.value && save({ workout: { ...workout, time: e.target.value } })
                }
              />
            </label>
          </div>
        )}
        <Row label="Weigh-in reminder" hint="Every morning" htmlFor="rem-weigh">
          <Switch
            id="rem-weigh"
            checked={weighIn.enabled}
            onCheckedChange={(enabled) => save({ weighIn: { ...weighIn, enabled } })}
          />
        </Row>
        {weighIn.enabled && (
          <div className="px-4 py-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              Time
              <Input
                type="time"
                className="w-32"
                value={weighIn.time}
                onChange={(e) =>
                  e.target.value && save({ weighIn: { ...weighIn, time: e.target.value } })
                }
              />
            </label>
          </div>
        )}
      </Section>
    </>
  )
}
