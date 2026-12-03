// Session handling against the (mock) auth service. The session survives reloads via localStorage.
// Sign-in is by login id and password only. The role is read from the server again whenever it matters.
import { server } from '../mock/server.js?v=01df74404a';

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
  /** The login id (kept under the old name `email` for the code that already uses it). */
  email: () => session?.user.email ?? '',
  token: () => session?.access_token ?? null,

  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** What the sign-in page may offer: { firstRun, allowed }. */
  async signupState() {
    await server.init();
    return server.signupState();
  },

  async signInWithEmail(login, password, code = '') {
    await server.init();
    setSession(await server.signIn(login, password, code));
  },

  async signUpWithEmail(login, password) {
    await server.init();
    setSession(await server.signUp(login, password));
  },

  /** The current account as the server sees it now ({ id, email, role, disabled }), or null. */
  async me() {
    await server.init();
    const me = session ? await server.admin.whoami(session.user.id) : null;
    return me && !me.disabled ? me : null;
  },

  async isAdmin() {
    return (await this.me())?.role === 'admin';
  },

  signOut() {
    setSession(null);
  },
};
