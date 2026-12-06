// Giá nung thuê (2026-12-03, theo bảng giá tiệm nung chủ dự án gửi). Mọi số sửa ở Settings > Firing Costs.
// Nung lẻ, một lần nung một món = Dài × Rộng × Cao (cm, đúng số đã nhập, đổi inch ra cm) × hệ số.
//   - Cao dưới "minHeight" (5 cm) tính là "shortHeight" (4 cm).
//   - Món nhỏ (dài, rộng, cao đều ≤ smallMax, ví dụ charm 5 × 5 cm) tính giá cố định smallPrice.
//   - Ra dưới minPerPiece (20.000 ₫) thì tính minPerPiece (không áp cho món nhỏ).
//   - Dùng nguyên liệu mua nơi khác: cộng outsidePct (15%).
//   - Làm tròn tới roundTo (1.000 ₫). Ví dụ ly 7 × 7 × 9 cm × 65 = 28.665 → 29.000 ₫.
//   - Cảnh báo khi quá maxSize (35 cm) hoặc maxWeight (4 kg).
// Hai lần nung (mộc, men) có hệ số riêng; hệ số 0 thì không tính lần nung đó.
// Collection chọn được cách nung (firing_mode):
//   piece       nung lẻ từng món; charm từ bulkMin đến bulkMax cái giá bulkPrice, trên bulkMax tính giá vỉ trụ thấp nhất + bulkSurcharge.
//   shelf-mixed đủ vỉ, cao không đều: hệ số shelfFactor (55) thay hệ số nung lẻ (chỉ khi dùng nguyên liệu của tiệm).
//   shelf-same  đủ vỉ, cao tương đồng: số vỉ × giá vỉ theo món cao nhất (bảng shelves; chỉ khi dùng nguyên liệu của tiệm).
//               Số vỉ = tổng diện tích đáy (D × R) ÷ diện tích vỉ (49 × 52 cm), làm tròn lên.
//   kiln-small, kiln-large  thuê nguyên lò, giảm % khi tự xếp lò (firing_self_load).
import { Prefs } from '../core/prefs.js?v=2b3a161763';

const KEY = 'firingCostRules';

export const DEFAULT_SHELVES = [
  { maxH: 4, post: 5, price: 320000 },
  { maxH: 6, post: 7, price: 460000 },
  { maxH: 9, post: 10, price: 686000 },
  { maxH: 11, post: 12, price: 847000 },
  { maxH: 13, post: 14, price: 1018000 },
  { maxH: 16, post: 17, price: 1295000 },
  { maxH: 18, post: 20, price: 1600000 },
];

export const DEFAULT_FIRING = {
  bisque: 65, glaze: 65, minPerPiece: 20000, minHeight: 5, shortHeight: 4, roundTo: 1000,
  singleFire: false, outsideMaterials: false, outsidePct: 15, smallMax: 5, smallPrice: 7000, maxSize: 35, maxWeight: 4,
  bulkMin: 20, bulkMax: 50, bulkPrice: 6000, bulkSurcharge: 70000,
  shelfFactor: 55, shelfL: 49, shelfW: 52,
  kilnSmallPrice: 1500000, kilnSmallSelf: 5, kilnSmallL: 35, kilnSmallW: 35, kilnSmallH: 45,
  kilnLargePrice: 4800000, kilnLargeSelf: 10, kilnLargeL: 60, kilnLargeW: 60, kilnLargeH: 90,
};

export const FIRING_MODES = [
  { value: 'piece', label: 'Per piece' },
  { value: 'shelf-mixed', label: 'Full shelf, mixed heights' },
  { value: 'shelf-same', label: 'Full shelf, same height' },
  { value: 'kiln-small', label: 'Whole small kiln' },
  { value: 'kiln-large', label: 'Whole large kiln' },
];

const FIRINGS = [['bisque', 'Bisque firing'], ['glaze', 'Glaze firing']];
const r1 = (n) => Math.round(n * 10) / 10;
const vnd = (n) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

/** Cân đã nhập (kg), không quy đổi ướt/nung. */
const pieceKg = (p) => ((p?.weight_unit || 'lb') === 'kg'
  ? Number(p.weight_kg) || 0
  : ((Number(p?.weight_pounds) || 0) * 16 + (Number(p?.weight_ounces) || 0)) / 35.274);

