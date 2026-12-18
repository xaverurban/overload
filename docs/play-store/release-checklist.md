# Release checklist: from zero to production

Work through these in order. The slow steps (identity verification, 14-day test) are first.

## 1. Accounts (do these early)

- [ ] **Google Play developer account** at https://play.google.com/console: personal account,
      one-time US$25 fee. Identity verification can take a few days.
- [ ] **App Gmail:** urbanworkouttracker@gmail.com, with 2-Step Verification on. Also used to
      send sign-in codes once accounts ship.
- [ ] Line up **at least 12 testers** (see the message below). New personal developer accounts
      must run a closed test with 12+ testers **opted in for 14 days in a row** before
      production access is granted.

## 2. Signing and the first build

- [ ] Create the upload keystore and add the 4 GitHub secrets: see `signing.md`.
- [ ] Tag the first beta: `git tag v2.0.0-beta.1`, then `git push origin v2.0.0-beta.1`.
- [ ] Wait for the **Android release** workflow and download the `.aab` from the GitHub Release.

## 3. Create the app in Play Console

- [ ] **Create app:** name "Urban Workout Tracker", default language English (United
      Kingdom or United States), App, Free.
- [ ] Accept the declarations (developer programme policies, US export laws).
- [ ] Keep **Play App Signing** on (the default).

## 4. App content (Policy → App content)

- [ ] **Privacy policy:** `https://xaverurban.github.io/overload/privacy/index.html`
- [ ] **Ads:** No ads.
- [ ] **App access:** All functionality is available without special access (no login needed).
- [ ] **Content rating:** see `content-rating.md`.
- [ ] **Target audience:** 18+, see `target-audience.md`.
- [ ] **Data safety:** see `data-safety.md` (current answers).
- [ ] **Health apps:** see `health-declaration.md`.
- [ ] **Exact alarm permission** (if asked): the app uses `SCHEDULE_EXACT_ALARM` for its rest
      timer, a user-visible timer the user starts. It's requested only when the user turns on
      "Precise rest timing" in Settings.
- [ ] **Financial features / government / news:** None.

## 5. Store listing

- [ ] Fill in from `listing.md`; upload graphics from `graphics/`.

## 6. Closed test (starts the 14-day clock)

- [ ] Test and release → Testing → **Closed testing** → create a track (e.g. "Beta").
- [ ] **Testers:** add an email list with your testers' Google account emails, or use a
      Google Group.
- [ ] **Create release:** upload the `.aab` **by hand** (the first upload must be manual),
      release name "2.0.0 beta 1", notes from the GitHub Release.
- [ ] Review and roll out. Google reviews it (hours to a few days).
- [ ] Send testers the **opt-in link** (Closed testing → Testers → "Join on the web").
- [ ] Check after a day that 12+ testers show as opted in. Keep them opted in for **14 days in
      a row**. Ship new betas to the same track meanwhile; that doesn't reset the clock.

## 7. Google sign-in setup (when accounts ship)

- [ ] After the first upload, copy the **App signing key** SHA-1 from Test and release → Setup
      → App signing, and add it (plus the upload key SHA-1) to the Android OAuth client. See
      `signing.md`.

## 8. Production

- [ ] After 14 days: Dashboard → **Apply for production** and answer the questions about
      your test (what testers did, what you changed).
- [ ] Once approved: Production → Create release → choose the latest `.aab` from the library
      → roll out (consider a staged rollout, e.g. 20%).

---

## Message to send testers

> Hi! I've built a gym tracking app (Urban Workout) and need a few people to help test it
> on Android before it goes on the Play Store. Google requires at least 12 testers who stay
> signed up for 14 days, so you'd be doing me a big favour.
>
> 1. Open this link on your Android phone, signed in with the Google account you use for the
>    Play Store: [OPT-IN LINK]
> 2. Tap "Become a tester", then follow the link to install it from Google Play.
> 3. Keep it installed and **stay in the test for 14 days**. Please don't leave the test
>    early, or Google's count resets. Using it for a workout or two and telling me what
>    feels off would be amazing, but even just keeping it installed helps.
>
> It's free, has no ads, and doesn't need an account. Your workouts stay on your phone.
> Thank you!

Replace `[OPT-IN LINK]` with the link from Closed testing → Testers.

## Later: switching on accounts and sync

- [ ] Set up Supabase as in `../accounts-setup.md`, and add `VITE_SUPABASE_URL` and
      `VITE_SUPABASE_ANON_KEY` as GitHub Actions variables.
- [ ] In the same change, publish the privacy wording in `privacy-sync-update.md`.
- [ ] Switch the Data safety form to the "After sync" answers in `data-safety.md` before that
      release goes out.
- [ ] Add `• Optional account with cloud sync` to the release notes.
