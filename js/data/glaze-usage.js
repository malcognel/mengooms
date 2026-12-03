// Ước lượng lượng men và tiền men cho một lần tráng (glaze application) trên một món.
//
// Công thức:
//   diện tích (cm²) = 2·π·D·H + π·D²/2   (thành trong + thành ngoài + đáy trong + đáy ngoài; D là trung bình dài/rộng, H là cao)
//   men khô (g)    = diện tích ÷ 100 × tỉ lệ vùng tráng × g/100 cm² của cách tráng × số lớp × (1 + hao hụt)
// Quy tắc lưu theo g men khô trên 100 cm² (2026-12-03, cậu chọn tính trên cm²; 1 g/100 cm² = 100 g/m²).
//   men ướt (g)    = men khô ÷ tỉ lệ chất rắn;  ml = men ướt ÷ tỉ trọng (SG)
// Dip và Pour tính 1 lần nhúng/rót (thời gian giữ không đổi kết quả); Brush, Spray, Top Coat, Bottom Coat nhân số lớp.
//
// Nguồn của số mặc định (đọc ngày 2026-12-03):
//   - G = khối lượng men khô trên m²; "G450 is moderately thin, whereas anything over G1000 would be considered thick",
//     ví dụ G800 là "moderate" (crystallineceramics.co.uk, Quantifying glaze application thickness). → Dip/Pour 8 g/100 cm².
//   - 100 g men khô phủ khoảng 1 ft² khi nhúng; quét cần thêm khoảng 50% vì phải nhiều lớp (completecalculators.com).
//     Mayco, Amaco khuyên quét 3 lớp. → Brush 1,5 × 8 ÷ 3 = 4 g/100 cm² mỗi lớp.
//   - Hao hụt nhúng khoảng 15%, quét khoảng 5% (completecalculators.com, ước tính của trang đó).
//   - Phun: diễn đàn cho 0,15 / 0,25 / 0,40 g/in² (nhẹ, vừa, dày) ≈ 2,3 / 3,9 / 6,2 g/100 cm² → 4 g/100 cm² mỗi lớp.
//   - SG nhúng 1,40–1,50 (lakesidepottery.com, completecalculators.com) → 1,45.
// Giả định chưa có nguồn (cậu sửa trong Settings > Glaze Usage Rules): hao hụt phun 30%, Top Coat và Bottom Coat như Brush,
// tỉ lệ chất rắn 50%, tỉ lệ diện tích của từng vùng tráng.
import { Prefs } from '../core/prefs.js';
import { GLAZE_METHODS, TIMED_METHODS } from './constants.js';
import { formInfo } from './forms.js';

const KEY = 'glazeUsageRules';

export const DEFAULT_RULES = {
  methods: {
    Dip: { g100: 8, waste: 15 },
    Pour: { g100: 8, waste: 15 },
    Brush: { g100: 4, waste: 5 },
    Spray: { g100: 4, waste: 30 },
    'Top Coat': { g100: 4, waste: 5 },
    'Bottom Coat': { g100: 4, waste: 5 },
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
      // Bản trước lưu g/m² (gsm): đổi sang g/100 cm².
      const saved100 = s.g100 ?? (s.gsm != null ? Number(s.gsm) / 100 : undefined);
      r.methods[m] = { g100: num(saved100, r.methods[m].g100), waste: num(s.waste, r.methods[m].waste) };
    }
    for (const k of Object.keys(r.locations)) r.locations[k] = num(saved.locations?.[k], r.locations[k]);
    r.sg = num(saved.sg, r.sg) || DEFAULT_RULES.sg;
    r.solids = Math.min(100, num(saved.solids, r.solids)) || DEFAULT_RULES.solids;
    r.weightPriceIs = saved.weightPriceIs === 'wet' ? 'wet' : 'dry';
    return r;
  },
  save(rules) { return Prefs.set({ [KEY]: rules }); },
  reset() { return Prefs.set({ [KEY]: null }); },

  /**
   * Diện tích tráng men (cm²) của món, hoặc 0 khi thiếu số.
   * Ô "Glaze area" (glaze_area_cm2) nếu có thì dùng luôn. Không thì tính theo nhóm hình dáng của FORM (js/data/forms.js),
   * công thức theo tài liệu của chủ dự án (2026-12-03), D = trung bình dài và rộng, H = cao:
   *   open    2 × (π·D·H + π·D²/4)              trong + ngoài
   *   narrow  1,5 × (π·D·H + π·D²/4)            ngoài đủ, trong láng mỏng (+50%)
   *   flat    π·L·W/4 × 1,15                    mặt trên + vành mép (đĩa tròn: π·D²/4)
   *   tile    L × W × 1,15                      thẻ, gạch chữ nhật
   *   sculpt  (π·D·H + 2·π·D²/4) × 1,25         hình bao, men đọng rãnh
   *   có quai × 1,1. Form tự gõ trước đây hoặc chưa chọn: 2·π·D·H + π·D²/2 (cách tính cũ).
   */
  area(piece) {
    const manual = Number(piece?.glaze_area_cm2);
    if (manual > 0) return manual;
    const toCm = (piece?.dim_unit || 'in') === 'cm' ? 1 : 2.54;
    let L = (Number(piece?.dim_length) || 0) * toCm, W = (Number(piece?.dim_width) || 0) * toCm;
    const h = (Number(piece?.dim_height) || 0) * toCm;
    if (!(L > 0)) L = W;
    if (!(W > 0)) W = L;
    const D = (L + W) / 2;
    if (!(D > 0)) return 0;
    const f = formInfo(piece?.form);
    const shell = Math.PI * D * h + (Math.PI * D * D) / 4;
    let s;
    switch (f?.shape) {
      case 'open': s = 2 * shell; break;
      case 'narrow': s = 1.5 * shell; break;
      case 'flat': s = (Math.PI * L * W / 4) * 1.15; break;
      case 'tile': s = L * W * 1.15; break;
      case 'sculpt': s = (Math.PI * D * h + (2 * Math.PI * D * D) / 4) * 1.25; break;
      default: s = 2 * Math.PI * D * h + (Math.PI * D * D) / 2;
    }
    return f?.handle ? s * 1.1 : s;
  },

  /**
   * Ước lượng cho một lần tráng. Trả null khi món chưa có kích thước.
   * { dryG, wetG, ml, cost } ; cost là null khi men chưa có giá.
   */
  estimate(app, piece, glaze, rules = this.rules()) {
    const cm2 = this.area(piece);
    if (!(cm2 > 0)) return null;
    const method = rules.methods[app.method] || rules.methods.Brush;
    const loc = rules.locations[app.glaze_location] ?? rules.locations.Other;
    const times = TIMED_METHODS.includes(app.method) ? 1 : Math.max(1, Number(app.coats) || 1);
    const dryG = (cm2 / 100) * (loc / 100) * method.g100 * times * (1 + method.waste / 100);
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
