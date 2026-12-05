// Community and studio identity. The id is the account id, so web and phone are the same person.
import { rest, setAppUserId } from './http.js?v=5f27cea396';
import { Auth } from './auth.js?v=5f27cea396';

const KEY = 'pp_identity';

const fresh = () => ({
  app_user_id: crypto.randomUUID(), joined_studios: [], primary_studio_index: 0,
  community_opted_in: false, community_display_name: '', updated_at: new Date().toISOString(),
});

let state = fresh();

function readLocal() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
function writeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

export const Identity = {
  async init() {
    state = readLocal() || fresh();
    if (Auth.isLoggedIn()) {
      try {
        const rows = await rest('ud_app_identity?select=*');
        if (rows?.[0]) {
          const r = rows[0];
          state = {
            app_user_id: r.app_user_id, joined_studios: r.joined_studios || [], primary_studio_index: r.primary_studio_index || 0,
            community_opted_in: !!r.community_opted_in, community_display_name: r.community_display_name || '', updated_at: r.updated_at,
          };
        } else {
          state.app_user_id = Auth.userId();
          await this.push();
        }
      } catch { /* offline: keep the browser copy */ }
    }
    writeLocal();
    setAppUserId(state.app_user_id);
  },

  async push() {
    writeLocal();
    if (!Auth.isLoggedIn()) return;
    await rest('ud_app_identity?on_conflict=user_id', { method: 'POST', body: state, headers: { Prefer: 'return=minimal,resolution=merge-duplicates' } });
  },

  async update(patch) {
    state = { ...state, ...patch, updated_at: new Date().toISOString() };
    setAppUserId(state.app_user_id);
    await this.push();
  },

  get appUserId() { return state.app_user_id; },
  get optedIn() { return !!state.community_opted_in; },
  get displayName() { return state.community_display_name || ''; },
  get joinedStudios() { return state.joined_studios || []; },
  get isJoined() { return this.joinedStudios.length > 0; },
  get primaryIndex() { return state.primary_studio_index || 0; },
  get primaryStudio() {
    const list = this.joinedStudios;
    return list.length ? list[Math.min(this.primaryIndex, list.length - 1)] : null;
  },
};
