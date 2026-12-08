# Overload

A fast, offline gym tracker for your phone. Log a set in one tap, see at a glance whether you
beat last time, and watch your strength and body-weight trends. No account and no server:
everything stays on your device, and it keeps working in a basement gym with no signal.

<p>
  <img src="docs/screenshots/train.png" width="200" alt="Train tab: weekly goal ring, streak and workout templates" />
  <img src="docs/screenshots/workout.png" width="200" alt="Active workout: sets pre-filled from last time, ticked sets compared with last time, rest timer" />
  <img src="docs/screenshots/progress.png" width="200" alt="Progress tab: weekly stats, consistency calendar and weekly volume chart" />
  <img src="docs/screenshots/body.png" width="200" alt="Body tab: weight trend line against a goal plan" />
</p>

## What it does

- **Train.** Start from a template or an empty workout. Every set is pre-filled from last time,
  so repeating it is one tap on ✓. Ticking a set shows how it compares (`+1 rep`, `+2.5 kg`,
  `= same`, or a gold **PR**). A rest timer starts on its own, beeps and vibrates when done,
  and survives a locked screen or a page reload. The screen stays awake during a workout.
- **Progression hints.** If you hit the top of your rep range on every set last time, it
  suggests the next weight up (double progression).
- **Summary.** After you finish: duration, volume, sets, PRs with confetti, a comparison with
  your last similar session, and an offer to update the template if you changed it.
- **History.** Every workout, grouped by week, fully editable afterwards (PRs are recalculated).
- **Progress.** Weekly streak, volume and workouts per week against your goal, sets per muscle
  group, a consistency calendar, recent PRs, and a page per exercise with its estimated 1RM
  trend. Every chart can also be read as a table.
- **Body.** Daily weigh-ins with a smoothed trend line (the Hacker's Diet method), a goal with a
  plan line ("ahead of plan by 0.3 kg"), projected goal date, BMI, gentle safety warnings, an
  optional waist log, and CSV import (from smart-scale apps) and export.
- **Backup.** One-tap JSON backup and restore. A reminder appears if you haven't backed up in
  two weeks.
- kg or lb, dark or light theme, installable as an app, works fully offline.

## Run it locally

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the URL it prints (http://localhost:5173). To try it on your phone, run
`npm run dev -- --host` and open the "Network" URL on a phone on the same Wi-Fi.

To see the app full of realistic data, open `/settings?demo` and tap **Load demo data**
(16 weeks of workouts and weigh-ins). It replaces whatever is in that browser.

Other commands:

| Command                      | What it does                                            |
| ---------------------------- | ------------------------------------------------------- |
| `npm run build`              | Type-check and build the production app into `dist/`    |
| `npm run preview`            | Serve the production build (service worker included)    |
| `npm test`                   | Unit tests (Vitest)                                     |
| `npm run e2e -- --trace off` | End-to-end tests in a phone-sized Chromium (Playwright) |
| `npm run lint`               | ESLint                                                  |
| `npm run format`             | Prettier                                                |

The first time you run the end-to-end tests, install their browser with
`npx playwright install chromium`.

## Deploy it for free

The build is a folder of static files (`dist/`), so any static host works. Pick one.

### GitHub Pages (already set up in this repo)

The workflow in `.github/workflows/ci.yml` checks every push and, on `main`, publishes the app
to `https://<your-username>.github.io/<repo-name>/`. It stays switched off until you turn
Pages on:

1. On GitHub, open the repo's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab, pick **CI & deploy**, and click **Run workflow** on `main` (or just
   push to `main`).

When it finishes, the address appears on the run and under Settings → Pages. The workflow
builds with `BASE_PATH=/<repo-name>/` so the app works from that subfolder, and a `404.html`
copy of the app makes links like `/overload/history` load correctly.

### Netlify

Sign in at [netlify.com](https://www.netlify.com), choose **Add new site → Import an existing
project**, and pick this repo. Use build command `npm run build` and publish directory `dist`.
`public/_redirects` already sends every path to the app.

### Vercel

Sign in at [vercel.com](https://vercel.com), choose **Add New → Project**, and import this repo.
It detects Vite; keep the defaults. `vercel.json` already sends every path to the app.

### Any other static host

```bash
npm run build
```

Upload the contents of `dist/`. Configure the host to serve `index.html` for unknown paths. If
the app lives in a subfolder rather than at the root of the domain, build with that path:

```bash
BASE_PATH=/my-folder/ npm run build
```

The host must use HTTPS, which installing as an app and offline mode require (`localhost` is
the exception).

## Put it on your home screen

Once it's deployed, open the address on your phone. After installing, it opens full screen like
a normal app and works offline.

**iPhone (Safari):**

1. Open the app's address in **Safari** (other browsers on iPhone can't install it).
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.

**Android (Chrome):**

1. Open the app's address in **Chrome**.
2. Tap **Install** if a prompt appears. Otherwise tap the **⋮** menu, then **Add to Home
   screen** (or **Install app**) and confirm.

Updates install themselves: when a new version is deployed, the app picks it up the next time
you open it.

## Your data

- Everything is stored in your browser's IndexedDB on that device. There is no server and no
  account, and nothing is sent anywhere.
- The app asks the browser to keep its storage permanently. Even so, browsers can clear site
  data (for example clearing history, or Safari removing data for sites you haven't used in a
  long time), and data doesn't move between devices or browsers by itself.
- So **back up regularly**: Settings → Backup → **Back up now** saves a JSON file. In the
  installed iPhone app this opens the share sheet, so you can save it to Files or iCloud Drive.
  **Restore** loads a backup on any device, after showing you what's in it.
- Weigh-ins can also be exported and imported as CSV from the Body tab's ⋮ menu.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS, Radix UI, Dexie (IndexedDB), Recharts, Motion, and
vite-plugin-pwa (Workbox) for the offline service worker. The calculations (estimated 1RM,
volume, PR detection, weight trend, BMI, goal projection, streaks, progression hints,
comparisons, CSV and backup validation) are plain functions in `src/lib/`, each with unit tests.
See [CLAUDE.md](CLAUDE.md) for the code layout and conventions.

The built-in exercise library comes from
[free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain, Unlicense).
