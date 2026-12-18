# Urban Workout

A fast gym tracker for your phone, on Android (Google Play) and the web. Log a set in one tap,
see at a glance whether you beat last time, learn how to do every lift, and watch your
strength and body-weight trends. No account needed: everything stays on your device and keeps
working in a basement gym with no signal. (The code and repo are called `overload`.)

<p>
  <img src="docs/play-store/graphics/screenshot-1-train.png" width="200" alt="Train: the workout that's up next, weekly goal and a muscle recovery estimate" />
  <img src="docs/play-store/graphics/screenshot-2-workout.png" width="200" alt="Workout: sets pre-filled from last time, with PR badges as sets are ticked" />
  <img src="docs/play-store/graphics/screenshot-4-progress.png" width="200" alt="Progress: a trend line per exercise and strength levels" />
  <img src="docs/play-store/graphics/screenshot-5-guide.png" width="200" alt="Exercise guide: photos and plain steps" />
</p>

## What it does

- **Train.** Starter plans or your own templates; "Up next" picks the one that's due. Every set
  is pre-filled from last time, so repeating it is one tap on ✓, and ticking it shows how it
  compares (`+1 rep`, `+2.5 kg`, or a gold **PR**). Rest timer with a lock-screen notification
  on Android, supersets, warm-ups, a plate calculator, swap an exercise, undo, and timed,
  distance and cardio exercises. Tap an exercise's title to fold it away.
- **Guides.** 173 exercises with start and end photos, plain steps, form cues and a body map.
- **Progression hints** in the steps your equipment comes in, and a fair comparison with last
  time even when you cut a session short.
- **Summary** after each workout: duration, volume, sets, PRs with confetti, shareable as an
  image.
- **History**, grouped by week, searchable by exercise and fully editable afterwards.
- **Progress.** A trend per exercise, strength levels for the big barbell lifts, weekly volume,
  sets per muscle group, a consistency calendar and recent PRs. Every chart can also be read as
  a table. A **Year in Review** tells the year's story.
- **Recovery.** An estimate of which muscle groups are fresh, from the last 7 days of sets.
- **Body.** Daily weigh-ins with a smoothed trend line, a goal plan, BMI and a waist log.
- **Your data.** Backup and restore, import from Strong or Hevy, export every set as CSV, and
  optional accounts with cloud sync (off until a Supabase project is connected).
- kg or lb, dark or light theme, works fully offline.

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

- Everything is stored on the device (IndexedDB). Without an account nothing is sent anywhere.
  Signing in is optional and only syncs your own data to your own account.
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
