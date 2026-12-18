# Privacy policy: wording for when sync is switched on

The live policy (`public/privacy/index.html`) is accurate while accounts are switched off,
which they are until the Supabase project is connected (`VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` set). Its "Changes" section promises an update **before** accounts
are released, so publish this wording in the same change that sets those variables, and
switch the Data safety form to the "After sync" answers in `data-safety.md` at the same time.

Replace the "What we collect" section with:

> **What we collect**
>
> Without an account: nothing. The app has no analytics, no advertising and no crash
> reporting, and your data stays on your device.
>
> If you choose to sign in (optional), we store, so it can sync between your devices:
>
> - your email address and an account ID;
> - your workouts, templates, exercises you create (including a small photo if you add one),
>   body weight and waist entries, and settings.
>
> It's stored with our database provider, Supabase, in the EU (Ireland), encrypted in transit
> and at rest, and only your account can read it. Your men's/women's choice for strength
> levels is never uploaded. We don't sell or share any of it, and we don't use it for
> advertising or analytics.

Replace "Your choices" with:

> - **Export:** Settings → Backup → Back up now (all data, as a file), or Settings → Move your
>   history → Export CSV (every set as a spreadsheet).
> - **Delete on this device:** Settings → Danger zone → Delete all data, or uninstall the app.
> - **Delete your account:** Settings → Account → Delete account removes your account and
>   everything stored with it, straight away. You can also email
>   urbanworkouttracker@gmail.com from your account's address and we'll delete it within 30
>   days.

Replace "Selling and sharing" with:

> We don't sell your data or share it with anyone. Supabase stores it for us as a service
> provider and can't use it for anything else.

Replace "Changes" with:

> If we change what we collect, we'll update this page and the date at the top before that
> version is released.

Also update the date at the top of the page, and check that the region above matches the
Supabase project's actual region.
