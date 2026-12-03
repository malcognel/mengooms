// Live copy of an account into the person's own Google Drive, in the hidden "app data" space that only this
// app can open (scope drive.appdata). It is what lets the same account be opened on any browser:
// the account record, the latest backup, a few older backups and the photos are all kept there.
// Sign-in to Google happens once per device through a small helper service (server/drive-token-worker.js) that
// keeps the long-lived Google permission. After that the app asks the helper for a fresh one-hour token whenever
// it needs one, so nothing ever asks to reconnect and no Google window appears. The helper never sees the data:
// the app talks to Google Drive directly.
import { idb } from '../mock/idb.js?v=4f21007003';
import { server } from '../mock/server.js?v=4f21007003';
import { collect, onSnapshot, history, countRecords } from '../mock/history.js?v=4f21007003';
import { Auth } from './auth.js?v=4f21007003';
import { toast } from '../ui/overlay.js?v=4f21007003';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const WORKER = 'https://mengooms-token.lmlengvn.workers.dev'; // the helper service (public address)
const SYNC_KEY = 'pp_gsync';   // random key of this device; only its SHA-256 is known to the helper
const AFTER_KEY = 'pp_gafter'; // what to do when Google sends the person back
const KEY = (userId) => `__drive:${userId}`;
const PHOTO_BUCKET = 'user-photos';
const KEEP_HISTORY = 30;

let installed = false;
let token = null; // { value, exp }
let tokenPending = null;
const sent = new Map(); // userId → photo keys already uploaded this session

const enc = (s) => encodeURIComponent(String(s)).replace(/'/g, '%27');
const read = async (userId) => (await idb.get('tables', KEY(userId))) || null;
const save = (userId, rec) => idb.put('tables', KEY(userId), rec);
let lastList = null; // { files, at } của lần liệt kê Drive gần nhất ở màn đăng nhập
const syncKey = () => { try { return localStorage.getItem(SYNC_KEY) || ''; } catch { return ''; } };
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256Hex = async (t) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));

