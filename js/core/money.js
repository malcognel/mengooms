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

/**
 * A material is bought as a pack: "500.000 ₫ for 12.5 kg". The app keeps what it needs for cost sums
 * (cost_per_unit per kg or lb) and also the pack as typed (pack_price, pack_size, pack_unit) so it can be edited.
 */
export const Pack = {
  UNITS: ['g', 'kg', 'lb'],
  /** Returns the record fields, or null when the price or size is not above 0. */
  fields(price, size, unit) {
    const p = Number(price);
    const n = Number(size) || 1;
    if (!(p > 0) || !(n > 0)) return null;
    const per = unit === 'g' ? { cost_per_unit: (p / n) * 1000, unit: 'kg' } : { cost_per_unit: p / n, unit };
    return { ...per, pack_price: p, pack_size: n, pack_unit: unit };
  },
  /** "12.5 kg = 500.000 ₫", or '' when the record has no pack or it is a single unit. */
  describe(rec) {
    if (!rec || !(rec.pack_price > 0) || !(rec.pack_size > 0)) return '';
    if (rec.pack_size === 1 && rec.pack_unit === rec.unit) return '';
    return `${rec.pack_size} ${rec.pack_unit} = ${Money.vnd(rec.pack_price)}`;
  },
};
