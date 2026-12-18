# Overload — notes for Claude sessions

Offline-first gym tracker PWA. No backend, no accounts: all data lives in IndexedDB on the device.

## Commands

- `npm run dev`: dev server (http://localhost:5173)
- `npm run build`: type check + production build (outputs `dist/`, includes the service worker)
- `npm run preview`: serve the production build
- `npm test`: Vitest unit tests (`npm run test:watch` while developing)
- `npm run e2e -- --trace off`: Playwright end-to-end tests (builds + previews on :4173)
- `npm run lint` / `npm run format` / `npm run typecheck`
- `npm run seed:exercises [path]`: rebuild `src/data/exercises.json`, `exercise-guides.json` and
  `exercise-aliases.json` from free-exercise-db plus the hand-written content in
  `scripts/guide-content/*.mjs` (steps, cues, mistakes, aliases). It fails if any exercise lacks
  content or images. The curated list lives in `scripts/exercise-list.mjs`.
- `node scripts/build-exercise-images.mjs [path]`: download the start/end photos into
  `public/exercises/*.webp` (480px wide, under 40 KB each; existing files are kept)
- `node scripts/generate-icons.mjs`: re-render PWA icons from `scripts/icon.svg`

Before committing, run all of these and make sure each one passes (don't pipe them through
`grep`, which hides a failing exit code):

```bash
npm run format:check && npm run lint && npm run typecheck && npm test && npm run e2e -- --trace off
```

CI (`.github/workflows/ci.yml`) runs the same on every push and PR.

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
  hooks/        browser APIs (wake lock, rest timer, vibration, confetti, milestone toasts)
```

Key modules:

- `lib/calc.ts` e1RM (Epley, ≤12 reps) and volume (working sets only); `lib/prs.ts` PR detection;
  `db/prs.ts` rebuilds the cached `personalRecords` (call `recomputePRs` after any history edit).
- `lib/body.ts` EMA trend (alpha 0.1, day by day, carried over gaps), goal plan line, ahead/behind,
  weekly rate, projection, BMI, guardrails. `lib/csv.ts` CSV parse/map/export.
- `lib/backup.ts` validates backup files (format 1); `db/backup.ts` creates/restores them in one
  transaction, then recomputes PRs. Bump `BACKUP_FORMAT` only for breaking changes and keep
  reading old formats.
- `lib/milestones.ts` + `db/milestones.ts`: thresholds and the "already celebrated" list in
  `meta.milestones`. Anything that bulk-loads history (demo, restore) calls `markMilestonesSeen`.
- `lib/motivation.ts` the one-liners on Train (picked by situation, steady per day).
- `db/demo.ts` loads 16 weeks of demo data (`/settings?demo`, or any dev build).
- Exercise guides: `app/providers/guide.tsx` hosts one app-wide sheet (`useGuide().openGuide(id)`)
  so any screen, including the active workout, can open a guide without navigating.
  Guide content is loaded on demand (`features/exercises/guide/guide-data.ts`), the body map
  (`body-highlighter`, MIT) is imported on demand, and `lib/muscle-map.ts` maps
  free-exercise-db muscles to body-map regions. Pinned notes and favourites are in the
  `exerciseNotes` table (Dexie v2), keyed by exercise id, for built-in exercises too.
- Supersets: `supersetId` on workout and template exercises (`lib/supersets.ts`): the rest
  timer starts only after the last exercise of a round. Undo: `db/undo.ts` snapshots rows
  (and sibling order) before a delete and restores the same ids, clearing tombstones.
- `loadType` (weighted | bodyweight | assisted) on exercises: the weight field is added weight
  or assistance; volume uses the nearest weigh-in (`db/load-context.ts`). Assisted exercises
  only get rep PRs. Plate calculator (`lib/plates.ts`) and warm-up generator
  (`lib/warmups.ts`) read their setup from Settings, in the display unit.
- Track types (`lib/track.ts`): an exercise's `trackType` (reps | time | distance | cardio)
  picks the set inputs (`trackFields`); sets store `durationSec` / `distanceM` with `reps`
  null, so volume, e1RM and progression skip them. PRs add `duration` and `distance`.
- Weight steps: `lib/units.ts#exerciseStep` (dumbbells 2 kg / 5 lb, kettlebells 4 kg; the
  user's own per-exercise step lives in `exerciseNotes.weightStep`, so it syncs).
- Summary: `lib/template-diff.ts#templateUpdate` never drops exercises skipped today;
  `compareWorkouts` compares set for set when fewer sets were done (`setForSet`).
- Starter plans (`lib/starter-plans.ts`, original generic splits) and "Up next"
  (`lib/up-next.ts`: least recently done template used in the last 3 weeks).
- Import from Strong / Hevy CSV: `lib/workout-import.ts` (pure parser + name matching) and
  `db/import-workouts.ts` (plan, then one transaction; duplicates by start time and name).
- Year in Review (`lib/year-review.ts`, `/review/:year`): offered on Train in December and
  January once a year has 5+ workouts; every such year is listed on Progress. Counts only
  headline PRs (weight, e1RM, duration, distance); the heaviest lift prefers barbell lifts.
- Recovery (`lib/recovery.ts`, `db/recovery.ts`): working sets of the last 7 days add fatigue
  (main muscle 1, secondary 0.5) that fades with a 36 h time constant; shown on Train as an
  estimate, with a body-map sheet loaded on demand.
- Strength levels (`lib/strength-levels.ts`): e1RM ÷ trend bodyweight against rounded
  bodyweight-ratio standards for 5 barbell lifts. The men's/women's choice is in
  `meta.strengthStandards`, which never syncs.
- Template icons are automatic "muscle focus" tiles (`components/shared/muscle-tile.tsx`,
  `lib/muscle-focus.ts`): the body map on the side the template works most, zoomed to its main
  muscles, in the template's colour. No emoji anywhere: big moments (PR toast, summary, share
  image, streak, milestones, Year in Review) use the 3D Fluent Emoji artwork in
  `src/assets/3d` via `<Art3D>`. Credits are in `public/licenses.txt` (linked from the terms).
