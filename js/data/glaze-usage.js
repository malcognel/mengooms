// Ước lượng lượng men và tiền men cho một lần tráng (glaze application) trên một món.
//
// Công thức:
//   diện tích (cm²) = GlazeUsage.area: món rỗng có thành dày, đo ở kích thước mộc (bisque), không tính chân đế (2026-12-03)
//   men khô (g)    = diện tích ÷ 100 × tỉ lệ vùng tráng × g/100 cm² của cách tráng × số lớp × (1 + hao hụt)
// Quy tắc lưu theo g men khô trên 100 cm² (2026-12-03, cậu chọn tính trên cm²; 1 g/100 cm² = 100 g/m²).
//   men ướt (g)    = men khô ÷ tỉ lệ chất rắn;  ml = men ướt ÷ tỉ trọng (SG)
// Dip và Pour tính 1 lần nhúng/rót (thời gian giữ không đổi kết quả); Brush, Spray, Top Coat, Bottom Coat nhân số lớp.
//
// Số mặc định từ 2026-12-03 (bản 2) do chủ dự án đưa, tính theo 100 cm² mặt mộc, SG 1,45, chất rắn 50%
// (1 ml men ướt = 1,45 g ướt = 0,725 g khô): Dip 6,5 ml (4,7 g khô), Pour 7,5 ml (5,4 g), Brush 1,4 ml (1,0 g) mỗi lớp (hạ từ 1,9 g ngày 2026-12-03),
// Spray 11 ml (8 g, đã gồm khoảng 35% phun bay), Top Coat 3 ml (2,2 g), Bottom Coat 3,5 ml (2,5 g). Các số này đã là lượng
// dùng thực tế nên hao hụt mặc định là 0. Quy tắc đã lưu trước bản 2 bỏ phần số cách tráng, giữ phần còn lại.
// Nguồn của số mặc định cũ (bản 1, đọc ngày 2026-12-03, không còn dùng):
//   - G = khối lượng men khô trên m²; "G450 is moderately thin, whereas anything over G1000 would be considered thick",
//     ví dụ G800 là "moderate" (crystallineceramics.co.uk, Quantifying glaze application thickness). → Dip/Pour 8 g/100 cm².
//   - 100 g men khô phủ khoảng 1 ft² khi nhúng; quét cần thêm khoảng 50% vì phải nhiều lớp (completecalculators.com).
//     Mayco, Amaco khuyên quét 3 lớp. → Brush 1,5 × 8 ÷ 3 = 4 g/100 cm² mỗi lớp.
//   - Hao hụt nhúng khoảng 15%, quét khoảng 5% (completecalculators.com, ước tính của trang đó).
//   - Phun: diễn đàn cho 0,15 / 0,25 / 0,40 g/in² (nhẹ, vừa, dày) ≈ 2,3 / 3,9 / 6,2 g/100 cm² → 4 g/100 cm² mỗi lớp.
//   - SG nhúng 1,40–1,50 (lakesidepottery.com, completecalculators.com) → 1,45.
// Giả định chưa có nguồn (cậu sửa trong Settings > Glaze Usage Rules): hao hụt phun 30%, Top Coat và Bottom Coat như Brush,
// tỉ lệ chất rắn 50%, tỉ lệ diện tích của từng vùng tráng.
import { Prefs } from '../core/prefs.js?v=2d8a92b6e9';
import { GLAZE_METHODS, TIMED_METHODS } from './constants.js?v=2d8a92b6e9';
import { formInfo } from './forms.js?v=2d8a92b6e9';

const KEY = 'glazeUsageRules';
const RULES_VERSION = 2;

