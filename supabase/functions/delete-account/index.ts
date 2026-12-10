// Deletes the signed-in user's synced data and their account.
// Called from the app (Settings → Account → Delete account) with the user's own session.
// Uses the service role, which only exists inside Supabase's function runtime.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST')
    return new Response('Method not allowed', { status: 405, headers: cors })

  const url = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!jwt) return new Response('Not signed in', { status: 401, headers: cors })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  // Who is asking? Verified against Supabase Auth, not trusted from the request body.
  const { data, error } = await admin.auth.getUser(jwt)
  if (error || !data.user) return new Response('Not signed in', { status: 401, headers: cors })
  const userId = data.user.id

  const del = await admin.from('sync_rows').delete().eq('user_id', userId)
  if (del.error)
    return new Response(`Could not delete data: ${del.error.message}`, {
      status: 500,
      headers: cors,
    })
  const gone = await admin.auth.admin.deleteUser(userId)
  if (gone.error)
    return new Response(`Could not delete account: ${gone.error.message}`, {
      status: 500,
      headers: cors,
    })

  return new Response(JSON.stringify({ deleted: true }), {
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
})
