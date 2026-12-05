// User preferences: kept in localStorage and mirrored to the account when signed in.
import { rest } from './http.js?v=806766a2bf';
import { Auth } from './auth.js?v=806766a2bf';

const KEY = 'pp_prefs';
const defaults = { onboardingDefaultClay: '', onboardingDefaultFormingMethod: '', appAppearance: 'System', hideHelpIcon: false };

let state = { ...defaults };

function writeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

/** Light / Dark force a theme; System follows the OS and tags the root so the dark tokens apply. */
function applyAppearance() {
  const root = document.documentElement;
  const mode = state.appAppearance;
  if (mode === 'Light') root.dataset.theme = 'light';
  else if (mode === 'Dark') root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  root.classList.toggle('is-system-dark', mode === 'System' && systemDark.matches);
}
systemDark.addEventListener('change', applyAppearance);

export const Prefs = {
  async init() {
    try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* ignore */ }
    if (Auth.isLoggedIn()) {
      try {
        const rows = await rest('ud_preferences?select=prefs');
        if (rows?.[0]?.prefs) { Object.assign(state, rows[0].prefs); writeLocal(); }
      } catch { /* offline: keep local values */ }
    }
    applyAppearance();
  },

  get: (key) => state[key],

  /** Apply a change locally at once, then sync. Returns false when the sync failed. */
  async set(patch) {
    Object.assign(state, patch);
    writeLocal();
    applyAppearance();
    if (!Auth.isLoggedIn()) return true;
    try {
      await rest('ud_preferences?on_conflict=user_id', {
        method: 'POST', body: { prefs: state, updated_at: new Date().toISOString() },
        headers: { Prefer: 'return=minimal,resolution=merge-duplicates' },
      });
      return true;
    } catch { return false; }
  },
};