// Hình học món (cm), theo quy tắc của chủ dự án (2026-12-03). Món có ô riêng thì dùng số của món.
const GEOMETRY = {
  bisqueShrink: 7, // % co từ kích thước ướt về mộc; tráng men ở giai đoạn mộc
  wall: 0.5,       // độ dày thành mặc định
  base: 1.0,       // độ dày đế mặc định
  foot: 0.5,       // phần chân không tráng ở thành ngoài
  handleArea: 60,  // cm² cho một quai khi không nhập kích thước quai
  firedShrink: 12, // % co ướt → sau nung khi đất chưa ghi độ co (giả định, theo món mẫu của chủ dự án)
  weightLoss: null, // % khối lượng mất từ ướt đến sau nung; chủ dự án tự điền trong Settings, chưa điền thì không quy cân sau nung
  // Hệ số theo nhóm hình dáng (2026-12-03, sửa trong Settings > Glaze Usage Rules):
  bowlFactor: 0.85,  // bát, tô: thành cong so với hình trụ
  linerShare: 50,    // % mặt trong được láng ở bình, hũ, ấm
  teapotFactor: 1.25, // ấm: nắp, vòi, quai
  planterBand: 3,    // cm mặt trong dưới miệng chậu được tráng
  sculptFactor: 0.65, // tượng, thìa: phần của hình hộp bao
};
const GEO_KEYS = Object.keys(GEOMETRY);
const GEO_MAX = { bisqueShrink: 50, firedShrink: 50, weightLoss: 90, linerShare: 100.0001 };

export const DEFAULT_RULES = {
  methods: {
    Dip: { g100: 4.7, waste: 0 },
    Pour: { g100: 5.4, waste: 0 },
    Brush: { g100: 1.0, waste: 0 }, // hạ từ 1,9 ngày 2026-12-03: 1,9 ra 51 ml cho cốc 3 lớp, cậu thấy quá nhiều
    Spray: { g100: 8, waste: 0 },
    // Sponge, Splatter, Stipple, Trail, Bubble (2026-12-04): chưa có nguồn, số giả định theo mỗi lớp; cậu sửa trong Settings > Glaze Usage Rules.
    Sponge: { g100: 1.0, waste: 0 },
    Splatter: { g100: 0.5, waste: 0 },
    Stipple: { g100: 1.0, waste: 0 },
    Trail: { g100: 0.5, waste: 0 },
    Bubble: { g100: 1.0, waste: 0 },
    'Top Coat': { g100: 2.2, waste: 0 },
    'Bottom Coat': { g100: 2.5, waste: 0 },
  },
  // Phần trăm của toàn bộ diện tích (trong + ngoài). Vùng lạ dùng "Other".
  locations: { 'All Over': 100, Inside: 50, Outside: 50, 'Top Half': 25, 'Bottom Half': 25, Rim: 5, Foot: 5, Other: 50 },
  sg: 1.45,
  solids: 50,
  // Giá men tính theo khối lượng (kg, lb, g) là giá của: 'dry' bột khô, 'wet' men ướt pha sẵn. Giá theo ml/L luôn là men ướt.
  weightPriceIs: 'dry',
  // Số hình học và hao hụt cân (2026-12-03), sửa trong Settings > Glaze Usage Rules.
  geometry: { ...GEOMETRY },
};

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);

