// Money: every price in the app is stored and typed in Vietnamese dong (VND). Next to it the app shows the
// US dollar equivalent, using a rate the person sets in Settings (VND per 1 USD). The rate stays on this device.
const KEY = 'pp_vnd_rate';
const DEFAULT_RATE = 25000;

export const Money = {
  rate() {
    try { const n = Number(localStorage.getItem(KEY)); return n > 0 ? n : DEFAULT_RATE; } catch { return DEFAULT_RATE; }
  },
  setRate(n) {
    const v = this.parse(n);
    try { if (v > 0) localStorage.setItem(KEY, String(v)); else localStorage.removeItem(KEY); } catch { /* private mode */ }
    return this.rate();
  },
  /**
   * Đọc số người dùng gõ, hiểu cả kiểu Việt Nam: "500.000" và "500,000" là 500000 (dấu ngăn hàng nghìn),
   * "1.250.000,5" và "1,250,000.5" có phần thập phân, "12,5" và "12.5" là 12.5. Bỏ qua "₫", "đ", khoảng trắng.
   * Số đã là number thì giữ nguyên. Không đọc được thì trả NaN.
   */
  parse(v) {
    if (typeof v === 'number') return v;
    let s = String(v ?? '').replace(/[\s₫đĐ]|vnd/gi, '');
    if (!s) return NaN;
    const neg = s.startsWith('-');
    s = s.replace(/[^\d.,]/g, '');
    if (/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(s)) s = s.replace(/[.,]/g, '');
    else if (s.includes('.') && s.includes(',')) {
      const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
      s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
    } else s = s.replace(',', '.');
    const n = Number(s);
    return s && Number.isFinite(n) ? (neg ? -n : n) : NaN;
  },
  /** 120000 -> "120.000 ₫" */
  vnd(n) { return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} ₫`; },
  /** 120000 -> "$4.80" */
  usd(n) { return `$${((Number(n) || 0) / this.rate()).toFixed(2)}`; },
  /** Giá nhỏ theo g hoặc ml, giữ số lẻ: 528.5 -> "528,5 ₫", 2.345 -> "2,35 ₫", 1200 -> "1.200 ₫". */
  vndFine(n) {
    const v = Number(n) || 0;
    const d = v >= 1000 ? 0 : v >= 10 ? 1 : 2;
    return `${v.toLocaleString('vi-VN', { maximumFractionDigits: d })} ₫`;
  },
  /** Both forms: "120.000 ₫ (≈ $4.80)" */
  both(n) { return `${this.vnd(n)} (≈ ${this.usd(n)})`; },
};

/**
 * A material is bought as a pack: "500.000 ₫ for 12.5 kg". The app keeps what it needs for cost sums
 * (cost_per_unit per kg or lb) and also the pack as typed (pack_price, pack_size, pack_unit) so it can be edited.
 */
export const Pack = {
  UNITS: ['g', 'kg', 'lb'],
  /** Men còn bán theo thể tích (chai ml, can L): giá quy về mỗi L. */
  GLAZE_UNITS: ['g', 'kg', 'lb', 'ml', 'L'],
  /** Returns the record fields, or null when the price or size is not above 0. */
  fields(price, size, unit) {
    const p = Money.parse(price);
    const n = Money.parse(size) || 1;
    if (!(p > 0) || !(n > 0)) return null;
    const per = unit === 'g' ? { cost_per_unit: (p / n) * 1000, unit: 'kg' }
      : unit === 'ml' ? { cost_per_unit: (p / n) * 1000, unit: 'L' }
        : { cost_per_unit: p / n, unit };
    return { ...per, pack_price: p, pack_size: n, pack_unit: unit };
  },
  /**
   * Giá men theo đơn vị dùng khi ước lượng (2026-12-03): men mua theo thể tích tính theo ml, theo khối lượng tính theo g.
   * Bản ghi men vẫn lưu cost_per_unit theo L, kg hoặc lb; hàm này chỉ đổi để hiện. Trả null khi chưa có giá.
   */
  glazeUnitPrice(glaze) {
    const per = Number(glaze?.cost_per_unit);
    if (!(per > 0)) return null;
    const unit = glaze.cost_unit || 'kg';
    if (unit === 'L') return { price: per / 1000, unit: 'ml' };
    return { price: unit === 'lb' ? per / 453.592 : per / 1000, unit: 'g' };
  },
  /** "528,5 ₫/ml"; qty khác 1 thì tính cho qty đơn vị: qty 50 -> "26.427 ₫/50 ml". '' khi chưa có giá. */
  glazeUnitText(glaze, qty = 1) {
    const u = this.glazeUnitPrice(glaze);
    if (!u) return '';
    return qty === 1 ? `${Money.vndFine(u.price)}/${u.unit}` : `${Money.vndFine(u.price * qty)}/${qty} ${u.unit}`;
  },
  /** "12.5 kg = 500.000 ₫", or '' when the record has no pack or it is a single unit. */
  describe(rec) {
    if (!rec || !(rec.pack_price > 0) || !(rec.pack_size > 0)) return '';
    if (rec.pack_size === 1 && rec.pack_unit === rec.unit) return '';
    return `${rec.pack_size} ${rec.pack_unit} = ${Money.vnd(rec.pack_price)}`;
  },
};
