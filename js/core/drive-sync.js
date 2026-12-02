// Live copy of an account into the person's own Google Drive, in the hidden "app data" space that only this
// app can open (scope drive.appdata). It is what lets the same account be opened on any browser:
// the account record, the latest backup, a few older backups and the photos are all kept there.
// Sign-in to Google uses Google Identity Services in the browser. No server is involved and no
// client secret exists: the OAuth "client id" is public and is set once in Settings > Backup history.
import { idb } from '../mock/idb.js';
import { server } from '../mock/server.js';
import { collect, onSnapshot, history, countRecords } from '../mock/history.js';
import { Auth } from './auth.js';
import { toast } from '../ui/overlay.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GIS = 'https://accounts.google.com/gsi/client';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const CLIENT_KEY = 'pp_gclient';
// The public OAuth client id (not a secret). Put it here once so every browser knows it before sign-in.
const DEFAULT_CLIENT = '55934168054-9gtvcirj6qp2okql7orra37gqksc4s7c.apps.googleusercontent.com';
const KEY = (userId) => `__drive:${userId}`;
const PHOTO_BUCKET = 'user-photos';
const KEEP_HISTORY = 30;

let installed = false;
let gis = null;
let tokenClient = null;
let token = null; // { value, exp }
let pending = null;
const BLOCK_KEY = 'pp_gblock';
const TOKEN_KEY = 'pp_gtoken';
// A silent attempt can open a Google window, and on a phone that can reload the page. The block is written
// BEFORE the attempt and kept in localStorage, so a reload in the middle cannot start the next attempt.
const silentBlocked = () => { try { return Number(localStorage.getItem(BLOCK_KEY) || 0) > Date.now(); } catch { return false; } };
const setBlock = (on) => { try { if (on) localStorage.setItem(BLOCK_KEY, String(Date.now() + 30 * 60000)); else localStorage.removeItem(BLOCK_KEY); } catch { /* ignore */ } };
function loadToken() {
  try { const t = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); return t && t.exp > Date.now() + 60000 ? t : null; } catch { return null; }
}
function keepToken(t) { try { if (t) sessionStorage.setItem(TOKEN_KEY, JSON.stringify(t)); else sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }
token = loadToken();
const sent = new Map(); // userId → photo keys already uploaded this session

const enc = (s) => encodeURIComponent(String(s)).replace(/'/g, '%27');
const read = async (userId) => (await idb.get('tables', KEY(userId))) || null;
const save = (userId, rec) => idb.put('tables', KEY(userId), rec);

export const clientId = () => { try { return localStorage.getItem(CLIENT_KEY) || DEFAULT_CLIENT; } catch { return DEFAULT_CLIENT; } };
export function setClientId(id) {
  const v = String(id || '').trim();
  if (v && !/^[\w.\-]+\.apps\.googleusercontent\.com$/.test(v)) throw new Error('That does not look like a Google client id. It ends with .apps.googleusercontent.com');
  try { if (v) localStorage.setItem(CLIENT_KEY, v); else localStorage.removeItem(CLIENT_KEY); } catch { /* ignore */ }
  tokenClient = null;
  token = null;
  keepToken(null);
}

function loadGis() {
  gis = gis || new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = GIS;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gis = null; reject(new Error('Could not load Google sign-in. Check your internet connection.')); };
    document.head.append(s);
  });
  return gis;
}