- Onboarding (`/welcome`) shows once on a fresh install (`db/onboarding.ts`); e2e tests start
  as a returning user via `storageState` in `playwright.config.ts`.
- First-load budget: Train is the only eagerly loaded route. Keep `motion` and Radix
  DropdownMenu (floating-ui) out of it; it loads ~190 KB of gzipped JS and scores a median of
  90 on mobile Lighthouse. Check with 5 runs before adding anything to the Train screen.
- Web: exercise photos are not precached; the service worker caches each on first view
  (`exercise-images` cache), and Settings can download all of them.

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
  Accent lime = primary actions/progress only; `gold` = PRs only; `up`/`down` = better/worse,
  blue and orange (not green and red) so they stay apart for red-green colour blindness. Every
  colour signal also carries a sign, arrow, icon or word (lime and gold look alike to
  deuteranopes, so PR badges keep their trophy and label).
  Use `text-accent-ink` (not `text-accent`) for accent-coloured text so light mode has contrast.
  Tap targets ≥ 44px (`h-11`/`size-11`). Digits are tabular everywhere (set on body).
- Motion: 150–250ms; `prefers-reduced-motion` is honoured globally in index.css.
- Chart-heavy routes (Progress, Body) are lazy-loaded so Recharts stays out of the first bundle.
- No `any`. ESLint's react-hooks rules are on (including set-state-in-effect: prefer keyed remounts
  or derived state over syncing props into state in an effect).

## Android app (Capacitor 9)

- `android/` is a Capacitor project (app ID `io.github.xaverurban.overload`, never change it;
  target SDK 37, min 26). User-facing name: "Urban Workout" (`src/lib/brand.ts`); the code
  and repo stay "overload".
- Native code lives in `src/native/` and loads with a dynamic import only when
  `isNativeApp()` is true (it checks `window.Capacitor`, so the website bundle carries no
  native code). Keep it that way: never import `@capacitor/*` statically from shared code.
- Native-only behaviour: no service worker (assets are bundled), back button
  (`native/setup.ts`), haptics (`hooks/feedback.ts`), rest-timer and reminder notifications
  (driven by Dexie `liveQuery`, so any code that changes the timer or settings reschedules
  them), app shortcuts, share sheet (`features/workout/share-card.ts`).
