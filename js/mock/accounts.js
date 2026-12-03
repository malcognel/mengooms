// Accounts for the in-browser backend: login id + password, roles, disabling, admin rules.
// Everything lives in this browser's IndexedDB, so it separates people who share one browser but is not
// a security boundary against someone who opens the developer tools.
import { idb } from './idb.js?v=84a08663b5';
import { HttpError } from './errors.js?v=84a08663b5';
import { newSecret, verifyCode, otpauthUri, newRecoveryCodes, normalizeRecovery } from './totp.js?v=84a08663b5';

const USERS = '__users';
const SETTINGS = '__settings';
const ID_RE = /^[a-z0-9][a-z0-9._@+-]{2,63}$/;
const ITERATIONS = 120000;
const MIN_PASSWORD = 6;

const enc = (t) => new TextEncoder().encode(t);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array((s.match(/../g) || []).map((h) => parseInt(h, 16)));

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

async function sha256(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc(text)));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${hex(salt)}$${await pbkdf2(password, salt, ITERATIONS)}`;
}

async function passwordMatches(password, stored) {
  if (!stored) return false;
  if (stored.startsWith('pbkdf2$')) {
    const [, iterations, salt, expected] = stored.split('$');
    return (await pbkdf2(password, unhex(salt), Number(iterations))) === expected;
  }
  return (await sha256(password)) === stored; // older unsalted accounts, upgraded on next sign-in
}

const normalizeLogin = (raw) => String(raw || '').trim().toLowerCase();

function checkLogin(login) {
  if (!ID_RE.test(login)) throw new HttpError(422, 'Use 3 to 64 letters, numbers or . _ @ + - for the login id.');
}
function checkPassword(password) {
  if ((password || '').length < MIN_PASSWORD) throw new HttpError(422, `Password should be at least ${MIN_PASSWORD} characters.`);
}

// ---------- storage ----------
const isPasswordAccount = (u) => !!u.password_hash;

/** Read the user list and apply one-time fixes: roles on old accounts, demo provider accounts off, an admin exists. */
async function readUsers() {
  const list = (await idb.get('tables', USERS)) || [];
  let changed = false;
  for (const u of list) {
    if (!u.role) { u.role = 'user'; changed = true; }
    if (!isPasswordAccount(u) && !u.disabled) { u.disabled = true; u.disabled_reason = 'Demo sign-in account (removed)'; changed = true; }
  }
  const real = list.filter((u) => isPasswordAccount(u) && !u.disabled);
  if (real.length && !real.some((u) => u.role === 'admin')) {
    real.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0].role = 'admin';
    changed = true;
  }
  if (changed) await idb.put('tables', USERS, list);
  return list;
}
const writeUsers = (list) => idb.put('tables', USERS, list);

const publicUser = (u) => ({
  id: u.id, email: u.email, role: u.role, disabled: !!u.disabled, disabled_reason: u.disabled_reason || '',
  created_at: u.created_at, last_sign_in_at: u.last_sign_in_at || null, two_factor: !!u.totp?.enabled,
});

export const sessionFor = (u) => ({ access_token: `mock.${u.id}`, user: { id: u.id, email: u.email, role: u.role, app_metadata: { provider: 'password' } } });

// ---------- two-step verification ----------
/** A 6-digit app code, or a one-time recovery code. Updates the user record in memory (caller saves). */
async function secondFactorOk(user, typed) {
  const t = user.totp;
  if (!t?.enabled) return true;
  const step = await verifyCode(t.secret, typed, { lastStep: t.last_step || 0 });
  if (step) { t.last_step = step; return true; }
  const hash = await sha256(normalizeRecovery(typed));
  const i = (t.recovery || []).indexOf(hash);
  if (i >= 0) { t.recovery.splice(i, 1); return true; }
  return false;
}

async function recoveryHashes(codes) {
  return Promise.all(codes.map((c) => sha256(normalizeRecovery(c))));
}

/** The person proves who they are again: current password and, when 2-step is on, a code. */
async function proveOwner(user, password, code) {
  if (!(await passwordMatches(password || '', user.password_hash))) throw new HttpError(400, 'The password is not right.');
  if (user.totp?.enabled && !(await secondFactorOk(user, code))) throw new HttpError(400, 'That code is not right.');
}

// ---------- sign-in limits ----------
const failures = new Map(); // login → { count, until }
function throttle(login) {
  const f = failures.get(login);
  if (f && f.until > Date.now()) throw new HttpError(429, 'Too many wrong attempts. Wait 30 seconds and try again.');
}
function noteFailure(login) {
  const f = failures.get(login) || { count: 0, until: 0 };
  f.count = f.until && f.until <= Date.now() ? 1 : f.count + 1;
  if (f.count >= 5) { f.until = Date.now() + 30000; f.count = 0; }
  failures.set(login, f);
}

// ---------- settings ----------
async function readSettings() {
  return { allowSignup: true, ...((await idb.get('tables', SETTINGS)) || {}) };
}

// ---------- public API ----------
export const accounts = {
  /** What the login page needs to know. */
  async signupState() {
    const users = (await readUsers()).filter(isPasswordAccount);
    const s = await readSettings();
    return { firstRun: users.length === 0, allowed: users.length === 0 || s.allowSignup };
  },

  async signUp(rawLogin, password) {
    const login = normalizeLogin(rawLogin);
    checkLogin(login);
    checkPassword(password);
    const users = await readUsers();
    const real = users.filter(isPasswordAccount);
    const settings = await readSettings();
    if (real.length && !settings.allowSignup) throw new HttpError(403, 'Sign up is closed. Ask the administrator to create your account.');
    if (users.some((u) => u.email === login)) throw new HttpError(422, 'That login id is already taken.');
    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(), email: login, password_hash: await hashPassword(password), provider: 'password',
      role: real.length ? 'user' : 'admin', disabled: false, created_at: now, last_sign_in_at: now,
    };
    users.push(user);
    await writeUsers(users);
    return user;
  },

  async signIn(rawLogin, password, code = '') {
    const login = normalizeLogin(rawLogin);
    throttle(login);
    const users = await readUsers();
    const user = users.find((u) => u.email === login && isPasswordAccount(u));
    if (!user || !(await passwordMatches(password, user.password_hash))) { noteFailure(login); throw new HttpError(400, 'Invalid login credentials'); }
    if (user.disabled) throw new HttpError(403, 'This account is disabled. Ask the administrator.');
    if (user.totp?.enabled) {
      if (!String(code || '').trim()) throw new HttpError(401, 'Enter the 6-digit code from your authenticator app, or a recovery code.', 'MFA_REQUIRED');
      if (!(await secondFactorOk(user, code))) { noteFailure(login); throw new HttpError(400, 'That code is not right. Wait for the next code, or use a recovery code.', 'MFA_INVALID'); }
    }
    failures.delete(login);
    if (!user.password_hash.startsWith('pbkdf2$')) user.password_hash = await hashPassword(password);
    user.last_sign_in_at = new Date().toISOString();
    await writeUsers(users);
    return user;
  },

  /** The account behind a request, or a 401 when it was deleted or disabled after the session started. */
  async requireUser(userId) {
    const user = userId && (await readUsers()).find((u) => u.id === userId);
    if (!user || user.disabled) throw new HttpError(401, 'JWT required', 'PGRST301');
    return user;
  },

  async requireAdmin(actorId) {
    const user = await this.requireUser(actorId);
    if (user.role !== 'admin') throw new HttpError(403, 'Only an administrator can do that.');
    return user;
  },

  async get(userId) {
    const u = (await readUsers()).find((x) => x.id === userId);
    return u ? publicUser(u) : null;
  },

  async list() {
    return (await readUsers()).filter(isPasswordAccount).map(publicUser);
  },

  async create(rawLogin, password, role = 'user') {
    const login = normalizeLogin(rawLogin);
    checkLogin(login);
    checkPassword(password);
    const users = await readUsers();
    if (users.some((u) => u.email === login)) throw new HttpError(422, 'That login id is already taken.');
    const user = {
      id: crypto.randomUUID(), email: login, password_hash: await hashPassword(password), provider: 'password',
      role: role === 'admin' ? 'admin' : 'user', disabled: false, created_at: new Date().toISOString(), last_sign_in_at: null,
    };
    users.push(user);
    await writeUsers(users);
    return publicUser(user);
  },

  async setPassword(userId, password) {
    checkPassword(password);
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    u.password_hash = await hashPassword(password);
    await writeUsers(users);
  },

  /** Change role or disabled. Never leaves the app without an enabled administrator. */
  async update(userId, patch) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    const next = { ...u, ...patch };
    const admins = users.filter((x) => x.id !== userId && x.role === 'admin' && !x.disabled && isPasswordAccount(x));
    if (!(next.role === 'admin' && !next.disabled) && !admins.length) throw new HttpError(409, 'There must be at least one enabled administrator.');
    Object.assign(u, patch);
    if (patch.disabled === false) u.disabled_reason = '';
    await writeUsers(users);
    return publicUser(u);
  },

  async remove(userId) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    const admins = users.filter((x) => x.id !== userId && x.role === 'admin' && !x.disabled && isPasswordAccount(x));
    if (u.role === 'admin' && !admins.length) throw new HttpError(409, 'There must be at least one enabled administrator.');
    await writeUsers(users.filter((x) => x.id !== userId));
  },

  // ----- two-step verification, for the account's own owner -----
  async twoFactorStatus(userId) {
    const u = (await readUsers()).find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    return { enabled: !!u.totp?.enabled, recovery_left: u.totp?.recovery?.length || 0 };
  },

  /** Start set-up: a new secret waits until a first code from the app proves it works. */
  async twoFactorBegin(userId) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    if (u.totp?.enabled) throw new HttpError(409, 'Two-step verification is already on.');
    u.totp_pending = newSecret();
    await writeUsers(users);
    return { secret: u.totp_pending, uri: otpauthUri(u.email, u.totp_pending) };
  },

  /** Returns the recovery codes. They are shown once; only their hashes are kept. */
  async twoFactorConfirm(userId, code) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u?.totp_pending) throw new HttpError(409, 'Start the set-up again.');
    const step = await verifyCode(u.totp_pending, code);
    if (!step) throw new HttpError(400, 'That code is not right. Check the time on your phone and try the next code.');
    const codes = newRecoveryCodes();
    u.totp = { enabled: true, secret: u.totp_pending, last_step: step, recovery: await recoveryHashes(codes) };
    delete u.totp_pending;
    await writeUsers(users);
    return codes;
  },

  async twoFactorDisable(userId, password, code) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    await proveOwner(u, password, code);
    delete u.totp;
    delete u.totp_pending;
    await writeUsers(users);
  },

  async twoFactorNewRecovery(userId, password, code) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u?.totp?.enabled) throw new HttpError(409, 'Two-step verification is off.');
    await proveOwner(u, password, code);
    const codes = newRecoveryCodes();
    u.totp.recovery = await recoveryHashes(codes);
    await writeUsers(users);
    return codes;
  },

  /** Administrator turns it off for someone who lost their phone and recovery codes. */
  async twoFactorReset(userId) {
    const users = await readUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new HttpError(404, 'User not found');
    delete u.totp;
    delete u.totp_pending;
    await writeUsers(users);
  },

  // ----- carrying an account to another browser through the backup folder -----
  /** What the backup folder keeps so the account can be added to another browser. Holds the password hash, so treat the folder as private. */
  async exportRecord(userId) {
    const u = (await readUsers()).find((x) => x.id === userId);
    if (!u || !isPasswordAccount(u)) return null;
    return { format: 'mengooms-account', version: 1, login: u.email, password_hash: u.password_hash, role: u.role, created_at: u.created_at, totp: u.totp || null };
  },

  /** Add an account from a backup folder. Follows the sign-up rule, so a closed browser cannot be opened this way. */
  async importRecord(rec) {
    if (!rec || rec.format !== 'mengooms-account' || typeof rec.login !== 'string' || typeof rec.password_hash !== 'string') throw new HttpError(422, 'account.json is not a MENGOOMS account file.');
    const login = normalizeLogin(rec.login);
    checkLogin(login);
    const parts = rec.password_hash.split('$');
    if (parts[0] !== 'pbkdf2' || parts.length !== 4 || !/^[0-9a-f]+$/.test(parts[2]) || !/^[0-9a-f]+$/.test(parts[3]) || !(Number(parts[1]) > 0)) throw new HttpError(422, 'The account file is damaged.');
    const users = await readUsers();
    const real = users.filter(isPasswordAccount);
    if (real.length && !(await readSettings()).allowSignup) throw new HttpError(403, 'Sign up is closed. Ask the administrator to create your account.');
    if (users.some((u) => u.email === login)) throw new HttpError(422, 'That login id already exists in this browser. Sign in instead.');
    const t = rec.totp;
    const totp = t && t.enabled && typeof t.secret === 'string' ? { enabled: true, secret: t.secret, last_step: 0, recovery: Array.isArray(t.recovery) ? t.recovery.filter((h) => /^[0-9a-f]{64}$/.test(h)) : [] } : undefined;
    const user = {
      id: crypto.randomUUID(), email: login, password_hash: rec.password_hash, provider: 'password',
      role: real.length ? 'user' : 'admin', disabled: false, created_at: new Date().toISOString(), last_sign_in_at: null,
      ...(totp ? { totp } : {}),
    };
    users.push(user);
    await writeUsers(users);
    return publicUser(user);
  },

  async signupAllowed() { return (await readSettings()).allowSignup; },
  async setSignupAllowed(on) { await idb.put('tables', SETTINGS, { ...(await readSettings()), allowSignup: !!on }); },
};
