// Live backup history, one per account. A few seconds after any change to an account's data, a
// snapshot of that account's rows is saved (only when something really changed). Photos are not copied:
// the rows keep pointing at them. Snapshots stay in this browser's IndexedDB, next to the data they protect,
// so also download a file now and then.
import { idb } from './idb.js?v=38bbf56921';
import { HttpError } from './errors.js?v=38bbf56921';

const INDEX_KEY = (userId) => `__hist-index:${userId}`;
const SNAP_KEY = (userId, id) => `__hist:${userId}:${id}`;
const DEBOUNCE_MS = 4000;
const RECENT_MS = 48 * 3600 * 1000; // keep every snapshot of the last 2 days (up to MAX_RECENT)
const MAX_RECENT = 200;
const KEEP_DAYS = 60;                // older: one per day; manual ones too
const DAY_MS = 24 * 3600 * 1000;
const PHOTO_BUCKET = 'user-photos';
const MAX_PHOTOS = 5000;
const NOISE = new Set(['preferences', 'app_identity']); // not counted as "records"
const DEVICE_ONLY = new Set(['ud_preferences', 'ud_app_identity']); // not merged between devices

const timers = new Map();
const listeners = new Set();

/** fn({ userId, meta, json }) runs after each saved snapshot (used to copy it to a folder). */
export const onSnapshot = (fn) => { listeners.add(fn); };
let flushInstalled = false;

const isUserTable = (name) => name.startsWith('ud_');
const alive = (rows) => rows.filter((r) => !r.deleted_at);

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The account's rows, by table name. */
export function collect(server, userId) {
  const out = {};
  for (const [name, rows] of Object.entries(server.tables)) {
    if (!isUserTable(name)) continue;
    const mine = rows.filter((r) => r.user_id === userId);
    if (mine.length) out[name] = mine;
  }
  return out;
}

export function countRecords(tables) {
  const counts = {};
  let total = 0;
  for (const [name, rows] of Object.entries(tables)) {
    const key = name.slice(3);
    const n = alive(rows).length;
    counts[key] = n;
    if (!NOISE.has(key)) total += n;
  }
  return { counts, total };
}

const getIndex = async (userId) => (await idb.get('tables', INDEX_KEY(userId))) || [];

function prune(index) {
  const now = Date.now();
  const days = new Set();
  const keep = [];
  const drop = [];
  for (const m of index) { // newest first
    const age = now - new Date(m.at).getTime();
    const day = m.at.slice(0, 10);
    if (age <= RECENT_MS && keep.length < MAX_RECENT) keep.push(m);
    else if (age <= KEEP_DAYS * DAY_MS && (m.reason !== 'auto' || !days.has(day))) { days.add(day); keep.push(m); }
    else drop.push(m);
  }
  return { keep, drop };
}

