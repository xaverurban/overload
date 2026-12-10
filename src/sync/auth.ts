import { isNativeApp } from '@/native/platform'
import { supabase } from './client'
import { GOOGLE_WEB_CLIENT_ID } from './config'

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

let socialReady: Promise<void> | null = null

/**
 * Google sign-in.
 * - Android: the native Google account picker returns an ID token; Supabase verifies it.
 *   A random nonce is sent to Google hashed (SHA-256) and to Supabase in plain form, so a
 *   stolen token can't be replayed.
 * - Web: Supabase's OAuth redirect, coming back to Settings.
 */
export async function signInWithGoogle(): Promise<void> {
  if (!isNativeApp()) {
    const { error } = await supabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}${import.meta.env.BASE_URL}settings` },
    })
    if (error) throw new Error(error.message)
    return
  }
  if (!GOOGLE_WEB_CLIENT_ID) throw new Error('Google sign-in isn’t set up in this build yet.')
  const { SocialLogin } = await import('@capgo/capacitor-social-login')
  socialReady ??= SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_CLIENT_ID } })
  await socialReady
  const rawNonce = hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
  const hashedNonce = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce)))
  const res = await SocialLogin.login({
    provider: 'google',
    options: { scopes: ['email', 'profile'], nonce: hashedNonce },
  })
  const idToken = 'idToken' in res.result ? res.result.idToken : null
  if (!idToken) throw new Error('Google didn’t return a sign-in token.')
  const { error } = await supabase().auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
    nonce: rawNonce,
  })
  if (error) throw new Error(error.message)
}

/** Sends a 6-digit sign-in code (no passwords). New emails get an account. */
export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await supabase().auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: true },
  })
  if (error) throw new Error(error.message)
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const { error } = await supabase().auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: 'email',
  })
  if (error) throw new Error(error.message)
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut()
  if (isNativeApp()) {
    try {
      const { SocialLogin } = await import('@capgo/capacitor-social-login')
      await SocialLogin.logout({ provider: 'google' })
    } catch {
      // Not signed in with Google: nothing to do.
    }
  }
}

/** Deletes the account and all its synced data (server-side, with the service role). */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase().functions.invoke('delete-account', { method: 'POST' })
  if (error) throw new Error(error.message)
  await supabase().auth.signOut({ scope: 'local' })
}
