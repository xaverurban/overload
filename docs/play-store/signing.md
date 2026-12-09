# Signing the Android app

Google Play uses **Play App Signing**: Google keeps the key that signs the app people install.
You keep an **upload key**, which signs the files you send to Google. If you ever lose the
upload key, Google can reset it, but avoiding that hassle is worth five minutes now.

Never commit the keystore or its passwords. `.gitignore` already blocks `*.jks`, `*.keystore`
and `key.properties`.

## 1. Create the upload keystore (once, on your own computer)

You need a Java JDK (17 or newer) for `keytool`. On a Mac: `brew install openjdk`. On Windows:
install "Eclipse Temurin JDK" from adoptium.net. Android Studio also ships one.

Run this in a folder **outside** the repository (for example your home folder):

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

It asks for a keystore password, then your name and country (these go into the certificate,
not the store listing), then a key password (pressing Enter reuses the keystore password).

Then:

- Store `upload.jks` and both passwords in a password manager.
- Make a second backup copy of `upload.jks` somewhere safe, such as an encrypted cloud drive.

## 2. Add the four GitHub secrets

GitHub → the repository → **Settings → Secrets and variables → Actions → New repository
secret**. Add:

| Secret                      | Value                                                                 |
| --------------------------- | --------------------------------------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | the keystore file as base64 (see below)                               |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password                                                 |
| `ANDROID_KEY_ALIAS`         | `upload`                                                              |
| `ANDROID_KEY_PASSWORD`      | the key password (same as the keystore password if you pressed Enter) |

Get the base64 text:

- **Mac:** `base64 -i upload.jks | pbcopy` (it's now on your clipboard)
- **Linux:** `base64 -w0 upload.jks`
- **Windows (PowerShell):** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks")) | Set-Clipboard`

## 3. Build a release

Push a tag and the **Android release** workflow builds a signed `.aab` and attaches it to a
GitHub Release:

```bash
git tag v2.0.0-beta.1
```

```bash
git push origin v2.0.0-beta.1
```

`versionName` is the tag without the `v`. `versionCode` is calculated from the tag so it always
goes up: `2.0.0-beta.1` → 2000001, `2.0.0-beta.2` → 2000002, `2.0.0` → 2000099.

The **first** upload to Play Console must be done by hand: download the `.aab` from the GitHub
Release and upload it in Play Console → Test and release → Testing → Closed testing.

## 4. SHA-1 fingerprints (needed for Google sign-in)

Google sign-in in the Android app checks which keys signed it. Register **both** of these
in Google Cloud Console → APIs & Services → Credentials → your Android OAuth client:

- **Upload key** (yours):

  ```bash
  keytool -list -v -keystore upload.jks -alias upload
  ```

  Copy the `SHA1:` line.

- **App signing key** (Google's): Play Console → your app → **Test and release → Setup → App
  signing** → "App signing key certificate" → SHA-1. This only exists after your first upload.

For testing a debug build on your own phone, also add the debug key's SHA-1:

```bash
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android
```

## Building locally (optional)

With Android Studio installed:

```bash
npm run build
```

```bash
npx cap sync android
```

```bash
npx cap open android
```

The Capacitor 9 command-line tool needs Node 24 or newer. For a local signed build, create
`android/key.properties` (ignored by git):

```properties
storeFile=/full/path/to/upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```