async function writeSnapshot(server, userId, reason, force = false) {
  const tables = collect(server, userId);
  const json = JSON.stringify(tables);
  const hash = await sha256(json);
  const index = await getIndex(userId);
  if (!force && index[0]?.hash === hash) return null;
  const { counts, total } = countRecords(tables);
  const id = `${Date.now().toString(36)}${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
  const meta = { id, at: new Date().toISOString(), reason, hash, counts, total, bytes: json.length };
  await idb.put('tables', SNAP_KEY(userId, id), { meta, tables });
  const { keep, drop } = prune([meta, ...index]);
  await idb.put('tables', INDEX_KEY(userId), keep);
  for (const m of drop) await idb.delete('tables', SNAP_KEY(userId, m.id));
  for (const fn of listeners) Promise.resolve(fn({ userId, meta, json })).catch(() => {});
  return meta;
}

/**
 * Photo paths on a row start with the id of the account that took the photo ("<id>/clay/<name>.jpg").
 * A backup made on another device carries the old id, so point those paths at this account.
 */
function repointPaths(tables, userId) {
  const old = new Set();
  for (const rows of Object.values(tables)) for (const r of rows) if (r.user_id && r.user_id !== userId) old.add(r.user_id);
  if (!old.size) return tables;
  const fix = (v) => {
    if (typeof v === 'string') {
      for (const id of old) if (v.startsWith(`${id}/`)) return `${userId}/${v.slice(id.length + 1)}`;
      return v;
    }
    if (Array.isArray(v)) return v.map(fix);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
    return v;
  };
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.map(fix)]));
}

/** Put an account's rows back to `tables`, leaving other accounts untouched. */
async function apply(server, userId, tables) {
  const names = new Set([...Object.keys(tables), ...Object.keys(server.tables).filter(isUserTable)]);
  for (const name of names) {
    if (!isUserTable(name)) continue;
    const others = server.rows(name).filter((r) => r.user_id !== userId);
    const mine = (tables[name] || []).map((r) => ({ ...r, user_id: userId }));
    server.tables[name] = [...others, ...mine];
    await server.persist(name);
  }
}

export const history = {
  /** Call after any write to an account's data. */
  touch(server, userId) {
    if (!userId) return;
    clearTimeout(timers.get(userId));
    timers.set(userId, setTimeout(() => {
      timers.delete(userId);
      writeSnapshot(server, userId, 'auto').catch((e) => console.warn('Backup snapshot failed', e));
    }, DEBOUNCE_MS));
    this.installFlush(server);
  },

  /** Save pending snapshots right away when the tab is hidden or closed. */
  installFlush(server) {
    if (flushInstalled) return;
    flushInstalled = true;
    const flush = () => {
      for (const [userId, timer] of [...timers]) {
        clearTimeout(timer);
        timers.delete(userId);
        writeSnapshot(server, userId, 'auto').catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);
  },

  /** Manual snapshot (always saved, even if nothing changed). */
  snapshot(server, userId, reason = 'manual') { return writeSnapshot(server, userId, reason, true); },

  list: (userId) => getIndex(userId),

  async get(userId, id) {
    const snap = await idb.get('tables', SNAP_KEY(userId, id));
    if (!snap) throw new HttpError(404, 'That backup no longer exists.');
    return snap;
  },

  async remove(userId, id) {
    await idb.delete('tables', SNAP_KEY(userId, id));
    await idb.put('tables', INDEX_KEY(userId), (await getIndex(userId)).filter((m) => m.id !== id));
  },

  async restore(server, userId, id) {
    const snap = await this.get(userId, id);
    await writeSnapshot(server, userId, 'before restore', true);
    await apply(server, userId, snap.tables);
    return snap.meta;
  },

  /** A file the person can keep: format marker, who, when, and the rows. */
  async exportFile(server, userId, accountName, snapId = '') {
    const tables = snapId ? (await this.get(userId, snapId)).tables : collect(server, userId);
    return { format: 'mengooms-backup', version: 1, account: accountName, exported_at: new Date().toISOString(), tables };
  },

  /** `photos` (optional): [{ path: 'clay/<name>.jpg', blob }] read from a backup folder. */
  async importFile(server, userId, data, photos = []) {
    if (!data || data.format !== 'mengooms-backup' || typeof data.tables !== 'object' || Array.isArray(data.tables)) {
      throw new HttpError(422, 'That file is not a MENGOOMS backup.');
    }
    const tables = {};
    for (const [name, rows] of Object.entries(data.tables)) {
      if (!isUserTable(name) || !Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object')) throw new HttpError(422, 'The backup file is damaged.');
      tables[name] = rows;
    }
    if (photos.length > MAX_PHOTOS) throw new HttpError(422, 'The folder has too many photos.');
    await writeSnapshot(server, userId, 'before import', true);
    const mine = repointPaths(tables, userId);
    await apply(server, userId, mine);
    let copied = 0;
    for (const { path, blob } of photos) {
      if (!/^[\w.\-@+ ]+(\/[\w.\-@+ ]+)*$/.test(path) || path.includes('..')) continue;
      await idb.put('objects', `${PHOTO_BUCKET}/${userId}/${path}`, blob);
      copied++;
    }
    return { ...countRecords(mine), photos: copied };
  },

  /**
   * Two-way sync: fold the rows of a backup into this account, row by row. A row that is missing here is added;
   * a row that exists on both sides keeps the one with the newer updated_at (this device wins a tie).
   * Deleted rows carry deleted_at, so deletions travel too. Nothing is removed. Returns { added, updated }.
   */
  async merge(server, userId, data) {
    if (!data || data.format !== 'mengooms-backup' || typeof data.tables !== 'object' || Array.isArray(data.tables)) throw new HttpError(422, 'That file is not a MENGOOMS backup.');
    const tables = {};
    for (const [name, rows] of Object.entries(data.tables)) {
      if (!isUserTable(name) || !Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object')) throw new HttpError(422, 'The backup file is damaged.');
      tables[name] = rows;
    }
    const remote = repointPaths(tables, userId);
    const time = (r) => Date.parse(r.updated_at || 0) || 0;
    let added = 0;
    let updated = 0;
    for (const [name, rows] of Object.entries(remote)) {
      if (DEVICE_ONLY.has(name)) continue; // settings that each device rewrites with a fresh time on start: merging them would never settle
      const all = server.rows(name);
      const mine = all.filter((r) => r.user_id === userId);
      const key = (r) => r.id ?? r.user_id;
      const have = new Map(mine.map((r) => [key(r), r]));
      const out = [...mine];
      let touched = false;
      for (const r of rows) {
        const row = { ...r, user_id: userId };
        const cur = have.get(key(row));
        if (!cur) { out.push(row); added++; touched = true; } else if (time(row) > time(cur)) { out[out.indexOf(cur)] = row; updated++; touched = true; }
      }
      if (touched) {
        server.tables[name] = [...all.filter((r) => r.user_id !== userId), ...out];
        await server.persist(name);
      }
    }
    if (added || updated) this.touch(server, userId);
    return { added, updated };
  },

  /** Delete everything kept for an account (used when the account is deleted). */
  async purge(userId) {
    clearTimeout(timers.get(userId));
    timers.delete(userId);
    for (const m of await getIndex(userId)) await idb.delete('tables', SNAP_KEY(userId, m.id));
    await idb.delete('tables', INDEX_KEY(userId));
    await idb.delete('tables', `__folder:${userId}`);
    await idb.delete('tables', `__drive:${userId}`);
  },
};
