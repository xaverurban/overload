# Overload — notes for Claude sessions

Offline-first gym tracker PWA. No backend, no accounts: all data lives in IndexedDB on the device.

## Commands

- `npm run dev`: dev server (http://localhost:5173)
- `npm run build`: type check + production build (outputs `dist/`, includes the service worker)
- `npm run preview`: serve the production build
- `npm test`: Vitest unit tests (`npm run test:watch` while developing)
- `npm run e2e -- --trace off`: Playwright smoke test of the core workout flow (builds + previews)
- `npm run lint` / `npm run format` / `npm run typecheck`
- `npm run seed:exercises [path]`: rebuild `src/data/exercises.json` from free-exercise-db
- `node scripts/generate-icons.mjs`: re-render PWA icons from `scripts/icon.svg`

Run `npm run lint && npm test && npm run build` before committing.

## Stack

React 19, TypeScript (strict, `noUncheckedIndexedAccess`), Vite 8 (Rolldown), Tailwind 4,
shadcn-style components on `radix-ui`, Dexie 4 + `dexie-react-hooks`, React Router 8,
Recharts, `motion`, `canvas-confetti`, date-fns 4, lucide-react, sonner (toasts), vite-plugin-pwa.

TypeScript is pinned to 6.0.x because typescript-eslint does not support TS 7 yet.
`@playwright/test` is pinned to the Playwright version whose Chromium is installed in the
cloud dev container (1.63.0).

## Layout

```
src/
  app/          router, layouts, tab bar, bootstrap (seed + storage.persist), providers/
  db/           Dexie schema (db.ts), row types (types.ts), repositories, seed, settings, meta
  data/         exercises.json (generated — don't hand-edit; edit scripts/build-exercises.mjs)
  lib/          PURE logic only (no Dexie, no React) + colocated *.test.ts
  features/     one folder per area: train, templates, history, progress, body, settings
  components/   ui/ = primitives (button, sheet, dialog…), shared/ = app-level building blocks
  hooks/        browser APIs (wake lock, rest timer, vibration…)
```

## Conventions

- **Weights are stored in kg at full precision.** Convert only for display via `lib/units.ts`.
  Never round on save (typing 135 lb must come back as 135 lb).
- **IDs are string UUIDs** (`lib/ids.ts#newId`, which works on insecure LAN origins too).
  Rows carry `createdAt`/`updatedAt`; deletes write a tombstone via `recordDeletions()`.
  This keeps a future sync layer (Dexie Cloud / Supabase) possible without a rewrite.
- **All writes go through `src/db/*` repository functions**, never `db.table.put` from components.
  Components read with `useLiveQuery`.
- **Schema changes: add a new `this.version(n)`** in `db/db.ts`; never edit a shipped version.
- Dates: store ISO timestamps; group by local date with `lib/dates.ts` (`localDateKey`, `weekKey`).
  Body weights are keyed by local `yyyy-MM-dd` (unique per day; re-logging overwrites).
- Calculation logic (e1RM, volume, PRs, EMA, BMI, goals, streaks, progression, comparisons) lives in
  `src/lib/` as pure functions with Vitest tests.
- Styling: design tokens are CSS variables in `src/index.css` (dark is default, `.dark` on <html>).
  Accent lime = primary actions/progress only; `gold` = PRs only; `up`/`down` = better/worse.
  Use `text-accent-ink` (not `text-accent`) for accent-coloured text so light mode has contrast.
  Tap targets ≥ 44px (`h-11`/`size-11`). Digits are tabular everywhere (set on body).
- Motion: 150–250ms; `prefers-reduced-motion` is honoured globally in index.css.
- Chart-heavy routes (Progress, Body) are lazy-loaded so Recharts stays out of the first bundle.
- No `any`. ESLint's react-hooks rules are on (including set-state-in-effect: prefer keyed remounts
  or derived state over syncing props into state in an effect).

## Testing

`e2e/` holds Playwright smoke tests (mobile viewport, Chromium). Prefer accessible locators
(`getByRole`, `getByLabel`); set inputs have labels like "Weight in kg, set 1, Bench Press (Barbell)".

Unit tests run in Node; Dexie tests import `fake-indexeddb/auto` and reset with
`db.delete(); db.open()` in `beforeEach`.
