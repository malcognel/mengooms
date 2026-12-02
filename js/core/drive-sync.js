// Live copy of an account into the person's own Google Drive, in the hidden "app data" space that only this
// app can open (scope drive.appdata). It is what lets the same account be opened on any browser:
// the account record, the latest backup, a few older backups and the photos are all kept there.
// Sign-in to Google uses Google Identity Services in the browser. No server is involved and no
// client secret exists: the OAuth "client id" is public and is set once in Settings > Backup history.
import { idb } from '../mock/idb.js';
import { server } from '../mock/server.js';
import { collect, onSnapshot } from '../mock/history.js';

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
async function getToken(interactive) {
  if (token && token.exp > Date.now() + 60000) return token.value;
  const id = clientId();
  if (!id) throw new Error('Set the Google client id first.');
  await loadGis();
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Google did not answer. Tap Reconnect.')), interactive ? 120000 : 15000);
    const done = (fn, v) => { clearTimeout(timer); pending = null; fn(v); };
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) return done(reject, new Error(r.error === 'access_denied' ? 'Access to Google Drive was not allowed.' : `Google: ${r.error}`));
        token = { value: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        done(resolve, token.value);
      },
      error_callback: (e) => done(reject, new Error(e.type === 'popup_closed' ? 'The Google window was closed.' : 'Google needs you to tap Reconnect.')),
    });
    tokenClient.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
  return pending;
}

async function call(url, opts = {}, interactive = false) {
  const t = await getToken(interactive);
  const res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${t}` } });
  if (res.status === 401) { token = null; throw new Error('Google sign-in expired. Tap Reconnect.'); }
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
    await call(`${UPLOAD}/${old.id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': type }, body: bytes });
    return;
  }
  const boundary = `mg${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name, parents: ['appDataFolder'] });
  const form = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`, bytes, `\r\n--${boundary}--`]);
  const res = await call(`${UPLOAD}?uploadType=multipart&fields=id,name`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: form });
  const f = await res.json();
  files.set(name, { id: f.id, name });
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

/** Write the current state of an account to Drive. Returns true when written. Silent: never opens a window. */
async function write(userId, json, at) {
  const rec = await read(userId);
  if (!rec?.on) return false;
  try {
    const login = (await server.admin.whoami(userId))?.email;
    if (!login) return false;
    const p = enc(login);
    const files = await listAll(false);
    const text = `{"format":"mengooms-backup","version":1,"account":${JSON.stringify(login)},"exported_at":${JSON.stringify(at)},"tables":${json}}`;
    await put(files, `${p}~latest.json`, text);
    const record = await server.exportAccount(userId);
    if (record) await put(files, `${p}~account.json`, JSON.stringify(record));
    await put(files, `${p}~hist~${at.slice(0, 19).replace(/[-:T]/g, '')}.json`, text);
    const hist = [...files.keys()].filter((n) => n.startsWith(`${p}~hist~`)).sort();
    for (const n of hist.slice(0, Math.max(0, hist.length - KEEP_HISTORY))) {
      await call(`${API}/${files.get(n).id}`, { method: 'DELETE' });
      files.delete(n);
    }
    await uploadPhotos(userId, p, files);
    await save(userId, { on: true, last_at: at, last_error: '' });
    return true;
  } catch (e) {
    await save(userId, { on: true, last_at: rec.last_at || '', last_error: e.message || String(e) });
    return false;
  }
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
    onSnapshot(({ userId, json, meta }) => write(userId, json, meta.at));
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
