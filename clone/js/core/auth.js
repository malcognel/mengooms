// Session handling against the (mock) auth service. The session survives reloads via localStorage.
import { server } from '../mock/server.js';

const KEY = 'pp_session';
const listeners = new Set();

function readSession() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

let session = readSession();

function setSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch { /* private mode: session lasts for this tab only */ }
  listeners.forEach((fn) => fn(session));
}

export const Auth = {
  isLoggedIn: () => !!session,
  userId: () => session?.user.id ?? null,
  email: () => session?.user.email ?? '',
  provider: () => session?.user.app_metadata?.provider ?? '',
  token: () => session?.access_token ?? null,

  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async signInWithEmail(email, password) {
    await server.init();
    setSession(await server.signIn(email.trim(), password));
  },

  async signUpWithEmail(email, password) {
    await server.init();
    setSession(await server.signUp(email.trim(), password));
  },

  /** Apple and Google use a demo account per provider while the real OAuth endpoints are not wired. */
  async signInWithProvider(provider) {
    await server.init();
    setSession(await server.signInProvider(provider));
  },

  signOut() {
    setSession(null);
  },
};
