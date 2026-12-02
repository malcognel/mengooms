// Cloudflare Worker: keeps the long-lived Google "refresh token" so the app never asks to Reconnect.
// It only ever holds the drive.appdata permission (the app's own hidden Drive folder).
//
// How it works
//   1. The app makes a random "sync key" on the device and keeps it in localStorage. Only its SHA-256 goes to this Worker.
//   2. The app sends the person to GET /start. The Worker sends them to Google (offline access).
//   3. Google returns to GET /callback with a one-time code. The Worker swaps it for a refresh token (using the
//      client secret, which lives only in the Worker) and stores it under the hash of the sync key.
//   4. From then on the app calls POST /token with "Authorization: Bearer <sync key>" and gets a fresh one-hour
//      access token whenever it needs one. The app talks to Google Drive directly with that token.
//
// Settings (Cloudflare dashboard > Worker > Settings):
//   Variables:  CLIENT_ID (the public Google client id), APP_ORIGIN (https://malcognel.github.io)
//   Secret:     CLIENT_SECRET (from Google Cloud > Credentials; paste it in the dashboard yourself)
//   KV binding: TOKENS (a KV namespace)

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

const cors = (env, extra = {}) => ({
  'Access-Control-Allow-Origin': env.APP_ORIGIN,
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
  ...extra,
});

const json = (env, status, body) => new Response(JSON.stringify(body), { status, headers: cors(env, { 'Content-Type': 'application/json' }) });

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const randomId = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function google(params) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  return { ok: res.ok, body: await res.json().catch(() => ({})) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });

    // Step 2: send the person to Google.
    if (url.pathname === '/start' && request.method === 'GET') {
      const h = url.searchParams.get('h') || '';
      const back = url.searchParams.get('back') || '';
      if (!/^[0-9a-f]{64}$/.test(h)) return new Response('Bad key', { status: 400 });
      if (!back.startsWith(env.APP_ORIGIN)) return new Response('Bad return address', { status: 400 });
      const state = randomId();
      await env.TOKENS.put(`state:${state}`, JSON.stringify({ h, back }), { expirationTtl: 600 });
      const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      auth.search = new URLSearchParams({
        client_id: env.CLIENT_ID,
        redirect_uri: `${url.origin}/callback`,
        response_type: 'code',
        scope: SCOPE,
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'false',
        state,
      }).toString();
      return Response.redirect(auth.toString(), 302);
    }

    // Step 3: Google comes back with a code.
    if (url.pathname === '/callback' && request.method === 'GET') {
      const state = url.searchParams.get('state') || '';
      const saved = JSON.parse((await env.TOKENS.get(`state:${state}`)) || 'null');
      if (!saved) return new Response('This sign-in link expired. Go back to the app and try again.', { status: 400 });
      await env.TOKENS.delete(`state:${state}`);
      const sep = saved.back.includes('?') ? '&' : '?';
      const code = url.searchParams.get('code');
      if (!code) return Response.redirect(`${saved.back}${sep}gdrive=denied`, 302);
      const r = await google({ code, client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET, redirect_uri: `${url.origin}/callback`, grant_type: 'authorization_code' });
      if (!r.ok || !r.body.refresh_token) return Response.redirect(`${saved.back}${sep}gdrive=failed`, 302);
      await env.TOKENS.put(`rt:${saved.h}`, r.body.refresh_token);
      return Response.redirect(`${saved.back}${sep}gdrive=ok`, 302);
    }

    // Step 4: a fresh access token for this device.
    if (url.pathname === '/token' && request.method === 'POST') {
      const key = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (key.length < 32) return json(env, 401, { error: 'no_key' });
      const h = await sha256(key);
      const refresh = await env.TOKENS.get(`rt:${h}`);
      if (!refresh) return json(env, 401, { error: 'not_connected' });
      const r = await google({ refresh_token: refresh, client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET, grant_type: 'refresh_token' });
      if (!r.ok) {
        if (r.body.error === 'invalid_grant') { await env.TOKENS.delete(`rt:${h}`); return json(env, 401, { error: 'not_connected' }); }
        return json(env, 502, { error: 'google_error' });
      }
      return json(env, 200, { access_token: r.body.access_token, expires_in: r.body.expires_in });
    }

    // Forget this device.
    if (url.pathname === '/forget' && request.method === 'POST') {
      const key = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (key.length >= 32) await env.TOKENS.delete(`rt:${await sha256(key)}`);
      return json(env, 200, { ok: true });
    }

    return new Response('MENGOOMS token helper', { status: 200 });
  },
};