/** An access token. `interactive` may show the Google pop-up, so call it from a click. Silent calls may fail. */
function getToken(interactive) {
  if (token && token.exp > Date.now() + 60000) return Promise.resolve(token.value);
  const id = clientId();
  if (!id) return Promise.reject(new Error('Set the Google client id first.'));
  // No waiting before the Google window opens: phones block a window that opens after any delay from the tap.
  if (!window.google?.accounts?.oauth2) return loadGis().then(() => getToken(interactive));
  if (!interactive && silentBlocked()) return Promise.reject(new Error('Google needs you to tap Reconnect.'));
  if (pending && !interactive) return pending; // a tap always starts its own request, never joins a silent one
  let mine = null;
  mine = new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(reject, new Error('Google did not answer. Tap Reconnect.')), interactive ? 120000 : 15000);
    const done = (fn, v) => {
      clearTimeout(timer);
      if (pending === mine) pending = null;
      if (fn === resolve) setBlock(false);
      fn(v);
    };
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) return done(reject, new Error(r.error === 'access_denied' ? 'Access to Google Drive was not allowed.' : `Google: ${r.error}`));
        token = { value: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        keepToken(token);
        done(resolve, token.value);
      },
      error_callback: (e) => done(reject, new Error(e.type === 'popup_closed' ? 'The Google window was closed.' : e.type === 'popup_failed_to_open' ? 'The browser blocked the Google window. Allow pop-ups for this site, then tap Reconnect again.' : 'Google needs you to tap Reconnect.')),
    });
    if (!interactive) setBlock(true);
    tokenClient.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
  pending = mine;
  return mine;
}

async function call(url, opts = {}, interactive = false) {
  const t = await getToken(interactive);
  let res;
  try {
    res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${t}` } });
  } catch (e) {
    const what = `${opts.method || 'GET'} ${new URL(url).pathname.split('/').slice(-2).join('/')}`;
    throw new Error(`Could not reach Google Drive (${what}: ${e.message}). Check the connection, then tap Reconnect.`);
  }
  if (res.status === 401) { token = null; keepToken(null); throw new Error('Google sign-in expired. Tap Reconnect.'); }
  if (!res.ok) throw new Error(`Google Drive said ${res.status}${res.status === 403 ? ' (is the Drive API turned on for your client id?)' : ''}.`);
  return res;
}

/** name → { id, modifiedTime } for everything this app keeps in the account's hidden folder. */
async function listAll(interactive = false) {
  const out = new Map();
  let page = '';
  do {
    const url = `${API}?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime)${page ? `&pageToken=${page}` : ''}`;
    const j = await (await call(url, {}, interactive)).json();
    for (const f of j.files || []) out.set(f.name, f);
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

async function put(files, name, body, type = 'application/json') {
  const old = files.get(name);
  const bytes = body instanceof Blob ? body : new Blob([body], { type });
  if (old) {
    const r = await call(`${UPLOAD}/${old.id}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': type }, body: bytes });
    const f = await r.json();
    old.modifiedTime = f.modifiedTime;
    return f.modifiedTime;
  }
  const boundary = `mg${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name, parents: ['appDataFolder'] });
  const form = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`, bytes, `\r\n--${boundary}--`]);
  const res = await call(`${UPLOAD}?uploadType=multipart&fields=id,name,modifiedTime`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: form });
  const f = await res.json();
  files.set(name, { id: f.id, name, modifiedTime: f.modifiedTime });
  return f.modifiedTime;
}

const fetchFile = async (f) => call(`${API}/${f.id}?alt=media`);

async function uploadPhotos(userId, prefixName, files) {
  const prefix = `${PHOTO_BUCKET}/${userId}/`;
  const done = sent.get(userId) || new Set();
  sent.set(userId, done);
  for (const key of await idb.keys('objects')) {
    const k = String(key);
    if (!k.startsWith(prefix) || done.has(k)) continue;
    const name = `${prefixName}~photo~${enc(k.slice(prefix.length))}`;
    if (!files.has(name)) {
      const blob = await idb.get('objects', key);
      if (blob) await put(files, name, blob, blob.type || 'image/jpeg');
    }
    done.add(k);
  }
}

