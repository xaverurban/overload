# Setting up accounts and sync

Accounts are optional in the app. Until these steps are done, builds have no Account section
and everything else works as before. Do them in order. Nothing here needs to be sent to
Claude except the three **public** values marked 📤.

## 1. Create the Supabase project

1. Sign up at https://supabase.com (the free plan is enough) and click **New project**.
2. **Name:** `urban-workout`. **Region:** _West EU (Ireland)_. Choose a strong **database
   password** and save it in your password manager (you'll need it in step 2).
3. When it's ready, open **Project Settings → API** (or **Connect**):
   - 📤 **Project URL**, like `https://abcd1234.supabase.co`
   - 📤 **anon / publishable key**
     Both are public by design (security comes from Row Level Security). Send them to Claude, or
     add them yourself as GitHub **variables** (step 6).
4. The **project ref** is the `abcd1234` part of the URL.

## 2. Let GitHub deploy the database and function

GitHub → the repository → **Settings → Secrets and variables → Actions → Secrets → New
repository secret**:

| Secret                  | Where to get it                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `SUPABASE_ACCESS_TOKEN` | supabase.com → your avatar → **Account preferences → Access tokens → Generate new token** |
| `SUPABASE_DB_PASSWORD`  | the database password from step 1                                                         |
| `SUPABASE_PROJECT_REF`  | the project ref from step 1                                                               |

Then GitHub → **Actions → Supabase deploy → Run workflow**. It creates the `sync_rows` table
(with Row Level Security) and deploys the `delete-account` function.

Prefer doing it yourself? With the Supabase CLI installed:

```bash
supabase link --project-ref YOUR_PROJECT_REF
```

```bash
supabase db push && supabase functions deploy delete-account
```

## 3. Email sign-in codes (Gmail SMTP)

Supabase's built-in email only reaches your own team, so real users need your own sender.

1. Sign in to **urbanworkouttracker@gmail.com** → Google Account → **Security** → turn on
   **2-Step Verification**.
2. Same page → **App passwords** (search "app passwords") → create one named "Supabase". Copy
   the 16-character password. **Don't send it to anyone, including Claude.**
3. Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   - Sender email: `urbanworkouttracker@gmail.com`
   - Sender name: `Urban Workout`
   - Host: `smtp.gmail.com`, Port: `465`
   - Username: `urbanworkouttracker@gmail.com`
   - Password: the app password
4. **Authentication → Emails → Templates → Magic Link**: make the email show the code. Replace
   the body with:

   ```html
   <h2>Your Urban Workout sign-in code</h2>
   <p>Enter this code in the app:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   <p>It expires in an hour. If you didn't ask for it, you can ignore this email.</p>
   ```

   Do the same for **Confirm signup** (first-time sign-ins use that template).

5. **Authentication → Providers → Email**: enabled. Turn **Confirm email** on (the code is the
   confirmation). Leave passwords unused; the app never asks for one.

Gmail allows about 500 emails a day, plenty for this app.

## 4. Allowed sign-in redirects

Supabase → **Authentication → URL Configuration**:

- **Site URL:** `https://xaverurban.github.io/overload/`
- **Redirect URLs:** add
  - `https://xaverurban.github.io/overload/settings`
  - `http://localhost:5173/settings` (local development)

(The Android app signs in with Google natively and doesn't use redirects.)

## 5. Google sign-in

### Google Cloud

1. https://console.cloud.google.com → create a project named `Urban Workout`.
2. **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type **External**. App name `Urban Workout`, support email
     urbanworkouttracker@gmail.com.
   - Authorised domain: `supabase.co` (and `github.io` if offered).
   - Scopes: only `openid`, `email`, `profile` (no Google review needed).
   - **Publish app** so anyone can sign in (otherwise only listed test users can).
3. **Credentials → Create credentials → OAuth client ID → Web application**:
   - Name: `Urban Workout web`
   - Authorised JavaScript origins: `https://xaverurban.github.io`
   - Authorised redirect URIs: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
   - Create. 📤 Copy the **Client ID** (public) for Claude or step 6. Keep the **Client secret**
     for the next step only.
4. **Create credentials → OAuth client ID → Android** (make one per SHA-1, or add several):
   - Package name: `io.github.xaverurban.overload`
   - SHA-1: the **upload key**'s, and after your first Play upload also the **app signing
     key**'s (see `docs/play-store/signing.md` → "SHA-1 fingerprints").

### Supabase

**Authentication → Providers → Google** → enable:

- **Client IDs:** the Web client ID (if the field takes several, add the Android client IDs too,
  comma-separated)
- **Client Secret:** the Web client secret
- **Skip nonce check:** leave **off** (the app sends a nonce)

## 6. Turn accounts on in the builds

GitHub → **Settings → Secrets and variables → Actions → Variables → New repository
variable** (variables, not secrets: these are public):

| Variable                    | Value                      |
| --------------------------- | -------------------------- |
| `VITE_SUPABASE_URL`         | the Project URL            |
| `VITE_SUPABASE_ANON_KEY`    | the anon / publishable key |
| `VITE_GOOGLE_WEB_CLIENT_ID` | the Web client ID          |

The next push to `main` deploys the website with accounts; the next release tag builds the
Android app with them. For local development put the same three lines in `.env.local`
(git-ignored).

## How sync works (short)

- The phone's own database stays the source of truth; the app works offline and without an
  account.
- Each change is marked on the device as it's saved, uploaded in the background, and
  downloaded on other devices. Conflicts: the most recent edit of a row wins.
- A workout in progress only syncs once it's finished.
- Built-in exercises ship with the app and aren't synced; personal records are recalculated
  on each device.
- Deleting the account (Settings → Account and sync) erases all synced data and the account
  itself, then asks whether to also clear the phone.
