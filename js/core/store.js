// Client data layer for the signed-in user's tables (`ud_*`). Writes are upserts; deletes are soft.
import { rest } from './http.js?v=03df5b6e7d';
import { Auth } from './auth.js?v=03df5b6e7d';

const table = (name) => `ud_${name}`;

const alive = (rows) => (rows || []).filter((r) => !r.deleted_at);

export const Store = {
  /** Live (not deleted) rows of one store. Throws when the request fails so the caller can show an error. */
  async list(name) {
    if (!Auth.isLoggedIn()) return [];
    return alive(await rest(`${table(name)}?select=*`));
  },

  /** Several stores at once: Store.load('projects', 'photos') → { projects, photos }. */
  async load(...names) {
    const lists = await Promise.all(names.map((n) => this.list(n)));
    return Object.fromEntries(names.map((n, i) => [n, lists[i]]));
  },

  async get(name, id) {
    return (await this.list(name)).find((r) => r.id === id) || null;
  },

  /** Insert or update. Returns the saved row; the server owns `user_id`. */
  async save(name, row) {
    const body = { ...row, updated_at: new Date().toISOString() };
    delete body.user_id;
    const saved = await rest(`${table(name)}?on_conflict=id`, {
      method: 'POST', body, headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    });
    return saved?.[0] ?? body;
  },

  /** Soft delete: the row stays, marked deleted. */
  async remove(name, id) {
    const now = new Date().toISOString();
    await rest(`${table(name)}?id=eq.${id}`, { method: 'PATCH', body: { deleted_at: now, updated_at: now }, headers: { Prefer: 'return=minimal' } });
  },

  /** Undo of remove(): clears deleted_at on the row, without rewriting its other columns. */
  async restore(name, id) {
    const now = new Date().toISOString();
    await rest(`${table(name)}?id=eq.${id}`, { method: 'PATCH', body: { deleted_at: null, updated_at: now }, headers: { Prefer: 'return=minimal' } });
  },

  /** A row ready to re-save: without the server-owned columns. */
  editable(row) {
    const { user_id, ...rest } = row;
    return rest;
  },
};
