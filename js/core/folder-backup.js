// Live copy of an account's backup into a folder on the computer (for example inside Google Drive).
// Uses the browser's folder access (Chrome and Edge on a computer). Each account picks its own folder.
// Inside the folder: <login>/latest.json, <login>/history/<time>.json and <login>/photos/...
// latest.json and history files are normal backup files: "Restore from a file" reads them.
import { idb } from '../mock/idb.js?v=1a136daaba';
import { server } from '../mock/server.js?v=1a136daaba';
import { collect, onSnapshot } from '../mock/history.js?v=1a136daaba';

const KEY = (userId) => `__folder:${userId}`;
const PHOTO_BUCKET = 'user-photos';
const KEEP_FILES = 150;
const OPTS = { mode: 'readwrite' };
const synced = new Map(); // userId → photo paths already copied in this session
let installed = false;

const safe = (s) => String(s).replace(/[^\w.\-@+ ]+/g, '_').slice(0, 80) || '_';
const read = async (userId) => (await idb.get('tables', KEY(userId))) || null;
const save = (userId, rec) => idb.put('tables', KEY(userId), rec);

async function permission(handle, ask = false) {
  const now = (await handle.queryPermission?.(OPTS)) ?? 'granted';
  if (now === 'granted' || !ask || !handle.requestPermission) return now;
  return handle.requestPermission(OPTS);
}

async function subdir(root, parts) {
  let d = root;
  for (const p of parts) d = await d.getDirectoryHandle(safe(p), { create: true });
  return d;
}

async function writeFile(dir, name, data) {
  const w = await (await dir.getFileHandle(safe(name), { create: true })).createWritable();
  await w.write(data);
  await w.close();
}

async function exists(dir, name) {
  try { await dir.getFileHandle(name); return true; } catch { return false; }
}

async function pruneHistory(dir) {
  const names = [];
  for await (const [name, h] of dir.entries()) if (h.kind === 'file') names.push(name);
  names.sort();
  for (const name of names.slice(0, Math.max(0, names.length - KEEP_FILES))) await dir.removeEntry(name);
}

async function copyPhotos(userId, account) {
  const prefix = `${PHOTO_BUCKET}/${userId}/`;
  const done = synced.get(userId) || new Set();
  synced.set(userId, done);
  const photos = await subdir(account, ['photos']);
  for (const key of await idb.keys('objects')) {
    const k = String(key);
    if (!k.startsWith(prefix) || done.has(k)) continue;
    const parts = k.slice(prefix.length).split('/');
    const name = safe(parts.pop());
    const dir = await subdir(photos, parts);
    if (!(await exists(dir, name))) {
      const blob = await idb.get('objects', key);
      if (blob) await writeFile(dir, name, blob);
    }
    done.add(k);
  }
}

/** Write the current state of an account into its folder. Returns true when written. */
async function write(userId, json, at) {
  const rec = await read(userId);
  if (!rec?.handle) return false;
  try {
    if ((await permission(rec.handle)) !== 'granted') { await save(userId, { ...rec, last_error: 'Needs permission' }); return false; }
    const login = (await server.admin.whoami(userId))?.email || userId;
    const text = `{"format":"mengooms-backup","version":1,"account":${JSON.stringify(login)},"exported_at":${JSON.stringify(at)},"tables":${json}}`;
    const account = await subdir(rec.handle, [login]);
    await writeFile(account, 'latest.json', text);
    const record = await server.exportAccount(userId);
    if (record) await writeFile(account, 'account.json', JSON.stringify(record));
    const hist = await subdir(account, ['history']);
    await writeFile(hist, `${at.slice(0, 19).replace(/[-:T]/g, '')}.json`, text);
    await pruneHistory(hist);
    await copyPhotos(userId, account);
    await save(userId, { ...rec, last_at: at, last_error: '' });
    return true;
  } catch (e) {
    await save(userId, { ...rec, last_error: e.message || String(e) });
    return false;
  }
}

async function hasFile(dir, name) {
  try { await dir.getFileHandle(name); return true; } catch { return false; }
}

async function readPhotos(dir, prefix = '') {
  const out = [];
  for await (const [name, h] of dir.entries()) {
    if (h.kind === 'directory') out.push(...(await readPhotos(h, `${prefix}${name}/`)));
    else out.push({ path: `${prefix}${name}`, blob: await h.getFile() });
  }
  return out;
}

export const FolderBackup = {
  supported: () => typeof window.showDirectoryPicker === 'function',

  /** Listen for new snapshots. Called once at start-up. */
  install() {
    if (installed) return;
    installed = true;
    onSnapshot(({ userId, json, meta }) => write(userId, json, meta.at));
  },

  /** { supported, name, state: 'none' | 'granted' | 'prompt' | 'denied', last_at, last_error } */
  async status(userId) {
    const rec = await read(userId);
    if (!rec?.handle) return { supported: this.supported(), name: '', state: 'none', last_at: '', last_error: '' };
    let state = 'prompt';
    try { state = await permission(rec.handle); } catch { state = 'denied'; }
    return { supported: true, name: rec.handle.name, state, last_at: rec.last_at || '', last_error: rec.last_error || '' };
  },

  /** Must run from a click. Opens the folder picker, then writes the current state. */
  async choose(userId) {
    const handle = await window.showDirectoryPicker({ id: 'mengooms-backup', mode: 'readwrite' });
    synced.delete(userId);
    await save(userId, { handle, last_at: '', last_error: '' });
    return this.syncNow(userId);
  },

  /** Must run from a click when the browser asks for access again. */
  async allow(userId) {
    const rec = await read(userId);
    if (!rec?.handle) return false;
    if ((await permission(rec.handle, true)) !== 'granted') return false;
    return this.syncNow(userId);
  },

  /**
   * Read a backup folder made by this app. Pick either the account folder (it holds latest.json)
   * or the folder above it. Returns { account, data, photos } for history.importFile.
   */
  async readFolder(dir, loginHint = '') {
    let account = dir;
    if (!(await hasFile(dir, 'latest.json'))) {
      const found = [];
      for await (const [name, h] of dir.entries()) if (h.kind === 'directory' && (await hasFile(h, 'latest.json'))) found.push(h);
      const pick = found.length === 1 ? found[0] : found.find((h) => h.name === safe(loginHint));
      if (!pick) throw new Error(found.length ? 'There are several accounts in that folder. Pick the one named after your login id.' : 'That folder has no latest.json. Pick the folder named after your login id.');
      account = pick;
    }
    let data;
    try { data = JSON.parse(await (await (await account.getFileHandle('latest.json')).getFile()).text()); } catch { throw new Error('latest.json is damaged.'); }
    let photos = [];
    try { photos = await readPhotos(await account.getDirectoryHandle('photos')); } catch { /* no photos folder */ }
    let record = null;
    try { record = JSON.parse(await (await (await account.getFileHandle('account.json')).getFile()).text()); } catch { /* older backup: no account file */ }
    return { account: account.name, data, photos, record };
  },

  /** For tests and tools: use a folder handle you already hold. */
  async useHandle(userId, handle) {
    synced.delete(userId);
    await save(userId, { handle, last_at: '', last_error: '' });
    return this.syncNow(userId);
  },

  async stop(userId) {
    synced.delete(userId);
    await idb.delete('tables', KEY(userId));
  },

  async syncNow(userId) {
    return write(userId, JSON.stringify(collect(server, userId)), new Date().toISOString());
  },
};