export const GlazeUsage = {
  rules() {
    const saved = Prefs.get(KEY) || {};
    const r = structuredClone(DEFAULT_RULES);
    // Quy tắc lưu trước bản 2 dùng số cách tráng cũ (8 g/100 cm²…): bỏ, dùng số mới.
    const oldMethods = (saved.v || 1) < RULES_VERSION;
    for (const m of GLAZE_METHODS) {
      const s = oldMethods ? {} : saved.methods?.[m] || {};
      // Bản trước lưu g/m² (gsm): đổi sang g/100 cm².
      const saved100 = s.g100 ?? (s.gsm != null ? Number(s.gsm) / 100 : undefined);
      r.methods[m] = { g100: num(saved100, r.methods[m].g100), waste: num(s.waste, r.methods[m].waste) };
    }
    for (const k of Object.keys(r.locations)) r.locations[k] = num(saved.locations?.[k], r.locations[k]);
    r.sg = num(saved.sg, r.sg) || DEFAULT_RULES.sg;
    r.solids = Math.min(100, num(saved.solids, r.solids)) || DEFAULT_RULES.solids;
    r.weightPriceIs = saved.weightPriceIs === 'wet' ? 'wet' : 'dry';
    for (const k of GEO_KEYS) {
      const v = saved.geometry?.[k];
      const ok = v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 && (!GEO_MAX[k] || Number(v) < GEO_MAX[k]);
      if (ok) r.geometry[k] = Number(v);
    }
    return r;
  },
  save(rules) { return Prefs.set({ [KEY]: { ...rules, v: RULES_VERSION } }); },
  reset() { return Prefs.set({ [KEY]: null }); },

  /** Món có quai không: ô của món nếu đã chọn, không thì theo Form. */
  hasHandle(piece) {
    if (piece?.has_handle === true || piece?.has_handle === false) return piece.has_handle;
    return !!formInfo(piece?.form)?.handle;
  },

  /**
   * Diện tích tráng men (cm²) của món, hoặc 0 khi thiếu số.
   * Ô "Glaze area" (glaze_area_cm2) nếu có thì dùng luôn. Không thì tính theo nhóm hình dáng của FORM (js/data/forms.js),
   * theo quy tắc của chủ dự án (2026-12-03):
   *   Kích thước mộc = kích thước ướt × (1 − 7%). Món đo sau nung: ướt = sau nung ÷ (1 − độ co của đất, mặc định 12%). D = trung bình dài và rộng (mộc), H = cao (mộc).
   *   t = độ dày thành (mặc định 0,5), b = độ dày đế (1,0), f = chân không tráng (0,5); D_in = D − 2t, H_in = H − b.
   *   rim  = π/4·(D² − D_in²);  out = π·D·(H − f);  in = π·D_in·H_in + π/4·D_in²
   *   cup     out + in + rim                      cốc, ly
   *   (Các hệ số 0,85, 0,5, 1,25, 3 cm, 0,65 là mặc định; sửa trong Settings > Glaze Usage Rules.)
   *   bowl    (out + in + rim) × 0,85             bát, tô (thành cong)
   *   vase    out + 0,5·in + rim                  bình, hũ (trong láng mỏng)
   *   teapot  (out + 0,5·in + rim) × 1,25         ấm (nắp, vòi, quai)
   *   planter out + π·D_in·3 + rim                chậu (trong chỉ 3 cm dưới miệng)
   *   flat    π/4·D² + π·D·H                      đĩa, khay, nắp (mặt trên + vành, đáy không tráng)
   *   tile    L × W (mộc)
   *   sculpt  2·(L·W + L·H + W·H) × 0,65          tượng, thìa
   *   Có quai: cộng 2·(rộng + dày)·dài quai (mộc) nếu nhập kích thước quai, không thì 60 cm².
   *   Form tự gõ trước đây hoặc chưa chọn: tính như cup.
   */
  /** Số hình học đang dùng (mặc định hoặc đã sửa trong Settings). rules: bộ quy tắc khác (ví dụ bản nháp trong Settings). */
  geometry(rules) { return (rules || this.rules()).geometry; },

  /** Độ co ướt → sau nung (%) dùng để quy kích thước đo sau nung về ướt. */
  firedShrink(piece, rules) {
    const n = Number(piece?.fired_shrink_pct);
    return n > 0 && n < 50 ? n : this.geometry(rules).firedShrink;
  },

  /**
   * Hệ số đổi cân nặng đã nhập ra cân ướt: 1 khi cân ướt; 1 / (1 − hao hụt) khi cân sau nung (weight_stage 'fired');
   * null khi cân sau nung mà chưa điền hao hụt trong Settings.
   */
  wetWeightFactor(piece, rules) {
    if (piece?.weight_stage !== 'fired') return 1;
    const loss = this.geometry(rules).weightLoss;
    return loss > 0 ? 1 / (1 - loss / 100) : null;
  },

  /**
   * Từng phần của diện tích (cm², mộc), để hiện cách tính (Settings > Glaze Usage Rules, 2026-12-03).
   * { manual, D, H, Din, Hin, L, W, rim, out, inner, shape, body, handle, total } ; null khi thiếu kích thước.
   */
  areaParts(piece, rules) {
    const manual = Number(piece?.glaze_area_cm2);
    if (manual > 0) return { manual: true, total: manual };
    const G = this.geometry(rules);
    // Kích thước đo sau nung (dim_stage 'fired'): chia cho (1 − độ co) để ra kích thước ướt (2026-12-03).
    const wet = piece?.dim_stage === 'fired' ? 1 / (1 - this.firedShrink(piece, rules) / 100) : 1;
    const toCm = ((piece?.dim_unit || 'in') === 'cm' ? 1 : 2.54) * wet;
    const k = 1 - G.bisqueShrink / 100;
    let L = (Number(piece?.dim_length) || 0) * toCm * k, W = (Number(piece?.dim_width) || 0) * toCm * k;
    const H = (Number(piece?.dim_height) || 0) * toCm * k;
    if (!(L > 0)) L = W;
    if (!(W > 0)) W = L;
    const D = (L + W) / 2;
    if (!(D > 0)) return null;
    const pos = (v, d) => (Number(v) > 0 ? Number(v) : d);
    const t = pos(piece?.wall_cm, G.wall), b = pos(piece?.base_cm, G.base);
    const Din = Math.max(0, D - 2 * t), Hin = Math.max(0, H - b);
    const rim = (Math.PI / 4) * (D * D - Din * Din);
    const out = Math.PI * D * Math.max(0, H - G.foot);
    const inner = Math.PI * Din * Hin + (Math.PI / 4) * Din * Din;
    const shape = formInfo(piece?.form)?.shape || 'cup';
    let body;
    switch (shape) {
      case 'bowl': body = (out + inner + rim) * G.bowlFactor; break;
      case 'vase': body = out + (G.linerShare / 100) * inner + rim; break;
      case 'teapot': body = (out + (G.linerShare / 100) * inner + rim) * G.teapotFactor; break;
      case 'planter': body = out + Math.PI * Din * Math.min(G.planterBand, Hin) + rim; break;
      case 'flat': body = (Math.PI / 4) * D * D + Math.PI * D * H; break;
      case 'tile': body = L * W; break;
      case 'sculpt': body = 2 * (L * W + L * H + W * H) * G.sculptFactor; break;
      default: body = out + inner + rim; // cup, form cũ hoặc chưa chọn
    }
    const handle = this.hasHandle(piece) ? this.handleArea(piece, rules) : 0;
    return { manual: false, D, H, Din, Hin, L, W, rim, out, inner, shape, body, handle, total: body + handle };
  },

  /**
   * Dung tích ước tính (ml) của món rỗng sau nung, hoặc 0 khi không áp dụng (đĩa, tile, tượng) hay thiếu kích thước.
   * Lấy phần lòng của areaParts (Din, Hin, mộc) quy về kích thước sau nung (× (1 − co đất) / (1 − co mộc)),
   * rồi V = π/4·Din²·Hin × hệ số hình dáng. Hệ số là giả định (bát cong ~0,6; bình ~0,8; ấm ~0,75; cốc, chậu 1), chỉ để ước lượng.
   */
  capacityMl(piece, rules) {
    if (!formInfo(piece?.form)) return 0;
    const a = this.areaParts({ ...piece, glaze_area_cm2: 0 }, rules);
    if (!a || !(a.Din > 0 && a.Hin > 0)) return 0;
    const f = { cup: 1, bowl: 0.6, vase: 0.8, teapot: 0.75, planter: 1 }[a.shape];
    if (!f) return 0;
    const G = this.geometry(rules);
    const lin = (1 - this.firedShrink(piece, rules) / 100) / (1 - G.bisqueShrink / 100);
    return (Math.PI / 4) * a.Din * a.Din * a.Hin * f * lin ** 3;
  },

  area(piece, rules) {
    return this.areaParts(piece, rules)?.total || 0;
  },

  /** Diện tích một quai (cm², mộc): 2·(rộng + dày)·dài khi có đủ kích thước quai (cm, ướt), không thì số trong Settings. */
  handleArea(piece, rules) {
    const l = Number(piece?.handle_l_cm), w = Number(piece?.handle_w_cm), th = Number(piece?.handle_t_cm);
    const G = this.geometry(rules);
    if (!(l > 0 && w > 0 && th > 0)) return G.handleArea;
    const k = 1 - G.bisqueShrink / 100;
    return 2 * (w + th) * l * k * k;
  },

  /**
   * Ước lượng cho một lần tráng. Trả null khi món chưa có kích thước.
   * { dryG, wetG, ml, cost } ; cost là null khi men chưa có giá.
   */
  estimate(app, piece, glaze, rules = this.rules()) {
    const cm2 = this.area(piece, rules);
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