/** Bộ quy tắc đầy đủ từ số đã lưu (thiếu hoặc sai thì dùng mặc định). */
function parseRules(saved) {
  saved = saved || {};
  const r = { ...DEFAULT_FIRING, shelves: DEFAULT_SHELVES.map((s) => ({ ...s })) };
  for (const k of Object.keys(DEFAULT_FIRING)) {
    const v = saved[k];
    if (typeof DEFAULT_FIRING[k] === 'boolean') { if (typeof v === 'boolean') r[k] = v; } else if (Number.isFinite(v) && v >= 0) r[k] = v;
  }
  if (Array.isArray(saved.shelves) && saved.shelves.every((s) => [s.maxH, s.post, s.price].every((x) => Number.isFinite(x) && x >= 0))) {
    r.shelves = saved.shelves.map((s) => ({ ...s })).sort((a, b) => a.maxH - b.maxH);
  }
  return r;
}

const PROVIDERS_KEY = 'firingProviders';
const DEFAULT_KEY = 'firingDefaultProvider';

export const FiringCost = {
  /**
   * Nhà cung cấp nung (2026-12-05): mỗi nhà một bộ giá đầy đủ. [{ id, name, rules }].
   * Chưa tạo nhà nào thì có một nhà "Default" lấy bộ giá cũ (khóa firingCostRules).
   */
  providers() {
    const saved = Prefs.get(PROVIDERS_KEY);
    const list = Array.isArray(saved) ? saved.filter((x) => x && x.id && x.name) : [];
    if (!list.length) return [{ id: 'default', name: 'Default', rules: parseRules(Prefs.get(KEY)) }];
    return list.map((x) => ({ id: x.id, name: String(x.name), rules: parseRules(x.rules) }));
  },
  defaultId() {
    const list = this.providers();
    const id = Prefs.get(DEFAULT_KEY);
    return list.some((x) => x.id === id) ? id : list[0].id;
  },
  /** Nhà cung cấp theo id; id lạ hoặc rỗng thì nhà mặc định. */
  provider(id) {
    const list = this.providers();
    return list.find((x) => x.id === id) || list.find((x) => x.id === this.defaultId()) || list[0];
  },
  /** Bộ giá của nhà cung cấp (không truyền id: nhà mặc định). */
  rules(id) { return this.provider(id).rules; },
  /** Lưu cả danh sách nhà cung cấp và nhà mặc định. */
  saveProviders(list, defaultId) { return Prefs.set({ [PROVIDERS_KEY]: list.map((x) => ({ id: x.id, name: x.name, rules: x.rules })), [DEFAULT_KEY]: defaultId }); },
  reset() { return Prefs.set({ [PROVIDERS_KEY]: null, [DEFAULT_KEY]: null, [KEY]: null }); },

  /** Món chỉ nung men một lần (không nung mộc)? Cài riêng của món (single_fire) thắng, không có thì theo Settings. */
  isSingle(piece, rules = this.rules(piece?.firing_provider_id)) { return typeof piece?.single_fire === 'boolean' ? piece.single_fire : !!rules.singleFire; },

  /** Kích thước món theo cm (đúng số đã nhập); null khi thiếu. */
  dims(piece) {
    const k = (piece?.dim_unit || 'in') === 'cm' ? 1 : 2.54;
    let L = (Number(piece?.dim_length) || 0) * k, W = (Number(piece?.dim_width) || 0) * k;
    const H = (Number(piece?.dim_height) || 0) * k;
    if (!(L > 0)) L = W;
    if (!(W > 0)) W = L;
    return L > 0 && H > 0 ? { L, W, H } : null;
  },

  isSmall(d, rules) { return rules.smallPrice > 0 && rules.smallMax > 0 && Math.max(d.L, d.W, d.H) <= rules.smallMax; },

  /** Cảnh báo giới hạn của lò: quá cỡ, quá nặng. */
  warnings(piece, rules, d = this.dims(piece)) {
    const w = [];
    if (d && rules.maxSize > 0 && Math.max(d.L, d.W, d.H) > rules.maxSize) w.push(`over the ${rules.maxSize} cm limit`);
    const kg = pieceKg(piece);
    if (rules.maxWeight > 0 && kg > rules.maxWeight) w.push(`over the ${rules.maxWeight} kg limit`);
    return w.length ? `Kiln: ${w.join(', ')}` : '';
  },

  /** Cộng % nguyên liệu ngoài rồi làm tròn. */
  finish(base, how, rules) {
    let b = base;
    let h = how;
    if (rules.outsideMaterials && rules.outsidePct > 0) { b *= 1 + rules.outsidePct / 100; h += ` + ${rules.outsidePct}%`; }
    return { amount: rules.roundTo > 0 ? Math.round(b / rules.roundTo) * rules.roundTo : b, how: h };
  },

  /**
   * Phí một lần nung lẻ một món. which: 'bisque' | 'glaze'. coef: hệ số khác (ví dụ 55 khi đủ vỉ).
   * Trả null khi hệ số của lần nung là 0, { amount: null } khi thiếu kích thước, còn lại { amount, how, warn, small }.
   */
  quote(piece, which, rules = this.rules(piece?.firing_provider_id), coef = rules[which]) {
    if (!(rules[which] > 0) || (which === 'bisque' && this.isSingle(piece, rules))) return null; // chỉ nung men một lần: không có nung mộc
    const d = this.dims(piece);
    if (!d) return { amount: null, how: '', warn: '', small: false };
    const warn = this.warnings(piece, rules, d);
    if (this.isSmall(d, rules)) return { ...this.finish(rules.smallPrice, `small piece ≤ ${rules.smallMax} cm`, rules), warn, small: true };
    const H = d.H < rules.minHeight ? rules.shortHeight : d.H;
    let base = d.L * d.W * H * coef;
    let how = `${r1(d.L)} × ${r1(d.W)} × ${r1(H)} cm × ${coef}${H !== d.H ? ` (under ${rules.minHeight} cm counts as ${rules.shortHeight})` : ''}`;
    if (base < rules.minPerPiece) { base = rules.minPerPiece; how += ', minimum'; }
    return { ...this.finish(base, how, rules), warn, small: false };
  },

  /** Hàng giá vỉ cho món cao h (cm), hoặc null khi cao hơn mọi hàng. */
  shelfRow(h, rules) { return rules.shelves.find((s) => h <= s.maxH) || null; },

  /**
   * Phí nung của cả collection theo cách nung đã chọn. pieces: [{ piece, n }] (n là số thứ tự item, từ 1).
   * Trả các dòng { label, detail, amount, hint, items } (items: số thứ tự các item của dòng).
   */
  collection(pieces, mode = 'piece', selfLoad = false, rules = null) {
    if (rules) return this.collectionWith(pieces, mode, selfLoad, rules);
    // Mỗi item có thể chọn nhà cung cấp riêng: tính riêng từng nhà, nhiều nhà thì ghi tên nhà vào dòng.
    const groups = new Map();
    for (const x of pieces) {
      const id = this.provider(x.piece?.firing_provider_id).id;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(x);
    }
    const out = [];
    for (const [id, list] of groups) {
      const pv = this.provider(id);
      for (const l of this.collectionWith(list, mode, selfLoad, pv.rules)) out.push(this.providers().length > 1 ? { ...l, detail: `${pv.name}: ${l.detail || ''}`.replace(/: $/, '') } : l);
    }
    return out;
  },

  collectionWith(pieces, mode = 'piece', selfLoad = false, rules = this.rules()) {
    const out = [];
    const all = pieces.map((x) => x.n);
    const shopOnly = (mode === 'shelf-mixed' || mode === 'shelf-same') && rules.outsideMaterials;
    const m = shopOnly ? 'piece' : mode;
    const note = shopOnly ? 'Shelf prices are only for the shop\'s materials: priced per piece' : '';
    for (const [which, name] of FIRINGS) {
      if (!(rules[which] > 0)) continue;
      const used = which === 'bisque' ? pieces.filter((x) => !this.isSingle(x.piece, rules)) : pieces; // món nung một lần không có nung mộc
      if (!used.length) continue;
      const withDims = used.map((x) => ({ ...x, d: this.dims(x.piece) }));
      const missing = withDims.filter((x) => !x.d).map((x) => x.n);
      const ok = withDims.filter((x) => x.d);
      const warnLine = (x) => this.warnings(x.piece, rules, x.d);
      if (m === 'kiln-small' || m === 'kiln-large') {
        const k = m === 'kiln-small' ? 'Small' : 'Large';
        const price = rules[`kiln${k}Price`], off = selfLoad ? rules[`kiln${k}Self`] : 0;
        const [KL, KW, KH] = [rules[`kiln${k}L`], rules[`kiln${k}W`], rules[`kiln${k}H`]];
        const usedNums = used.map((x) => x.n); // món nung một lần không vào lò nung mộc
        const tooBig = ok.filter((x) => Math.max(x.d.L, x.d.W) > Math.max(KL, KW) || x.d.H > KH).map((x) => x.n);
        out.push({
          label: name, items: usedNums, whole: true, amount: price * (1 - off / 100),
          detail: `Whole ${k.toLowerCase()} kiln ${KL} × ${KW} × ${KH} cm · ${vnd(price)}${off ? ` − ${off}% self-loaded` : ''}`,
          hint: tooBig.length ? `Too big for this kiln: item ${tooBig.join(', ')}` : '',
        });
        continue;
      }
      if (missing.length) out.push({ label: name, detail: 'Rented kiln', amount: null, hint: 'Add the dimensions', items: missing, whole: true });
      if (m === 'shelf-same') {
        if (!ok.length) continue;
        const tallest = Math.max(...ok.map((x) => x.d.H));
        const row = this.shelfRow(tallest, rules);
        const area = ok.reduce((s, x) => s + x.d.L * x.d.W, 0);
        const per = rules.shelfL * rules.shelfW;
        const count = per > 0 ? Math.max(1, Math.ceil(area / per)) : 1;
        out.push(row
          ? { label: name, items: ok.map((x) => x.n), whole: true, amount: count * row.price, hint: ok.map(warnLine).find(Boolean) || '',
            detail: `${count} shel${count > 1 ? 'ves' : 'f'} × ${vnd(row.price)} · post ${row.post} cm for pieces up to ${row.maxH} cm (tallest ${r1(tallest)} cm) · base ${Math.round(area)} of ${Math.round(per)} cm² per shelf` }
          : { label: name, items: ok.map((x) => x.n), whole: true, amount: null, detail: `Tallest ${r1(tallest)} cm`, hint: `Taller than the shelf table (${rules.shelves.at(-1)?.maxH ?? 0} cm): choose Per piece or a whole kiln` });
        continue;
      }
      // Nung lẻ (piece) hoặc đủ vỉ cao không đều (shelf-mixed: hệ số shelfFactor).
      const coef = m === 'shelf-mixed' ? rules.shelfFactor : rules[which];
      const small = ok.filter((x) => this.isSmall(x.d, rules));
      const bulk = m === 'piece' && small.length >= rules.bulkMin && rules.bulkMin > 0;
      for (const x of ok) {
        if (bulk && small.includes(x)) continue;
        const q = this.quote(x.piece, which, rules, coef);
        out.push({ label: name, detail: q.how, amount: q.amount, hint: [note, q.warn].filter(Boolean).join(' · '), items: [x.n] });
      }
      if (bulk) {
        const ns = small.map((x) => x.n);
        if (small.length <= rules.bulkMax) {
          const f = this.finish(small.length * rules.bulkPrice, `${small.length} small pieces × ${vnd(rules.bulkPrice)}`, rules);
          out.push({ label: name, detail: f.how, amount: f.amount, hint: note, items: ns, whole: true });
        } else {
          const row = rules.shelves[0];
          out.push({ label: name, items: ns, whole: true, amount: (row?.price || 0) + rules.bulkSurcharge, hint: note,
            detail: `${small.length} small pieces: shelf with ${row?.post ?? 0} cm posts ${vnd(row?.price || 0)} + ${vnd(rules.bulkSurcharge)}` });
        }
      }
    }
    return out;
  },
};
