// Money: every price in the app is stored and typed in Vietnamese dong (VND). Next to it the app shows the
// US dollar equivalent, using a rate the person sets in Settings (VND per 1 USD). The rate stays on this device.
const KEY = 'pp_vnd_rate';
const DEFAULT_RATE = 25000;

export const Money = {
  rate() {
    try { const n = Number(localStorage.getItem(KEY)); return n > 0 ? n : DEFAULT_RATE; } catch { return DEFAULT_RATE; }
  },
  setRate(n) {
    const v = Number(n);
    try { if (v > 0) localStorage.setItem(KEY, String(v)); else localStorage.removeItem(KEY); } catch { /* private mode */ }
    return this.rate();
  },
  /** 120000 -> "120.000 ₫" */
  vnd(n) { return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} ₫`; },
  /** 120000 -> "$4.80" */
  usd(n) { return `$${((Number(n) || 0) / this.rate()).toFixed(2)}`; },
  /** Both forms: "120.000 ₫ (≈ $4.80)" */
  both(n) { return `${this.vnd(n)} (≈ ${this.usd(n)})`; },
};
