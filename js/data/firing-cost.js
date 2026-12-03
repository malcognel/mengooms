// Giá nung thuê (2026-12-03, theo bảng giá tiệm nung chủ dự án gửi). Mọi số sửa ở Settings > Firing Costs.
// Phí một lần nung một món = Dài × Rộng × Cao (cm, đúng số đã nhập, đổi inch ra cm) × hệ số.
//   - Cao dưới "minHeight" (5 cm) tính là "shortHeight" (4 cm).
//   - Món nhỏ (dài, rộng, cao đều ≤ smallMax, ví dụ charm 5 × 5 cm) tính giá cố định smallPrice.
//   - Ra dưới minPerPiece (20.000 ₫) thì tính minPerPiece (không áp cho món nhỏ).
//   - Dùng nguyên liệu mua nơi khác: cộng outsidePct (15%).
//   - Làm tròn tới roundTo (1.000 ₫). Ví dụ ly 7 × 7 × 9 cm × 65 = 28.665 → 29.000 ₫.
// Hai lần nung (mộc, men) có hệ số riêng; hệ số 0 thì không tính lần nung đó.
// Chưa làm: giá thuê theo vỉ, thuê nguyên lò, giảm giá theo số lượng charm.
import { Prefs } from '../core/prefs.js';

const KEY = 'firingCostRules';

export const DEFAULT_FIRING = {
  bisque: 65, glaze: 65, minPerPiece: 20000, minHeight: 5, shortHeight: 4, roundTo: 1000,
  outsideMaterials: false, outsidePct: 15, smallMax: 5, smallPrice: 7000, maxSize: 35,
};

export const FiringCost = {
  rules() {
    const saved = Prefs.get(KEY) || {};
    const r = { ...DEFAULT_FIRING };
    for (const k of Object.keys(DEFAULT_FIRING)) {
      const v = saved[k];
      if (typeof DEFAULT_FIRING[k] === 'boolean') { if (typeof v === 'boolean') r[k] = v; } else if (Number.isFinite(v) && v >= 0) r[k] = v;
    }
    return r;
  },
  save(rules) { return Prefs.set({ [KEY]: rules }); },
  reset() { return Prefs.set({ [KEY]: null }); },

  /** Kích thước món theo cm (đúng số đã nhập); null khi thiếu. */
  dims(piece) {
    const k = (piece?.dim_unit || 'in') === 'cm' ? 1 : 2.54;
    let L = (Number(piece?.dim_length) || 0) * k, W = (Number(piece?.dim_width) || 0) * k;
    const H = (Number(piece?.dim_height) || 0) * k;
    if (!(L > 0)) L = W;
    if (!(W > 0)) W = L;
    return L > 0 && H > 0 ? { L, W, H } : null;
  },

  /**
   * Phí một lần nung. which: 'bisque' | 'glaze'. Trả null khi hệ số là 0 (không tính lần nung này),
   * { amount: null } khi thiếu kích thước, còn lại { amount, how, over }.
   */
  quote(piece, which, rules = this.rules()) {
    const coef = rules[which];
    if (!(coef > 0)) return null;
    const d = this.dims(piece);
    if (!d) return { amount: null, how: '', over: false };
    const r1 = (n) => Math.round(n * 10) / 10;
    const over = rules.maxSize > 0 && Math.max(d.L, d.W, d.H) > rules.maxSize;
    let base;
    let how;
    if (rules.smallPrice > 0 && rules.smallMax > 0 && Math.max(d.L, d.W, d.H) <= rules.smallMax) {
      base = rules.smallPrice;
      how = `small piece ≤ ${rules.smallMax} cm`;
    } else {
      const H = d.H < rules.minHeight ? rules.shortHeight : d.H;
      base = d.L * d.W * H * coef;
      how = `${r1(d.L)} × ${r1(d.W)} × ${r1(H)} cm × ${coef}${H !== d.H ? ` (under ${rules.minHeight} cm counts as ${rules.shortHeight})` : ''}`;
      if (base < rules.minPerPiece) { base = rules.minPerPiece; how += ', minimum'; }
    }
    if (rules.outsideMaterials && rules.outsidePct > 0) { base *= 1 + rules.outsidePct / 100; how += ` + ${rules.outsidePct}%`; }
    const amount = rules.roundTo > 0 ? Math.round(base / rules.roundTo) * rules.roundTo : base;
    return { amount, how, over };
  },
};
