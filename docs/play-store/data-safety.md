# Data safety form

Play Console → **Policy → App content → Data safety**.

These answers match what the app does **today** (version 2.0.0 beta, before accounts and sync).
When the accounts/sync release ships, update the form with the "After sync" answers at the
bottom **before** publishing that release.

## Current answers (no accounts)

**Does your app collect or share any of the required user data types?** → **No**

Why this is accurate:

- Everything the user logs is stored only on the device, in the app's private storage.
- The app has no backend, no analytics, no crash reporting and no ads SDK.
- Notifications are scheduled locally on the device.
- Data that never leaves the device isn't "collected" under Play's definition.
- Android's own device backup is Google's service under the user's Google account, not
  collection by the developer.
- Features added since then don't change this: strength levels keep the men's/women's
  standards choice on the device (never synced), Strong/Hevy import and CSV export work on the
  file the user picks, and share images go only where the user sends them.

Then:

- **Is all of the user data collected by your app encrypted in transit?** Not asked when you
  answer "No" above.
- **Do you provide a way for users to request that their data is deleted?** You'll be asked
  for a delete URL in the account-deletion section if accounts exist. With no accounts, Play
  doesn't require it, but you can still give
  `https://xaverurban.github.io/overload/delete-account/index.html`.

## After sync ships (Phase 4–5): answers to switch to

Collected (only when the user signs in, which is optional):

| Data type                                                     | Collected                                   | Shared | Optional?                 | Purpose                  |
| ------------------------------------------------------------- | ------------------------------------------- | ------ | ------------------------- | ------------------------ |
| Personal info → Email address                                 | Yes                                         | No     | Yes (sign-in is optional) | Account management       |
| Personal info → User IDs                                      | Yes                                         | No     | Yes                       | Account management       |
| Health and fitness → Fitness info (workouts)                  | Yes                                         | No     | Yes                       | App functionality (sync) |
| Health and fitness → Health info (body weight, waist, height) | Yes                                         | No     | Yes                       | App functionality (sync) |
| Photos and videos → Photos                                    | Yes, if a custom exercise has a small photo | No     | Yes                       | App functionality (sync) |

- Data is **encrypted in transit** (HTTPS): **Yes**.
- Users can **request deletion**: **Yes**, in the app (Settings → Account → Delete account) and
  at the delete-account URL above.
- **Processed ephemerally?** No. It's stored so it can sync.
- Not used for ads, analytics or personalisation. Not shared with third parties; the hosting
  provider (Supabase) processes it on our behalf, which Play doesn't count as sharing.
