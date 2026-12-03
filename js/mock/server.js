// In-browser stand-in for the hosted backend. It speaks the same request/response shapes as a
// PostgREST + RPC + Storage + Auth service, so the client can later be pointed at a real server.
import { idb } from './idb.js?v=e26f55796f';
import { seedTables, SEED_VERSION } from './seed.js?v=e26f55796f';
import { rpcHandlers } from './rpc.js?v=e26f55796f';
import { HttpError } from './errors.js?v=e26f55796f';
import { accounts, sessionFor } from './accounts.js?v=e26f55796f';
import { history, collect, countRecords } from './history.js?v=e26f55796f';

/** Tables whose rows belong to the signed-in account (`user_id` column, soft delete). */
const isUserTable = (t) => t.startsWith('ud_');

export const server = {
  tables: {},
  ready: null,
  latencyMs: 60,
  /** Failure injection for tests: the next request fails with this status. */
  _failNext: null,
  failNext(status) { this._failNext = status; },

  init() {
    this.ready ||= this.load();
    return this.ready;
  },

  async load() {
    const version = await idb.get('tables', '__version');
    if (version !== SEED_VERSION) {
      // New seed data replaces the sample tables only. Accounts, settings and backup history (keys starting "__") stay.
      for (const key of await idb.keys('tables')) if (!String(key).startsWith('__')) await idb.delete('tables', key);
      await idb.put('tables', '__version', SEED_VERSION);
      const seed = seedTables();
      for (const [name, rows] of Object.entries(seed)) await idb.put('tables', name, rows);
    }
    for (const name of await idb.keys('tables')) {
      if (!String(name).startsWith('__')) this.tables[name] = (await idb.get('tables', name)) || [];
    }
  },

  rows(name) {
    if (!this.tables[name]) this.tables[name] = [];
    return this.tables[name];
  },

  persist(name) {
    return idb.put('tables', name, this.tables[name]);
  },

  // ---------- Auth ----------
  signupState: () => accounts.signupState(),

  async signUp(login, password) {
    this.guard();
    return sessionFor(await accounts.signUp(login, password));
  },

  async signIn(login, password, code = '') {
    this.guard();
    return sessionFor(await accounts.signIn(login, password, code));
  },

  /** For the backup folder: the account's own record (see accounts.exportRecord). */
  exportAccount: (userId) => accounts.exportRecord(userId),

  /** Add an account (and optionally its data and photos) read from a backup folder. */
  async importAccount(record, data, photos = []) {
    this.guard();
    const user = await accounts.importRecord(record);
    let done = { total: 0, photos: 0 };
    if (data) done = await history.importFile(this, user.id, data, photos);
    return { id: user.id, login: user.email, role: user.role, records: done.total, photos: done.photos };
  },

  userFromToken(token) {
    return token && token.startsWith('mock.') ? token.slice(5) : null;
  },

  // ---------- Administration (every call re-checks the caller's role) ----------
  admin: {
    async whoami(actorId) { return accounts.get(actorId); },

    async users(actorId) {
      await accounts.requireAdmin(actorId);
      const out = [];
      for (const u of await accounts.list()) {
        const { total } = countRecords(collect(server, u.id));
        out.push({ ...u, records: total, backups: (await history.list(u.id)).length });
      }
      const allowSignup = await accounts.signupAllowed();
      return { users: out, allowSignup };
    },

    async createUser(actorId, login, password, role) {
      await accounts.requireAdmin(actorId);
      return accounts.create(login, password, role);
    },

    async setPassword(actorId, userId, password) {
      await accounts.requireAdmin(actorId);
      await accounts.setPassword(userId, password);
    },

    async setRole(actorId, userId, role) {
      await accounts.requireAdmin(actorId);
      return accounts.update(userId, { role: role === 'admin' ? 'admin' : 'user' });
    },

    async setDisabled(actorId, userId, disabled) {
      await accounts.requireAdmin(actorId);
      return accounts.update(userId, { disabled: !!disabled });
    },

    async resetTwoFactor(actorId, userId) {
      await accounts.requireAdmin(actorId);
      await accounts.twoFactorReset(userId);
    },

    async setSignupAllowed(actorId, on) {
      await accounts.requireAdmin(actorId);
      await accounts.setSignupAllowed(on);
    },

    /** Remove the account, its rows, its backup history and its photos. */
    async deleteUser(actorId, userId) {
      await accounts.requireAdmin(actorId);
      await accounts.remove(userId);
      for (const name of Object.keys(server.tables)) {
        if (!isUserTable(name)) continue;
        server.tables[name] = server.rows(name).filter((r) => r.user_id !== userId);
        await server.persist(name);
      }
      await history.purge(userId);
      for (const key of await idb.keys('objects')) if (String(key).startsWith(`user-photos/${userId}/`)) await idb.delete('objects', key);
    },
  },

  // ---------- Two-step verification (an account manages only its own) ----------
  security: {
    async status(actorId) { await accounts.requireUser(actorId); return accounts.twoFactorStatus(actorId); },
    async begin(actorId) { await accounts.requireUser(actorId); return accounts.twoFactorBegin(actorId); },
    async confirm(actorId, code) { await accounts.requireUser(actorId); return accounts.twoFactorConfirm(actorId, code); },
    async disable(actorId, password, code) { await accounts.requireUser(actorId); return accounts.twoFactorDisable(actorId, password, code); },
    async newRecovery(actorId, password, code) { await accounts.requireUser(actorId); return accounts.twoFactorNewRecovery(actorId, password, code); },
  },

  // ---------- Backup history (an account reads its own; an administrator reads anyone's) ----------
  backups: {
    async allow(actorId, userId) {
      if (!userId || userId === actorId) { await accounts.requireUser(actorId); return actorId; }
      await accounts.requireAdmin(actorId);
      return userId;
    },
    async list(actorId, userId) { return history.list(await this.allow(actorId, userId)); },
    async snapshot(actorId, userId) { return history.snapshot(server, await this.allow(actorId, userId), 'manual'); },
    async restore(actorId, userId, id) { return history.restore(server, await this.allow(actorId, userId), id); },
    async remove(actorId, userId, id) { return history.remove(await this.allow(actorId, userId), id); },
    async exportFile(actorId, userId, id) {
      const target = await this.allow(actorId, userId);
      return history.exportFile(server, target, (await accounts.get(target))?.email || '', id);
    },
    async importFile(actorId, userId, data, photos) { return history.importFile(server, await this.allow(actorId, userId), data, photos); },
  },

  // ---------- Request pipeline ----------
  guard() {
    if (this._failNext) {
      const status = this._failNext;
      this._failNext = null;
      throw new HttpError(status, `simulated ${status}`);
    }
  },

  /**
   * Handle one REST request. `ctx` carries the caller identity:
   * { userId } from the session and { appUserId } from the x-app-user-id header.
   */
  async handle(path, { method = 'GET', body, headers = {}, ctx = {} } = {}) {
    await this.init();
    await new Promise((r) => setTimeout(r, this.latencyMs));
    this.guard();
    const [resource, query = ''] = path.split('?');
    const params = parseQuery(query);
    const prefer = headers.Prefer || '';

    if (resource.startsWith('rpc/')) {
      const fn = rpcHandlers[resource.slice(4)];
      if (!fn) throw new HttpError(404, `Could not find the function public.${resource.slice(4)}`, 'PGRST202');
      return fn(this, body || {}, ctx);
    }

    const user = isUserTable(resource);
    if (user) await accounts.requireUser(ctx.userId);
    const table = this.rows(resource);

    const visible = (row) => (!user || row.user_id === ctx.userId) && matches(row, params);

    if (method === 'GET') {
      let out = table.filter(visible);
      out = applyOrder(out, params.order);
      if (params.offset) out = out.slice(Number(params.offset));
      if (params.limit) out = out.slice(0, Number(params.limit));
      return project(out, params.select);
    }

    if (method === 'POST') {
      const list = Array.isArray(body) ? body : [body];
      const conflictKey = params.on_conflict || 'id';
      const saved = [];
      for (const raw of list) {
        const row = user ? { ...raw, user_id: ctx.userId } : { ...raw };
        const existing = table.find((r) => r[conflictKey] === row[conflictKey] && (!user || r.user_id === ctx.userId));
        if (existing) {
          if (!prefer.includes('merge-duplicates')) throw new HttpError(409, `duplicate key value violates unique constraint on ${resource}`, '23505');
          Object.assign(existing, row);
          saved.push(existing);
        } else {
          if (!row.id && !user) row.id = crypto.randomUUID();
          if (!row.created_at) row.created_at = new Date().toISOString();
          table.push(row);
          saved.push(row);
        }
      }
      await this.persist(resource);
      if (user) history.touch(this, ctx.userId);
      return prefer.includes('return=minimal') ? null : saved;
    }

    if (method === 'PATCH') {
      const hit = table.filter(visible);
      hit.forEach((r) => Object.assign(r, body));
      await this.persist(resource);
      if (user) history.touch(this, ctx.userId);
      return prefer.includes('return=minimal') ? null : hit;
    }

    if (method === 'DELETE') {
      const hit = new Set(table.filter(visible));
      this.tables[resource] = table.filter((r) => !hit.has(r));
      await this.persist(resource);
      if (user) history.touch(this, ctx.userId);
      return null;
    }
    throw new HttpError(405, 'Method not allowed');
  },

  // ---------- Storage ----------
  async putObject(bucket, path, blob) {
    this.guard();
    await idb.put('objects', `${bucket}/${path}`, blob);
  },
  async getObject(bucket, path) {
    return idb.get('objects', `${bucket}/${path}`);
  },
  async deleteObject(bucket, path) {
    await idb.delete('objects', `${bucket}/${path}`);
  },

  /** Wipe all mock data (used by "reset demo data"). */
  async reset() {
    await idb.clear('tables');
    await idb.clear('objects');
    this.tables = {};
    this.ready = null;
    await this.init();
  },
};