/** Fold what other devices put in Drive into this account. Returns { added, updated, photos }. */
async function pullFrom(userId, p, files, force = false) {
  const f = files.get(`${p}~latest.json`);
  const rec = await read(userId);
  const accounts = [...files.keys()].filter((n) => n.endsWith('~account.json')).map((n) => decodeURIComponent(n.slice(0, -'~account.json'.length)));
  if (!f) return { added: 0, updated: 0, photos: 0, empty: true, accounts };
  if (!force && rec?.remote_at && rec.remote_at === f.modifiedTime) return { added: 0, updated: 0, photos: 0, skipped: true, accounts };
  const data = JSON.parse(await (await fetchFile(f)).text());
  const res = await history.merge(server, userId, data);
  let photos = 0;
  for (const [name, pf] of files) {
    if (!name.startsWith(`${p}~photo~`)) continue;
    const path = decodeURIComponent(name.slice(`${p}~photo~`.length));
    if (!/^[\w.\-@+ ]+(\/[\w.\-@+ ]+)*$/.test(path) || path.includes('..')) continue;
    const key = `${PHOTO_BUCKET}/${userId}/${path}`;
    if (await idb.get('objects', key)) continue;
    await idb.put('objects', key, await (await fetchFile(pf)).blob());
    photos++;
  }
  await save(userId, { ...((await read(userId)) || { on: true }), remote_at: f.modifiedTime });
  return { ...res, photos, accounts, remote_total: countRecords(data.tables || {}).total, remote_exported: data.exported_at || '', local_total: countRecords(collect(server, userId)).total };
}

/** Write the current state of an account to Drive. Returns true when written. Silent: never opens a window. */
async function write(userId, json, at) {
  const rec = await read(userId);
  if (!rec?.on) return false;
  try {
    const login = (await server.admin.whoami(userId))?.email;
    if (!login) return false;
    const p = enc(login);
    const files = await listAll(false);
    const got = await pullFrom(userId, p, files); // read before write, so another device's changes are not overwritten
    if (got.added || got.updated) json = JSON.stringify(collect(server, userId));
    const text = `{"format":"mengooms-backup","version":1,"account":${JSON.stringify(login)},"exported_at":${JSON.stringify(at)},"tables":${json}}`;
    const remoteAt = await put(files, `${p}~latest.json`, text);
    const record = await server.exportAccount(userId);
    if (record) await put(files, `${p}~account.json`, JSON.stringify(record));
    await put(files, `${p}~hist~${at.slice(0, 19).replace(/[-:T]/g, '')}.json`, text);
    const hist = [...files.keys()].filter((n) => n.startsWith(`${p}~hist~`)).sort();
    for (const n of hist.slice(0, Math.max(0, hist.length - KEEP_HISTORY))) {
      await call(`${API}/${files.get(n).id}`, { method: 'DELETE' });
      files.delete(n);
    }
    await uploadPhotos(userId, p, files);
    await save(userId, { ...((await read(userId)) || {}), on: true, last_at: at, last_error: '', remote_at: remoteAt });
    return true;
  } catch (e) {
    await save(userId, { ...((await read(userId)) || rec), on: true, last_error: e.message || String(e) });
    return false;
  }
}

let warned = false;
let ticking = false;

function applied(r) {
  // Safety stop: never reload more than once every 5 minutes, whatever the cause.
  const last = Number(sessionStorage.getItem('pp_drive_reload') || 0);
  if (Date.now() - last < 300000) return;
  try { sessionStorage.setItem('pp_drive_reload', String(Date.now())); } catch { /* ignore */ }
  toast(`Updated from Google Drive (${r.added + r.updated} records).`, 4000);
  const tag = document.activeElement?.tagName || '';
  if (!/INPUT|TEXTAREA|SELECT/.test(tag)) setTimeout(() => window.location.reload(), 1200);
}

/** Look for changes from other devices. Silent; safe to call often. */
async function tick() {
  if (ticking || document.visibilityState !== 'visible') return;
  const userId = Auth.userId();
  if (!userId) return;
  const rec = await read(userId);
  if (!rec?.on) return;
  ticking = true;
  try {
    const r = await DriveSync.pull(userId);
    if (r.added || r.updated) applied(r);
  } catch {
    if (!warned) { warned = true; toast('Google Drive sync is paused. Open Settings > Backup history and tap Reconnect.', 6000); }
  } finally { ticking = false; }
}

