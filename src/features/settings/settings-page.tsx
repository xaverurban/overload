import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/shared/page-header'
import { BackButton } from '@/components/shared/back-button'
import { NumberStepper } from '@/components/shared/number-stepper'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { useSettings } from '@/app/providers/settings'
import { updateSettings } from '@/db/settings'
import { storagePersisted } from '@/app/bootstrap'
import { DataSection } from './data-section'
import { MoveSection } from './move-section'
import { HEALTH_DISCLAIMER } from '@/lib/disclaimer'
import { LiftingTools } from './lifting-tools'
import { NativeSettings } from './native-settings'
import { AccountSection } from './account-section'
import { isNativeApp } from '@/native/platform'
import { OfflineGuides } from './offline-guides'
import { Row, Section } from './section'
import type { Theme } from '@/db/types'
import {
  cmToFeetInches,
  feetInchesToCm,
  KG_INCREMENTS,
  parseDecimal,
  stepperIncrement,
  type KgIncrement,
  type Unit,
} from '@/lib/units'
import { formatDuration } from '@/lib/dates'

/** Local draft state; remounted (via key) whenever the stored height or unit changes. */
function HeightInput({ heightCm, unit }: { heightCm?: number; unit: Unit }) {
  const [cm, setCm] = useState(heightCm ? String(Math.round(heightCm)) : '')
  const fi = heightCm ? cmToFeetInches(heightCm) : null
  const [ft, setFt] = useState(fi ? String(fi.feet) : '')
  const [inch, setInch] = useState(fi ? String(fi.inches) : '')

  const save = (value: number | null) => {
    if (value === null) return updateSettings({ heightCm: undefined })
    if (value >= 100 && value <= 250) return updateSettings({ heightCm: value })
  }

  if (unit === 'kg') {
    return (
      <div className="flex items-center gap-2">
        <Input
          id="height"
          inputMode="numeric"
          className="w-20 text-right"
          value={cm}
          placeholder="—"
          onChange={(e) => setCm(e.target.value)}
          onBlur={() => save(parseDecimal(cm))}
        />
        <span className="text-sm text-muted-foreground">cm</span>
      </div>
    )
  }
  const saveFi = () => {
    const f = parseDecimal(ft)
    const i = parseDecimal(inch) ?? 0
    save(f === null ? null : feetInchesToCm(f, i))
  }
  return (
    <div className="flex items-center gap-1.5">
      <Input
        id="height"
        aria-label="Height, feet"
        inputMode="numeric"
        className="w-14 text-right"
        value={ft}
        placeholder="—"
        onChange={(e) => setFt(e.target.value)}
        onBlur={saveFi}
      />
      <span className="text-sm text-muted-foreground">ft</span>
      <Input
        aria-label="Height, inches"
        inputMode="numeric"
        className="w-14 text-right"
        value={inch}
        placeholder="0"
        onChange={(e) => setInch(e.target.value)}
        onBlur={saveFi}
      />
      <span className="text-sm text-muted-foreground">in</span>
    </div>
  )
}

export default function SettingsPage() {
  const s = useSettings()
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    storagePersisted().then(setPersisted)
  }, [])

  return (
    <>
      <PageHeader title="Settings" leading={<BackButton />} showSettings={false} />
      <div className="px-4 pb-10">
        <Section title="Units & body">
          <Row label="Weight unit">
            <Segmented<Unit>
              aria-label="Weight unit"
              className="w-32"
              value={s.unit}
              onValueChange={(unit) =>
                // Plate sizes are stored in the display unit, so a unit change resets them.
                updateSettings({ unit, plateBar: undefined, plateSet: undefined })
              }
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
            />
          </Row>
          <Row label="Height" hint="Used for BMI" htmlFor="height">
            <HeightInput key={`${s.heightCm}-${s.unit}`} heightCm={s.heightCm} unit={s.unit} />
          </Row>
        </Section>

        <Section title="Training">
          <Row label="Weekly workout goal" hint="Streaks count weeks that hit this">
            <NumberStepper
              label="weekly workout goal"
              value={s.weeklyWorkoutGoal}
              min={1}
              max={7}
              onChange={(weeklyWorkoutGoal) => updateSettings({ weeklyWorkoutGoal })}
            />
          </Row>
          <Row label="Default rest" hint="Exercises can override this">
            <NumberStepper
              label="default rest time"
              value={s.defaultRestSec}
              step={15}
              min={15}
              max={600}
              format={formatDuration}
              onChange={(defaultRestSec) => updateSettings({ defaultRestSec })}
            />
          </Row>
          <Row label="Weight step" hint="Size of the −/+ buttons">
            <Segmented
              aria-label="Weight step"
              size="sm"
              className="w-40"
              value={String(s.kgIncrement)}
              onValueChange={(v) => updateSettings({ kgIncrement: Number(v) as KgIncrement })}
              options={KG_INCREMENTS.map((k) => ({
                value: String(k),
                label: String(stepperIncrement(k, s.unit)),
              }))}
            />
          </Row>
          <Row label="Week starts on">
            <Segmented
              aria-label="Week starts on"
              className="w-32"
              value={String(s.weekStartsOn)}
              onValueChange={(v) => updateSettings({ weekStartsOn: v === '0' ? 0 : 1 })}
              options={[
                { value: '1', label: 'Mon' },
                { value: '0', label: 'Sun' },
              ]}
            />
          </Row>
          <Row label="Show RIR" hint="Reps in reserve column (0–5)" htmlFor="rir">
            <Switch
              id="rir"
              checked={s.showRir}
              onCheckedChange={(showRir) => updateSettings({ showRir })}
            />
          </Row>
          <Row label="Rest timer sound" hint="Vibrates too, where supported" htmlFor="rest-sound">
            <Switch
              id="rest-sound"
              checked={s.restTimerSound}
              onCheckedChange={(restTimerSound) => updateSettings({ restTimerSound })}
            />
          </Row>
        </Section>

        <AccountSection />

        {isNativeApp() && <NativeSettings s={s} />}

        <Section title="Plates and warm-ups">
          <LiftingTools key={s.unit} s={s} />
        </Section>

        <Section title="Appearance">
          <div className="p-3">
            <Segmented<Theme>
              aria-label="Theme"
              value={s.theme}
              onValueChange={(theme) => updateSettings({ theme })}
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>
        </Section>

        <OfflineGuides />

        <MoveSection />
        <DataSection />

        <Section title="About">
          <nav aria-label="Policies" className="flex flex-wrap gap-x-5 gap-y-1 px-4 py-3 text-sm">
            {[
              ['Privacy policy', 'privacy'],
              ['Terms of use', 'terms'],
              ['Delete your data', 'delete-account'],
            ].map(([label, path]) => (
              <a
                key={path}
                href={`${import.meta.env.BASE_URL}${path}/index.html`}
                className="inline-flex min-h-11 items-center font-semibold text-accent-ink underline-offset-4 hover:underline"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="px-4 py-3">
            <p className="text-[15px] font-medium">Health disclaimer</p>
            <p className="mt-1 text-xs text-muted-foreground">{HEALTH_DISCLAIMER}</p>
          </div>
          <Row label="Storage" hint="All data stays on this device">
            <span className="text-sm text-muted-foreground">
              {persisted === null ? '—' : persisted ? 'Protected' : 'Best effort'}
            </span>
          </Row>
          <Row label="Version">
            <span className="text-sm text-muted-foreground">{__APP_VERSION__}</span>
          </Row>
        </Section>
      </div>
    </>
  )
}