/** Send the person to Google once (through the helper) and back. The page leaves, so this never resolves. */
async function startConnect(after) {
  let key = syncKey();
  if (!key) {
    key = hex(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(SYNC_KEY, key);
  }
  localStorage.setItem(AFTER_KEY, after || '');
  const back = `${window.location.origin}${window.location.pathname}`;
  window.location.assign(`${WORKER}/start?h=${await sha256Hex(key)}&back=${encodeURIComponent(back)}`);
  return new Promise(() => {});
}

/** A fresh access token from the helper. Needs no window. Throws NOT_CONNECTED when this device was never connected. */
function getToken(interactive, after = '') {
  if (token && token.exp > Date.now() + 60000) return Promise.resolve(token.value);
  if (tokenPending) return tokenPending;
  tokenPending = (async () => {
    const key = syncKey();
    const fail = (msg) => Object.assign(new Error(msg), { code: 'NOT_CONNECTED' });
    if (!key) {
      if (interactive) return startConnect(after);
      throw fail('Connect Google Drive first.');
    }
    let res;
    try {
      res = await fetch(`${WORKER}/token`, { method: 'POST', headers: { Authorization: `Bearer ${key}` } });
    } catch (e) {
      throw new Error(`Could not reach the sign-in helper (${e.message}). Check the connection.`);
    }
    if (res.status === 401) {
      if (interactive) return startConnect(after);
      throw fail('Google Drive needs to be connected again. Open Settings > Backup history.');
    }
    if (!res.ok) throw new Error(`The sign-in helper said ${res.status}.`);
    const j = await res.json();
    token = { value: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
    return token.value;
  })().finally(() => { tokenPending = null; });
  return tokenPending;
}

async function call(url, opts = {}, interactive = false, after = '') {
  const t = await getToken(interactive, after);
  let res;
  try {
    res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${t}` } });
  } catch (e) {
    const what = `${opts.method || 'GET'} ${new URL(url).pathname.split('/').slice(-2).join('/')}`;
    throw new Error(`Could not reach Google Drive (${what}: ${e.message}). Check the connection, then tap Reconnect.`);
  }
  if (res.status === 401) { token = null; throw new Error('Google sign-in expired. It will renew by itself; try again in a moment.'); }
  if (!res.ok) throw new Error(`Google Drive said ${res.status}${res.status === 403 ? ' (is the Google Drive API turned on in your Google Cloud project?)' : ''}.`);
  return res;
}

/** name → { id, modifiedTime } for everything this app keeps in the account's hidden folder. */
async function listAll(interactive = false, after = '') {
  const out = new Map();
  let page = '';
  do {
    const url = `${API}?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime)${page ? `&pageToken=${page}` : ''}`;
    const j = await (await call(url, {}, interactive, after)).json();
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
function write(userId, json, at) {
  // Mỗi tài khoản một hàng đợi: hai lần ghi không chạy chồng nhau (tránh tạo trùng file trên Drive).
  const next = (writeChain.get(userId) || Promise.resolve()).then(() => writeNow(userId, json, at));
  writeChain.set(userId, next.catch(() => {}));
  return next;
}
const writeChain = new Map();

async function writeNow(userId, json, at) {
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
    if (!warned) { warned = true; toast('Google Drive sync is paused. Open Settings > Backup history to see why.', 6000); }
  } finally { ticking = false; }
}

/** Google sent the person back to the app: read ?gdrive=ok|denied|failed and remove it from the address. */
function consumeReturn() {
  try {
    const url = new URL(window.location.href);
    const status = url.searchParams.get('gdrive');
    if (!status) return null;
    url.searchParams.delete('gdrive');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    const after = localStorage.getItem(AFTER_KEY) || '';
    localStorage.removeItem(AFTER_KEY);
    return { status, after };
  } catch { return null; }
}

async function handleReturn({ status, after }) {
  if (status !== 'ok') {
    toast(status === 'denied' ? 'Google Drive was not allowed.' : 'Could not connect Google Drive. Try again.', 6000);
    return;
  }
  if (after === 'login') {
    try { sessionStorage.setItem('pp_gresume', 'login'); } catch { /* ignore */ }
    // Nếu màn đăng nhập đã hiện sẵn (thường gặp, nhất là trên iPhone) thì nó đã kiểm cờ trước khi cờ được đặt:
    // báo cho nó biết để chạy tiếp. Nếu chưa ở màn đăng nhập thì đổi hash, màn đó sẽ tự kiểm cờ khi mở.
    if (window.location.hash !== '#login') window.location.hash = '#login';
    else window.dispatchEvent(new Event('mengooms-drive-resume'));
    return;
  }
  const userId = Auth.userId();
  if (!userId) return;
  await DriveSync.adopt(userId);
  toast('Google Drive connected. Live sync is on.', 5000);
  window.location.hash = '#backups';
}

export const DriveSync = {
  supported: () => true,

  preload() {},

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
    onSnapshot(({ userId, json, meta }) => write(userId, json, meta.at));
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    Auth.onChange((s) => { if (s) setTimeout(tick, 500); });
    setTimeout(tick, 2000);
    const back = consumeReturn();
    if (back) setTimeout(() => handleReturn(back), 600);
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
    return { configured: true, on: !!rec?.on, last_at: rec?.last_at || '', last_error: rec?.last_error || '', connected: !!syncKey() };
  },

  /** From a click: connect this device to Google (once), then switch live copying on and copy now. */
  async enable(userId) {
    await getToken(true, 'enable'); // sends the person to Google the first time; the page comes back with ?gdrive=ok
    sent.delete(userId);
    await save(userId, { on: true, last_at: '', last_error: '' });
    return this.syncNow(userId);
  },

  /** From a click: connect this device to Google again (the permission was removed in the Google account). */
  async reconnect() {
    return startConnect('enable'); // the page leaves for Google and comes back with ?gdrive=ok
  },

  /** Turn live copying off. Files already in Drive stay. */
  async stop(userId) {
    sent.delete(userId);
    await idb.delete('tables', KEY(userId));
  },

  syncNow(userId) {
    return write(userId, JSON.stringify(collect(server, userId)), new Date().toISOString());
  },

  /** Logins that have an account stored in this Google Drive. The first time, the page goes to Google and comes back. */
  async listAccounts() {
    const files = await listAll(true, 'login');
    lastList = { files, at: Date.now() }; // loadAccount dùng lại, khỏi liệt kê Drive lần nữa
    return [...files.keys()].filter((n) => n.endsWith('~account.json')).map((n) => decodeURIComponent(n.slice(0, -'~account.json'.length)));
  },

  /**
   * Đọc tài khoản và dữ liệu (nhỏ), chưa tải ảnh. Trả { data, record, photoFiles } để hỏi xác nhận trước khi tải ảnh.
   * (2026-12-03: trước đây tải hết ảnh rồi mới hỏi, nên hộp xác nhận hiện rất chậm.)
   */
  async inspectAccount(login) {
    const p = enc(login);
    const files = lastList && Date.now() - lastList.at < 120000 ? lastList.files : await listAll(true);
    const acc = files.get(`${p}~account.json`);
    const latest = files.get(`${p}~latest.json`);
    if (!acc || !latest) throw new Error('That account is not in this Google Drive.');
    const [record, data] = await Promise.all([fetchFile(acc).then((r) => r.json()), fetchFile(latest).then((r) => r.json())]);
    const photoFiles = [...files].filter(([name]) => name.startsWith(`${p}~photo~`))
      .map(([name, f]) => ({ path: decodeURIComponent(name.slice(`${p}~photo~`.length)), file: f }));
    return { data, record, photoFiles };
  },

  /** Tải ảnh song song (6 cùng lúc). onProgress(đã xong, tổng). Trả [{ path, blob }]. */
  async downloadPhotos(photoFiles, onProgress) {
    const out = new Array(photoFiles.length);
    let next = 0, done = 0, failed = null;
    const worker = async () => {
      while (next < photoFiles.length && !failed) {
        const i = next; next += 1;
        try {
          out[i] = { path: photoFiles[i].path, blob: await (await fetchFile(photoFiles[i].file)).blob() };
        } catch (e) { failed = failed || e; return; }
        done += 1;
        if (!failed) onProgress?.(done, photoFiles.length);
      }
    };
    // Chờ cả 6 luồng dừng hẳn rồi mới báo lỗi, để không còn luồng nào chạy ngầm sau khi lỗi.
    await Promise.allSettled(Array.from({ length: Math.min(6, photoFiles.length) }, worker));
    if (failed) throw failed;
    return out;
  },

  /** { data, photos, record } for one login, in the shape the folder restore uses. */
  async loadAccount(login) {
    const { data, record, photoFiles } = await this.inspectAccount(login);
    return { data, record, photos: await this.downloadPhotos(photoFiles) };
  },

  /** True once, right after Google sent the person back from the login page: the login page then goes on by itself. */
  takeLoginResume() {
    try {
      const yes = sessionStorage.getItem('pp_gresume') === 'login';
      sessionStorage.removeItem('pp_gresume');
      return yes;
    } catch { return false; }
  },

  /** After an account was added from Drive: keep copying it (the Google permission is already granted). */
  async adopt(userId) {
    await save(userId, { on: true, last_at: '', last_error: '' });
    // Không chờ: dữ liệu vừa lấy từ Drive xuống, bản sao đầu tiên chạy nền (lỗi sẽ hiện ở Backup history).
    this.syncNow(userId).catch(() => {});
  },
};