export { HttpError };

// ---------- PostgREST-style query helpers ----------
function parseQuery(query) {
  const out = {};
  for (const part of query.split('&').filter(Boolean)) {
    const i = part.indexOf('=');
    out[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1));
  }
  return out;
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict']);

function matches(row, params) {
  for (const [col, expr] of Object.entries(params)) {
    if (RESERVED.has(col)) continue;
    const dot = expr.indexOf('.');
    const op = expr.slice(0, dot);
    const arg = expr.slice(dot + 1);
    const value = row[col];
    if (op === 'eq' && String(value) !== arg) return false;
    if (op === 'neq' && String(value) === arg) return false;
    if (op === 'is' && !(arg === 'null' ? value == null : String(value) === arg)) return false;
    if (op === 'in') {
      const list = arg.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, ''));
      if (!list.includes(String(value))) return false;
    }
    if (op === 'gt' && !(value > arg)) return false;
    if (op === 'gte' && !(value >= arg)) return false;
  }
  return true;
}

function applyOrder(rows, order) {
  if (!order) return rows;
  const [col, dir = 'asc'] = order.split('.');
  const sign = dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => (a[col] > b[col] ? sign : a[col] < b[col] ? -sign : 0));
}

function project(rows, select) {
  if (!select || select === '*') return rows;
  const cols = select.split(',');
  return rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]])));
}