export const DriveSync = {
  clientId,
  setClientId,
  supported: () => !!clientId(),

  /** Load Google's script early, so the pop-up opens right on the click (browsers block pop-ups that come late). */
  preload() { loadGis().catch(() => {}); },

  /** Listen for new snapshots. Called once at start-up. */
  install() {
    if (installed) return;
    installed = true;
    // Emergency switch: open the app with ?nodrive=1 to turn all Google Drive work off on this device (?nodrive=0 turns it back on).
    try {
      const q = new URLSearchParams(window.location.search).get('nodrive');
      if (q === '1') localStorage.setItem('pp_nodrive', '1');
      if (q === '0') localStorage.removeItem('pp_nodrive');
      if (localStorage.getItem('pp_nodrive')) return;
    } catch { /* ignore */ }
    if (clientId()) loadGis().catch(() => {}); // ready before the first tap, or the browser blocks the Google window
    onSnapshot(({ userId, json, meta }) => write(userId, json, meta.at));
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    Auth.onChange((s) => { if (s) setTimeout(tick, 500); });
    setTimeout(tick, 2000);
  },

  /** Fetch changes from Drive and merge them into this account. Throws when Google is not reachable. */
  async pull(userId, force = false) {
    const rec = await read(userId);
    const login = (await server.admin.whoami(userId))?.email;
    if (!rec?.on || !login) return { added: 0, updated: 0, photos: 0 };
    try {
      const r = await pullFrom(userId, enc(login), await listAll(force), force);
      if (rec.last_error) await save(userId, { ...((await read(userId)) || rec), last_error: '' });
      return r;
    } catch (e) {
      await save(userId, { ...((await read(userId)) || rec), last_error: e.message || String(e) });
      throw e;
    }
  },

  /** { configured, on, last_at, last_error, connected } */
  async status(userId) {
    const rec = await read(userId);
    return { configured: !!clientId(), on: !!rec?.on, last_at: rec?.last_at || '', last_error: rec?.last_error || '', connected: !!token && token.exp > Date.now() };
  },

  /** Must run from a click: Google sign-in, then switch live copying on for this account and copy now. */
  async enable(userId) {
    await getToken(true);
    sent.delete(userId);
    await save(userId, { on: true, last_at: '', last_error: '' });
    return this.syncNow(userId);
  },

  /** Must run from a click: sign in to Google again (the one-hour permission ran out). */
  async reconnect(userId) {
    await getToken(true);
    return this.syncNow(userId);
  },

  /** Turn live copying off. Files already in Drive stay. */
  async stop(userId) {
    sent.delete(userId);
    await idb.delete('tables', KEY(userId));
  },

  syncNow(userId) {
    return write(userId, JSON.stringify(collect(server, userId)), new Date().toISOString());
  },

  /** Logins that have an account stored in this Google Drive. Interactive: shows the Google window. */
  async listAccounts() {
    const files = await listAll(true);
    return [...files.keys()].filter((n) => n.endsWith('~account.json')).map((n) => decodeURIComponent(n.slice(0, -'~account.json'.length)));
  },

  /** { data, photos, record } for one login, in the shape the folder restore uses. */
  async loadAccount(login) {
    const p = enc(login);
    const files = await listAll(true);
    const acc = files.get(`${p}~account.json`);
    const latest = files.get(`${p}~latest.json`);
    if (!acc || !latest) throw new Error('That account is not in this Google Drive.');
    const record = JSON.parse(await (await fetchFile(acc)).text());
    const data = JSON.parse(await (await fetchFile(latest)).text());
    const photos = [];
    for (const [name, f] of files) {
      if (!name.startsWith(`${p}~photo~`)) continue;
      photos.push({ path: decodeURIComponent(name.slice(`${p}~photo~`.length)), blob: await (await fetchFile(f)).blob() });
    }
    return { data, photos, record };
  },

  /** After an account was added from Drive: keep copying it (the Google permission is already granted). */
  async adopt(userId) {
    await save(userId, { on: true, last_at: '', last_error: '' });
    return this.syncNow(userId);
  },
};
