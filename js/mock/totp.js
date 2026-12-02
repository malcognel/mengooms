// Two-step verification codes (TOTP, RFC 6238): the 6-digit code Google Authenticator and similar apps show.
// SHA-1, 6 digits, 30 seconds. Computed here with the browser's crypto; nothing is sent anywhere.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD = 30;
const DIGITS = 6;

export function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text) {
  const clean = String(text).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

export const newSecret = () => base32Encode(crypto.getRandomValues(new Uint8Array(20)));

/** The code for one 30-second step. */
export async function codeForStep(secret, step) {
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setUint32(4, step >>> 0);
  new DataView(counter.buffer).setUint32(0, Math.floor(step / 4294967296));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const offset = mac[mac.length - 1] & 15;
  const n = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(n % 10 ** DIGITS).padStart(DIGITS, '0');
}

export const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / PERIOD);

/**
 * Check a typed code against the current step and one step either side (clock drift).
 * Returns the matching step, or null. `lastStep` blocks reusing a code that was already accepted.
 */
export async function verifyCode(secret, typed, { now = Date.now(), lastStep = 0 } = {}) {
  const code = String(typed || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(code)) return null;
  const current = stepAt(now);
  for (const step of [current, current - 1, current + 1]) {
    if (step > lastStep && (await codeForStep(secret, step)) === code) return step;
  }
  return null;
}

export function otpauthUri(login, secret) {
  return `otpauth://totp/${encodeURIComponent(`MENGOOMS:${login}`)}?secret=${secret}&issuer=MENGOOMS&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}

/** Ten-character codes like "k3m9x-q7p2d", easy to read out and type. Each works once. */
export function newRecoveryCodes(count = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: count }, () => {
    const bytes = crypto.getRandomValues(new Uint8Array(10));
    const s = [...bytes].map((b) => chars[b % chars.length]).join('');
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}

export const normalizeRecovery = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