- The Capacitor CLI needs Node 24 (`npx cap sync android`). The container here can't download
  the Android SDK, so Android builds run in CI (`.github/workflows/ci.yml`, job "Android
  build compiles").
- Icons/splash: `node scripts/generate-android-assets.mjs`, then
  `npx @capacitor/assets generate --android` (re-add the `<monochrome>` layer to
  `mipmap-anydpi-v26/*.xml` if that tool overwrites it).
- Releases: push a `v*` tag → `.github/workflows/release.yml` builds a signed AAB from the
  repository secrets. Signing and Play steps: `docs/play-store/`.
- Policy pages are static files in `public/privacy|terms|delete-account/` (excluded from the
  service worker's SPA fallback).

## Accounts and sync (Supabase)

- Optional. Off unless `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set (public values;
  GitHub repository _variables_). Setup steps: `docs/accounts-setup.md`.
- Local-first: Dexie stays the source of truth. The server has one table, `sync_rows`
  (`supabase/migrations/`), holding each synced row as JSON keyed by (user, table, id), with
  Row Level Security on `auth.uid()` and a trigger that keeps the newer `client_updated_at`
  (last write wins per row) and stamps `server_updated_at` (the pull cursor).
  `supabase/migrations.test.ts` runs the migration in PGlite to test RLS and the trigger.
- Why last-write-wins per row is enough: one person, a few devices, rarely editing the same
  row on two devices between syncs. The active workout never syncs until finished, so two
  devices can't fight over a live session.
- Outbox: the Dexie middleware in `src/sync/tracking.ts` stamps `_dirty: 1` and `_rev` (a
  per-device increasing ms time, used as `client_updated_at`) on every local write to a synced
  table, in the same transaction. Deletes go through the existing tombstones (`deletions`).
  Writes applied from the server run in a transaction marked with `markRemote()` and aren't
  re-marked. `src/sync/tables.ts` lists what syncs: built-in exercises and the PR cache don't
  (PRs are recomputed after a pull); only `meta.milestones` syncs from meta.
- `src/sync/engine.ts` is the logic (push, pull with a 60 s overlap, first-sign-in merge or
  replace), tested against `FakeTransport`. `manager.ts` runs it (start, resume, back online,
  every 5 min, 4 s after local changes) and is loaded on demand, so supabase-js never lands in
  the first-load bundle. Screens read status from the light `store.ts`.
- Sign-in: Google (native ID token + nonce on Android via `@capgo/capacitor-social-login`;
  OAuth redirect on the web) or a 6-digit email code. Sessions persist (localStorage /
  Capacitor Preferences) with auto-refresh. Account deletion calls the `delete-account` Edge
  Function (service role) in `supabase/functions/`.
- e2e builds use a fake project URL; `e2e/account.spec.ts` fakes Supabase's endpoints with
  `page.route` to test sign-in and sync, and checks that without an account nothing contacts
  the server.

## Deploying

Static build. `BASE_PATH=/sub/path/ npm run build` for a subfolder host (GitHub Pages uses
`/<repo>/`). The build copies `index.html` to `404.html` (SPA fallback for Pages);
`public/_redirects` (Netlify) and `vercel.json` (Vercel) rewrite every path to `index.html`.
The service worker precaches everything, claims the page on first visit, and auto-updates.
The Pages deploy job in CI only runs once Pages is set to "GitHub Actions" in the repo settings.

## Testing

`e2e/` holds Playwright tests (iPhone 13 viewport, Chromium): the workout flow, Progress, Body
(log, goal, CSV import/export), backup/delete/restore, offline use, and an axe accessibility
scan of the main screens in both themes, which must report no WCAG 2.1 AA violations. Prefer
accessible locators (`getByRole`, `getByLabel`); set inputs have labels like
"Weight in kg, set 1, Bench Press (Barbell)".

Unit tests run in Node; Dexie tests import `fake-indexeddb/auto` and reset with
`db.delete(); db.open()` in `beforeEach`.
