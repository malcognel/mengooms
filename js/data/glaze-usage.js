// Ước lượng lượng men và tiền men cho một lần tráng (glaze application) trên một món.
//
// Công thức:
//   diện tích (m²) = 2·π·D·H + π·D²/2   (thành trong + thành ngoài + đáy trong + đáy ngoài; D là trung bình dài/rộng, H là cao)
//   men khô (g)    = diện tích × tỉ lệ vùng tráng × g/m² của cách tráng × số lớp × (1 + hao hụt)
//   men ướt (g)    = men khô ÷ tỉ lệ chất rắn;  ml = men ướt ÷ tỉ trọng (SG)
// Dip và Pour tính 1 lần nhúng/rót (thời gian giữ không đổi kết quả); Brush, Spray, Top Coat, Bottom Coat nhân số lớp.
//
// Nguồn của số mặc định (đọc ngày 2026-12-03):
//   - G = khối lượng men khô trên m²; "G450 is moderately thin, whereas anything over G1000 would be considered thick",
//     ví dụ G800 là "moderate" (crystallineceramics.co.uk, Quantifying glaze application thickness). → Dip/Pour 800 g/m².
//   - 100 g men khô phủ khoảng 1 ft² khi nhúng; quét cần thêm khoảng 50% vì phải nhiều lớp (completecalculators.com).
//     Mayco, Amaco khuyên quét 3 lớp. → Brush 1,5 × 800 ÷ 3 = 400 g/m² mỗi lớp.
//   - Hao hụt nhúng khoảng 15%, quét khoảng 5% (completecalculators.com, ước tính của trang đó).
//   - Phun: diễn đàn cho 0,15 / 0,25 / 0,40 g/in² (nhẹ, vừa, dày) ≈ 230 / 390 / 620 g/m² → 400 g/m² mỗi lớp.
//   - SG nhúng 1,40–1,50 (lakesidepottery.com, completecalculators.com) → 1,45.
// Giả định chưa có nguồn (cậu sửa trong Settings > Glaze Usage Rules): hao hụt phun 30%, Top Coat và Bottom Coat như Brush,
// tỉ lệ chất rắn 50%, tỉ lệ diện tích của từng vùng tráng.
import { Prefs } from '../core/prefs.js';
import { GLAZE_METHODS, TIMED_METHODS } from './constants.js';

const KEY = 'glazeUsageRules';

export const DEFAULT_RULES = {
  methods: {
    Dip: { gsm: 800, waste: 15 },
    Pour: { gsm: 800, waste: 15 },
    Brush: { gsm: 400, waste: 5 },
    Spray: { gsm: 400, waste: 30 },
    'Top Coat': { gsm: 400, waste: 5 },
    'Bottom Coat': { gsm: 400, waste: 5 },
  },
  // Phần trăm của toàn bộ diện tích (trong + ngoài). Vùng lạ dùng "Other".
  locations: { 'All Over': 100, Inside: 50, Outside: 50, 'Top Half': 25, 'Bottom Half': 25, Rim: 5, Foot: 5, Other: 50 },
  sg: 1.45,
  solids: 50,
  // Giá men tính theo khối lượng (kg, lb, g) là giá của: 'dry' bột khô, 'wet' men ướt pha sẵn. Giá theo ml/L luôn là men ướt.
  weightPriceIs: 'dry',
};

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);

export const GlazeUsage = {
  rules() {
    const saved = Prefs.get(KEY) || {};
    const r = structuredClone(DEFAULT_RULES);
    for (const m of GLAZE_METHODS) {
      const s = saved.methods?.[m] || {};
      r.methods[m] = { gsm: num(s.gsm, r.methods[m].gsm), waste: num(s.waste, r.methods[m].waste) };
    }
    for (const k of Object.keys(r.locations)) r.locations[k] = num(saved.locations?.[k], r.locations[k]);
    r.sg = num(saved.sg, r.sg) || DEFAULT_RULES.sg;
    r.solids = Math.min(100, num(saved.solids, r.solids)) || DEFAULT_RULES.solids;
    r.weightPriceIs = saved.weightPriceIs === 'wet' ? 'wet' : 'dry';
    return r;
  },
  save(rules) { return Prefs.set({ [KEY]: rules }); },
  reset() { return Prefs.set({ [KEY]: null }); },

  /** Diện tích bề mặt (m²) từ kích thước món, hoặc 0 khi thiếu số. */
  area(piece) {
    const toCm = (piece?.dim_unit || 'in') === 'cm' ? 1 : 2.54;
    const L = Number(piece?.dim_length) || 0, W = Number(piece?.dim_width) || 0, H = Number(piece?.dim_height) || 0;
    const sides = [L, W].filter((x) => x > 0);
    const D = (sides.length ? sides.reduce((a, b) => a + b, 0) / sides.length : 0) * toCm;
    const h = H * toCm;
    if (!(D > 0)) return 0;
    return (2 * Math.PI * D * h + (Math.PI * D * D) / 2) / 10000;
  },

  /**
   * Ước lượng cho một lần tráng. Trả null khi món chưa có kích thước.
   * { dryG, wetG, ml, cost } ; cost là null khi men chưa có giá.
   */
  estimate(app, piece, glaze, rules = this.rules()) {
    const m2 = this.area(piece);
    if (!(m2 > 0)) return null;
    const method = rules.methods[app.method] || rules.methods.Brush;
    const loc = rules.locations[app.glaze_location] ?? rules.locations.Other;
    const times = TIMED_METHODS.includes(app.method) ? 1 : Math.max(1, Number(app.coats) || 1);
    const dryG = m2 * (loc / 100) * method.gsm * times * (1 + method.waste / 100);
    const wetG = dryG / (rules.solids / 100);
    const ml = wetG / rules.sg;
    return { dryG, wetG, ml, cost: this.cost(glaze, { dryG, wetG, ml }, rules) };
  },

  /** Tiền men theo giá của men: giá/L dùng ml; giá/kg hoặc lb dùng men khô hoặc ướt tùy rules. */
  cost(glaze, use, rules = this.rules()) {
    const per = Number(glaze?.cost_per_unit);
    if (!(per > 0)) return null;
    const unit = glaze.cost_unit || 'kg';
    if (unit === 'L') return per * use.ml / 1000;
    const grams = rules.weightPriceIs === 'wet' ? use.wetG : use.dryG;
    return unit === 'lb' ? per * grams / 453.592 : per * grams / 1000;
  },

  /** "≈ 55 g dry · 76 ml" */
  describe(e) {
    if (!e) return '';
    const r = (n) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
    return `≈ ${r(e.dryG)} g dry · ${r(e.ml)} ml wet`;
  },
};
