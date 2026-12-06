// Xuất, nhập và mẫu Excel cho My Pieces, Glazes (Individual), Clays, Test Tiles (2026-12-05).
// Nhập luôn TẠO MỚI, không bao giờ ghi đè dữ liệu có sẵn. Mỗi dòng có kết quả riêng (thành công hoặc lỗi kèm lý do).
// plan(sheets, ctx) → { items, problems }: items là các dòng đã kiểm, mỗi dòng có error (rỗng nếu hợp lệ) và run(state) để ghi.
import { Store } from '../core/store.js?v=765953df5a';
import { Records } from './records.js?v=765953df5a';
import { Library } from './library.js?v=765953df5a';
import {
  CONES, FORMING_METHODS, KILN_TYPES, FIRING_TYPES, CLAY_TYPES, GLAZE_LOCATIONS, GLAZE_METHODS, TIMED_METHODS, COATED_METHODS, RECIPE_UNITS,
} from './constants.js?v=765953df5a';

const MAX_ROWS = 2000;
const norm = (s) => String(s ?? '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const isBlank = (v) => v === '' || v === null || v === undefined || (typeof v === 'string' && !v.trim());
const col = (key, label, o = {}) => ({ key, label, type: 'text', ...o });
const head = (c) => ({ v: c.label + (c.req ? '*' : ''), s: 'head' });
const round = (n, d) => { const k = 10 ** d; return Math.round(n * k) / k; };
const pad2 = (n) => String(n).padStart(2, '0');
const dayText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };

// ---------- Đổi giá trị ô theo kiểu cột ----------
function fixCone(s) {
  const raw = String(s).trim().replace(/^cone\s*/i, '');
  const hit = CONES.find((c) => c.toLowerCase() === `cone ${raw}`.toLowerCase());
  if (!hit) throw new Error(`"${s}" không phải cone hợp lệ (ví dụ Cone 6, Cone 06)`);
  return hit;
}
function fixDate(v) {
  let y, m, d;
  if (typeof v === 'number') {
    const t = new Date(Math.round((v - 25569) * 86400000)); // số ngày của Excel, gốc 1899-12-30
    y = t.getUTCFullYear(); m = t.getUTCMonth() + 1; d = t.getUTCDate();
  } else {
    const s = String(v).trim();
    let k = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
    if (k) { y = +k[1]; m = +k[2]; d = +k[3]; } else if ((k = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) { d = +k[1]; m = +k[2]; y = +k[3]; }
  }
  const t = new Date(y, (m || 1) - 1, d || 1, 12);
  if (!y || t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d) throw new Error(`"${v}" không phải ngày hợp lệ (dùng YYYY-MM-DD)`);
  return t.toISOString();
}
/** Chuỗi số phải là kiểu 12 hoặc 12,5 hoặc 12.5. Dấu nghìn (1,000 hoặc 1.000) và dạng 1e3, 0x1A bị từ chối vì dễ lệch 1000 lần. */
function strictNumber(s, what) {
  if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) throw new Error(`${what} không rõ dấu phân cách (nghìn hay thập phân?). Hãy ghi 1500 hoặc 1.5`);
  if (!/^\d+([.,]\d+)?$/.test(s)) throw new Error(`${what} không phải số`);
}
function conv(c, raw) {
  if (isBlank(raw)) { if (c.req) throw new Error(`Thiếu "${c.label}"`); return null; }
  const v = typeof raw === 'string' ? raw.trim() : raw;
  switch (c.type) {
    case 'num': case 'int': {
      if (typeof v === 'string') strictNumber(v, `"${c.label}" = "${v}"`);
      const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0) throw new Error(`"${c.label}" phải là số không âm (đang là "${v}")`);
      if (c.type === 'int' && !Number.isInteger(n)) throw new Error(`"${c.label}" phải là số nguyên (đang là "${v}")`);
      if (c.max !== undefined && n > c.max) throw new Error(`"${c.label}" tối đa ${c.max}`);
      if (c.min !== undefined && n < c.min) throw new Error(`"${c.label}" tối thiểu ${c.min}`);
      return n;
    }
    case 'bool': {
      const s = norm(v);
      if (['yes', 'y', 'true', '1', 'có', 'co', 'x'].includes(s)) return true;
      if (['no', 'n', 'false', '0', 'không', 'khong'].includes(s)) return false;
      throw new Error(`"${c.label}" chỉ nhận Yes hoặc No (đang là "${v}")`);
    }
    case 'date': return fixDate(v);
    case 'cone': return fixCone(v);
    case 'enum': {
      const hit = c.options.find((o) => (o.match || [o.value]).some((m) => norm(m) === norm(v)));
      if (!hit) throw new Error(`"${c.label}" = "${v}" không có trong danh sách (${c.options.map((o) => o.value).join(', ')})`);
      return hit.value;
    }
    default: return String(v);
  }
}
const opts = (list) => list.map((value) => ({ value }));
const dropdownOf = (c) => (c.type === 'cone' ? CONES : c.type === 'bool' ? ['Yes', 'No'] : c.type === 'enum' ? c.options.map((o) => o.value) : null);

// ---------- Đọc sheet ----------
function readRows(sheets, def, problems, required = false) {
  const sh = sheets.find((s) => norm(s.name) === norm(def.name));
  if (!sh) { if (required) problems.push(`Không thấy sheet "${def.name}".`); return null; }
  const header = sh.rows[0] || [];
  const idx = {};
  for (const c of def.cols) idx[c.key] = header.findIndex((h) => norm(h) === norm(c.label));
  const lost = def.cols.filter((c) => c.req && idx[c.key] < 0);
  if (lost.length) { problems.push(`Sheet "${def.name}" thiếu cột: ${lost.map((c) => c.label).join(', ')}.`); return []; }
  // Tiêu đề lặp thì không biết cột nào đúng; cột lớp men / nguyên liệu phải đủ bộ (thiếu Method k thì lớp k sẽ bị đoán sai).
  const dup = def.cols.filter((c) => header.filter((h) => norm(h) === norm(c.label)).length > 1);
  const groups = {};
  for (const c of def.cols) { const m = /^(g|m|l|t|mat|amt)(\d+)$/.exec(c.key); if (m) (groups[(m[1] === 'mat' || m[1] === 'amt' ? 'M' : 'L') + m[2]] ||= []).push(c); }
  const broken = Object.values(groups).filter((g) => g.some((c) => idx[c.key] >= 0) && g.some((c) => idx[c.key] < 0));
  if (dup.length || broken.length) {
    if (dup.length) problems.push(`Sheet "${def.name}" có tiêu đề bị lặp: ${dup.map((c) => c.label).join(', ')}.`);
    for (const g of broken) problems.push(`Sheet "${def.name}" thiếu cột: ${g.filter((c) => idx[c.key] < 0).map((c) => c.label).join(', ')} (phải đủ bộ cột của lớp đó).`);
    return [];
  }
  const out = [];
  let over = false;
  for (let r = 1; r < sh.rows.length; r++) {
    const row = sh.rows[r];
    if (row.every(isBlank)) continue;
    const first = row.find((v) => !isBlank(v));
    if (typeof first === 'string' && def.cols[0].example !== undefined && first.trim() === `#${def.cols[0].example}`) continue; // dòng ví dụ của file mẫu
    if (out.length >= MAX_ROWS) { over = true; break; }
    const raw = {};
    for (const c of def.cols) raw[c.key] = idx[c.key] >= 0 ? row[idx[c.key]] : '';
    out.push({ line: r + 1, raw });
  }
  if (over) problems.push(`Sheet "${def.name}" có hơn ${MAX_ROWS} dòng, chỉ đọc ${MAX_ROWS} dòng đầu.`);
  return out;
}

/** Kiểm từng ô của một dòng; gom mọi lỗi vào một chuỗi. */
function parse(def, raw) {
  const v = {}, errs = [];
  for (const c of def.cols) { try { v[c.key] = conv(c, raw[c.key]); } catch (e) { errs.push(e.message); } }
  return { v, error: errs.join('; ') };
}
const newItem = (sheet, line, label, error = '') => ({ sheet, line, label: label || `(dòng ${line})`, error, note: '', deps: [], created: [], run: async () => {} });
/** Ghi một bản ghi và nhớ lại để hoàn tác nếu dòng này lỗi giữa chừng. */
const mk = async (it, table, row) => { await Store.save(table, row); it.created.push([table, row.id]); };
/** Dòng cha lỗi thì dòng con cũng lỗi ngay từ bảng xem trước, để số "Add N" đúng. Cha đứng trước con trong danh sách. */
const propagate = (items) => {
  for (const it of items) {
    const bad = it.deps.find((d) => d.error);
    if (bad && !it.error) it.error = `Dòng cha lỗi, nên không thêm (${bad.sheet}, dòng ${bad.line})`;
  }
  return items;
};
const addErr = (it, msg) => { it.error = it.error ? `${it.error}; ${msg}` : msg; };
const addNote = (it, msg) => { it.note = it.note ? `${it.note}; ${msg}` : msg; };

/** Chạy lần lượt: lỗi từ lúc kiểm thì không ghi; dòng cha lỗi thì dòng con không ghi; lỗi khi ghi thì báo lý do. */
export async function runPlan(items, onProgress) {
  const state = { made: new Map() };
  /** Xóa mềm các bản ghi đã tạo dở; trả về số bản ghi KHÔNG xóa được. */
  const undo = async (it) => {
    let left = 0;
    for (const [t, id] of [...it.created].reverse()) { try { await Store.remove(t, id); } catch { left++; } }
    return left;
  };
  let done = 0;
  for (const it of items) {
    if (it.result === 'ok') { onProgress?.(++done, items.length); continue; } // đã ghi rồi thì không ghi lại
    it.result = 'fail';
    if (it.error) it.reason = it.error;
    else {
      const bad = it.deps.find((d) => d.result !== 'ok');
      if (bad) it.reason = `Dòng cha lỗi, nên không thêm (${bad.sheet}, dòng ${bad.line})`;
      else {
        try { await it.run(state); it.result = 'ok'; it.reason = it.note; } catch (e) {
          const left = await undo(it);
          it.reason = `Lỗi khi ghi: ${e.message || e}${it.created.length ? (left ? ` (KHÔNG hoàn tác hết được: còn ${left} bản ghi dở trong thư viện, hãy kiểm tra và xóa tay)` : ' (đã hoàn tác phần đã tạo)') : ''}`;
        }
      }
    }
    onProgress?.(++done, items.length);
  }
  return items;
}

// ---------- Tra men ----------
function glazeFinder(glazes) {
  const byCode = new Map(), byName = new Map();
  for (const g of glazes) {
    if (g.code) { const k = norm(g.code); byCode.set(k, [...(byCode.get(k) || []), g]); }
    const n = norm(g.name); byName.set(n, [...(byName.get(n) || []), g]);
  }
  /** Ô Glaze ghi tên men hoặc mã (Code) của men. Mã duy nhất thì khớp mã, nếu không thì khớp tên. */
  return (text) => {
    const t = norm(text), c = byCode.get(t) || [], l = byName.get(t) || [];
    if (c.length === 1 && l.length === 1 && c[0] !== l[0]) return { err: `"${text}" vừa là mã của một men, vừa là tên của men khác, hãy đổi tên hoặc mã trong thư viện` };
    if (c.length === 1) return { g: c[0] };
    if (l.length === 1) return { g: l[0] };
    if (l.length > 1) return { err: `có ${l.length} men trùng tên "${text}", hãy ghi mã Code của men` };
    if (c.length > 1) return { err: `có ${c.length} men cùng mã "${text}", hãy ghi tên men` };
    return { err: `không có men "${text}" trong thư viện Glazes` };
  };
}

// ---------- Lớp men viết ngang trên cùng dòng ----------
const LAYERS = 4;
const nth = (i, list) => list[i];
const layerCols = (n) => Array.from({ length: n }, (_, i) => {
  const k = i + 1, first = i === 0;
  return [
    col(`g${k}`, `Glaze ${k}`, { list: 'glaze', hint: first ? 'Tên men (hoặc mã Code) đã có trong thư viện Glazes. Lớp 1 là lớp đầu tiên, rồi đến lớp 2, 3...' : '', example: nth(i, ['Celadon', 'Tenmoku']) }),
    col(`m${k}`, `Method ${k}`, { type: 'enum', options: opts(GLAZE_METHODS), hint: first ? 'Mặc định Brush' : '', example: nth(i, ['Dip', 'Brush']) }),
    col(`l${k}`, `Location ${k}`, { type: 'enum', options: opts(GLAZE_LOCATIONS), hint: first ? 'Mặc định All Over' : '', example: nth(i, ['Inside', 'All Over']) }),
    col(`t${k}`, `Seconds or Coats ${k}`, { type: 'num', hint: first ? 'Dip, Pour: số giây nhúng. Phương pháp khác: số lớp phủ (coats), mặc định 1' : '', example: nth(i, [5, 2]) }),
  ];
}).flat();

/** Số lớp men có trong tiêu đề của file (Glaze 1, Glaze 2...), tối thiểu `min`. */
function countIn(sheets, names, re, min) {
  let n = min;
  for (const name of [].concat(names)) {
    const sh = sheets.find((s) => norm(s.name) === norm(name));
    for (const h of sh?.rows[0] || []) { const m = re.exec(norm(h)); if (m) n = Math.max(n, Math.min(Number(m[1]), 40)); }
  }
  return n;
}
const layerCount = (sheets, names) => countIn(sheets, names, /^glaze (\d+)$/, LAYERS);

/** Gom các lớp men của một dòng. Lớp nào lỗi thì cả dòng lỗi (không thêm thiếu lớp). */
function layersFrom(v, n, find, it) {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const g = v[`g${k}`], m = v[`m${k}`], l = v[`l${k}`], t = v[`t${k}`];
    if ([g, m, l, t].every((x) => x === null || x === undefined)) continue;
    if (g === null || g === undefined) { addErr(it, `Lớp ${k}: có thông tin nhưng thiếu Glaze ${k}`); continue; }
    const r = find(g);
    if (r.err) { addErr(it, `Lớp ${k}: ${r.err}`); continue; }
    const method = m || 'Brush', timed = TIMED_METHODS.includes(method);
    if (!timed && t != null && (!Number.isInteger(t) || t < 1 || t > 20)) { addErr(it, `Lớp ${k}: Seconds or Coats ${k} là số lớp phủ nên phải nguyên từ 1 đến 20 (đang là ${t})`); continue; }
    if (timed && t == null) addNote(it, `Lớp ${k}: ${method} chưa có số giây, ghi 0 giây`);
    out.push({
      glaze_id: r.g.id, glaze_name: r.g.name || '', brand: r.g.brand || '', method, location: l || 'All Over',
      dip_time_seconds: timed ? t || 0 : 0, coats: timed ? 1 : t || 1, notes: '',
    });
  }
  return out;
}

/** Ô Glaze khi xuất: tên men; tên trùng thì dùng mã Code để nhập lại không nhầm. */
function glazeLabeler(glazes) {
  const count = new Map();
  for (const g of glazes) count.set(norm(g.name), (count.get(norm(g.name)) || 0) + 1);
  const byId = new Map(glazes.map((g) => [g.id, g]));
  const codeOwner = new Map(glazes.filter((g) => g.code).map((g) => [norm(g.code), g.id]));
  return (id) => {
    const g = byId.get(id);
    if (!g) return '';
    const clash = count.get(norm(g.name)) > 1 || (codeOwner.has(norm(g.name)) && codeOwner.get(norm(g.name)) !== g.id);
    return clash && g.code ? g.code : g.name;
  };
}
/** Các lớp men đã có → các ô ngang: Glaze, Method, Location, Seconds or Coats cho từng lớp. */
function layerCells(apps, n, label) {
  const sorted = (apps || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).filter((a) => label(a.glaze_id)), cells = []; // men đã xóa khỏi thư viện thì bỏ lớp đó
  for (let i = 0; i < n; i++) {
    const a = sorted[i];
    cells.push(a ? label(a.glaze_id) : '', a?.method || '', a?.glaze_location || a?.location || '',
      a ? (TIMED_METHODS.includes(a.method) ? orBlank(a.dip_time_seconds ?? a.dip) : a.coats ?? '') : '');
  }
  return cells;
}
const maxLen = (lists, min) => Math.min(40, Math.max(min, ...lists.map((l) => l.length)));

// =====================================================================
// MY PIECES
// =====================================================================
function pieceDefs(ctx, n = LAYERS) {
  const stages = ctx.stages.map((s) => ({ value: s.base_name, match: [s.base_name, s.display_name] }));
  const common = (hasQty) => [
    col('form', 'Form', { hint: 'Ví dụ Mug, Bowl, Vase (tự do)', example: hasQty ? 'Bowl' : 'Mug' }),
    col('clay', 'Clay Body', { list: 'clay', hint: 'Tên đất, chọn trong danh sách hoặc gõ tên đất mới', example: 'Stoneware B-Mix' }),
    col('method', 'Forming Method', { type: 'enum', options: opts(FORMING_METHODS), hint: 'Mặc định Wheel Thrown', example: 'Wheel Thrown' }),
    ...(hasQty ? [col('qty', 'Quantity', { type: 'int', min: 1, max: 200, hint: 'Số món trong collection, mặc định 1', example: 4 })] : []),
    col('stage', 'Stage', { type: 'enum', options: stages, hint: 'Giai đoạn hiện tại, mặc định Project', example: 'Project' }),
    col('location', 'Location', { hint: 'Vị trí hiện tại (kệ, lò...)', example: 'Shelf A' }),
    col('cone', 'Firing Cone', { type: 'cone', hint: 'Ví dụ Cone 6', example: 'Cone 6' }),
    col('kiln', 'Kiln Type', { type: 'enum', options: opts(KILN_TYPES), example: 'Electric' }),
  ];
  return {
    pieces: {
      name: 'Pieces',
      cols: [
        col('name', 'Name', { req: true, example: 'Mug xanh' }),
        ...common(false),
        col('kg', 'Weight (kg)', { type: 'num', example: 0.35 }),
        col('l', 'Length (cm)', { type: 'num', example: 9 }), col('w', 'Width (cm)', { type: 'num', example: 9 }), col('h', 'Height (cm)', { type: 'num', example: 10 }),
        col('customer', 'Customer'), col('order', 'Order No'),
        col('price', 'Sale Price', { type: 'num', hint: 'Giá bán, số' }),
        col('notes', 'Notes'),
        ...layerCols(n),
      ],
    },
    collections: {
      name: 'Collections',
      cols: [
        col('code', 'Code', { hint: 'Mã do cậu tự đặt (C1, C2...), chỉ cần khi dùng sheet Items. Không lưu vào app', example: 'C1' }),
        col('name', 'Name', { req: true, example: 'Bộ chén cơm' }),
        ...common(true),
        col('kg', 'Weight (kg)', { type: 'num', hint: 'Cân nặng mỗi món, dùng chung cho cả bộ (chỉnh riêng từng món ở sheet Items)' }),
        col('l', 'Length (cm)', { type: 'num' }), col('w', 'Width (cm)', { type: 'num' }), col('h', 'Height (cm)', { type: 'num' }),
        col('notes', 'Notes'),
        ...layerCols(n),
      ],
    },
    items: {
      name: 'Items',
      cols: [
        col('parent', 'Collection Code', { req: true, hint: 'Mã cha: trùng cột Code ở sheet Collections', example: 'C1' }),
        col('no', 'Item #', { req: true, type: 'int', min: 1, hint: 'Số thứ tự món trong collection (1 đến Quantity)', example: 1 }),
        col('kg', 'Weight (kg)', { type: 'num' }), col('l', 'Length (cm)', { type: 'num' }), col('w', 'Width (cm)', { type: 'num' }), col('h', 'Height (cm)', { type: 'num' }),
        col('notes', 'Notes'),
      ],
    },
  };
}

async function loadBase() {
  const [stages, glazes, clays] = await Promise.all([Library.stages(), Store.list('glazes'), Store.list('clays')]);
  return { stages, glazes, clays };
}

const kgOf = (r) => {
  if (r.weight_unit === 'lb') return round((r.weight_pounds || 0) * 0.45359237 + (r.weight_ounces || 0) * 0.0283495, 3);
  return r.weight_kg || 0;
};
const cmOf = (v, unit) => (unit === 'in' ? round((v || 0) * 2.54, 1) : v || 0);
const orBlank = (n) => (n ? n : '');
const latestEntry = (list) => (list || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0] || {};

async function exportPieces(ctx) {
  const d = await Store.load('projects', 'collections', 'collection_items', 'stage_entries', 'glaze_applications');
  if (ctx.only) { d.projects = d.projects.filter((p) => ctx.only.has(p.id)); d.collections = d.collections.filter((c) => ctx.only.has(c.id)); }
  const label = glazeLabeler(ctx.glazes);
  const by = (list, key) => list.reduce((m, r) => (r[key] ? m.set(r[key], [...(m.get(r[key]) || []), r]) : m), new Map());
  const entP = by(d.stage_entries, 'project_id'), entC = by(d.stage_entries, 'collection_id');
  const appP = by(d.glaze_applications, 'project_id'), appC = by(d.glaze_applications.filter((a) => !a.collection_item_id), 'collection_id');
  const n = maxLen([...appP.values(), ...appC.values()], LAYERS), defs = pieceDefs(ctx, n);
  const pieces = [], colls = [], items = [];
  d.projects.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).forEach((p) => {
    const e = latestEntry(entP.get(p.id));
    pieces.push([p.name, p.form, p.clay_body, p.forming_method, e.stage || '', e.location || p.location, e.firing_cone || '', e.kiln_type || '', orBlank(kgOf(p)),
      orBlank(cmOf(p.dim_length, p.dim_unit)), orBlank(cmOf(p.dim_width, p.dim_unit)), orBlank(cmOf(p.dim_height, p.dim_unit)), p.customer_tag, p.order_number, p.sale_price ?? '', p.notes,
      ...layerCells(appP.get(p.id), n, label)]);
  });
  d.collections.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).forEach((c, i) => {
    const code = `C${i + 1}`, e = latestEntry(entC.get(c.id));
    colls.push([code, c.name, c.form, c.clay_body, c.forming_method, c.quantity, e.stage || '', e.location || c.location, e.firing_cone || '', e.kiln_type || '',
      c.all_weights_same !== false ? orBlank(kgOf(c)) : '', ...(c.all_dimensions_same !== false ? [c.dim_length, c.dim_width, c.dim_height].map((x) => orBlank(cmOf(x, c.dim_unit))) : ['', '', '']),
      c.notes, ...layerCells(appC.get(c.id), n, label)]);
    d.collection_items.filter((x) => x.collection_id === c.id).sort((a, b) => a.item_index - b.item_index).forEach((it) => {
      const kg = it.weight_kg ?? (it.weight_pounds != null ? kgOf({ weight_unit: 'lb', weight_pounds: it.weight_pounds, weight_ounces: it.weight_ounces }) : 0);
      items.push([code, it.item_index + 1, orBlank(kg), orBlank(cmOf(it.dim_length, c.dim_unit)), orBlank(cmOf(it.dim_width, c.dim_unit)), orBlank(cmOf(it.dim_height, c.dim_unit)), it.notes]);
    });
  });
  return [dataSheet(defs.pieces, pieces, false, ctx.listRefs), dataSheet(defs.collections, colls, false, ctx.listRefs), dataSheet(defs.items, items)];
}

/** Ghi các lớp men của một món hoặc collection (key: 'project_id' hoặc 'collection_id'). */
async function saveLayers(it, key, id, layers) {
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    await mk(it, 'glaze_applications', Records.glazeApplication({
      [key]: id, glaze_id: l.glaze_id, sequence: i + 1, glaze_location: l.location, method: l.method, dip_time_seconds: l.dip_time_seconds, coats: l.coats, notes: l.notes,
    }));
  }
}

function planPieces(sheets, ctx) {
  const problems = [], items = [], n = layerCount(sheets, ['Pieces', 'Collections']), defs = pieceDefs(ctx, n);
  const P = readRows(sheets, defs.pieces, problems), C = readRows(sheets, defs.collections, problems), I = readRows(sheets, defs.items, problems);
  if (!P && !C && !I) problems.push('Không thấy sheet nào của mẫu My Pieces (Pieces, Collections, Items).');
  const find = glazeFinder(ctx.glazes), clayNames = new Set(ctx.clays.map((c) => norm(c.name)));
  const defStage = (ctx.stages.find((s) => s.base_name === 'Project') || ctx.stages.find((s) => s.is_visible !== false))?.base_name || 'Project';
  const codes = new Map(); // mã collection (chữ thường) → dòng
  const clayNote = (it, v) => { if (v.clay && !clayNames.has(norm(v.clay))) addNote(it, `Đất "${v.clay}" chưa có trong Clays`); };

  for (const r of P || []) {
    const { v, error } = parse(defs.pieces, r.raw), it = newItem('Pieces', r.line, v.name, error);
    clayNote(it, v);
    const layers = layersFrom(v, n, find, it);
    it.run = async () => {
      const p = Records.project({
        name: v.name, form: v.form || '', clay_body: v.clay || '', forming_method: v.method || 'Wheel Thrown', location: v.location || '', notes: v.notes || '',
        cone_temp: v.cone || '', weight_kg: v.kg || 0, weight_unit: 'kg', dim_length: v.l || 0, dim_width: v.w || 0, dim_height: v.h || 0, dim_unit: 'cm',
        customer_tag: v.customer || '', order_number: v.order || '', sale_price: v.price ?? null,
      });
      await mk(it, 'projects', p);
      await mk(it, 'stage_entries', Records.stageEntry({ project_id: p.id, stage: v.stage || defStage, location: v.location || '', firing_cone: v.cone || '', kiln_type: v.kiln || '' }));
      await saveLayers(it, 'project_id', p.id, layers);
    };
    items.push(it);
  }
  for (const r of C || []) {
    const { v, error } = parse(defs.collections, r.raw), it = newItem('Collections', r.line, v.name, error);
    it.qty = v.qty || 1; it.itemNos = new Set(); it.collection = true;
    if (!isBlank(v.code)) {
      const old = codes.get(norm(v.code));
      if (old) addErr(it, `Mã "${v.code}" trùng với dòng ${old.line} của sheet Collections`); else codes.set(norm(v.code), it);
    }
    clayNote(it, v);
    const layers = layersFrom(v, n, find, it);
    it.run = async (st) => {
      const stage = v.stage || defStage;
      const c = Records.collection({
        name: v.name, form: v.form || '', clay_body: v.clay || '', forming_method: v.method || 'Wheel Thrown', quantity: it.qty, location: v.location || '',
        notes: v.notes || '', cone_temp: v.cone || '', weight_kg: v.kg || 0, weight_unit: 'kg', dim_length: v.l || 0, dim_width: v.w || 0, dim_height: v.h || 0, dim_unit: 'cm',
      });
      await mk(it, 'collections', c);
      const made = { id: c.id, col: c, items: [] };
      for (let i = 0; i < it.qty; i++) {
        const row = Records.collectionItem({ collection_id: c.id, item_index: i, stage });
        await mk(it, 'collection_items', row);
        made.items.push(row);
      }
      await mk(it, 'stage_entries', Records.stageEntry({ collection_id: c.id, stage, location: v.location || '', firing_cone: v.cone || '', kiln_type: v.kiln || '' }));
      await saveLayers(it, 'collection_id', c.id, layers);
      st.made.set(it, made);
    };
    items.push(it);
  }
  for (const r of I || []) {
    const { v, error } = parse(defs.items, r.raw), it = newItem('Items', r.line, `${v.parent || '?'} #${v.no ?? '?'}`, error);
    let par = null;
    if (!isBlank(r.raw.parent)) {
      par = codes.get(norm(v.parent)) || null;
      if (!par) addErr(it, `Mã cha "${v.parent}" không tồn tại trong sheet Collections`);
      else it.deps.push(par);
    }
    if (par && v.no) {
      if (v.no > par.qty) addErr(it, `Item # ${v.no} vượt Quantity (${par.qty}) của collection "${v.parent}"`);
      else if (par.itemNos.has(v.no)) addErr(it, `Item # ${v.no} của "${v.parent}" bị lặp`);
      else if (!it.error) par.itemNos.add(v.no);
    }
    it.run = async (st) => {
      const made = st.made.get(par), row = made.items[v.no - 1];
      if (v.kg != null) { row.weight_kg = v.kg; made.col.all_weights_same = false; }
      if (v.l != null) { row.dim_length = v.l; made.col.all_dimensions_same = false; }
      if (v.w != null) { row.dim_width = v.w; made.col.all_dimensions_same = false; }
      if (v.h != null) { row.dim_height = v.h; made.col.all_dimensions_same = false; }
      if (v.notes) row.notes = v.notes;
      await Store.save('collection_items', row);
      await Store.save('collections', made.col);
    };
    items.push(it);
  }
  return { items: propagate(items), problems };
}

// =====================================================================
// GLAZES (Individual)
// =====================================================================
const RECIPE_N = 12;
const glazeDefs = (ctx, n = RECIPE_N) => ({
  glazes: {
    name: 'Glazes',
    cols: [
      col('code', 'Code', { hint: 'Mã men (lưu vào app)', example: 'CL-01' }),
      col('name', 'Name', { req: true, example: 'Celadon' }),
      col('brand', 'Brand', { example: 'Mayco' }),
      col('cone', 'Cone', { type: 'cone', hint: 'Mặc định Cone 6', example: 'Cone 6' }),
      col('range', 'Firing Range', { hint: 'Ví dụ Cone 5-6' }),
      col('food', 'Food Safe', { type: 'bool', hint: 'Yes hoặc No, mặc định No', example: 'Yes' }),
      col('tags', 'Tags', { hint: 'Cách nhau bằng dấu phẩy', example: 'green, glossy' }),
      col('notes', 'Notes'),
      ...Array.from({ length: n }, (_, i) => [
        col(`mat${i + 1}`, `Material ${i + 1}`, { hint: i === 0 ? 'Công thức: điền nguyên liệu 1, 2, 3... mỗi nguyên liệu một cặp Material và Amount' : '', example: ['Silica', 'Feldspar'][i] }),
        col(`amt${i + 1}`, `Amount ${i + 1}`, { hint: i === 0 ? 'Số (mặc định đơn vị g), hoặc số kèm đơn vị: 12.5 kg, 3 oz, 40 wt%' : '', example: [40, 30][i] }),
      ]).flat(),
    ],
  },
});

/** "40" hoặc 40 → { amount: 40, unit: 'g' }; "12.5 kg" → { 12.5, 'kg' }. */
function amountOf(raw) {
  if (typeof raw === 'number') {
    if (!(raw > 0)) throw new Error('phải lớn hơn 0');
    return { amount: raw, unit: 'g' };
  }
  const s = String(raw).trim();
  const m = /^(\S+?)\s*(g|kg|lb|oz|wt%|%)?$/i.exec(s);
  if (!m) throw new Error(`"${s}" không đọc được (ví dụ 40, 12.5 kg, 3 oz, 40 wt%)`);
  strictNumber(m[1], `"${s}"`);
  const amount = Number(m[1].replace(',', '.'));
  if (!(amount > 0)) throw new Error('phải lớn hơn 0');
  const unit = !m[2] ? 'g' : m[2] === '%' ? 'wt%' : m[2].toLowerCase();
  return { amount, unit };
}

async function exportGlazes(ctx) {
  if (ctx.only) ctx = { ...ctx, glazes: ctx.glazes.filter((g) => ctx.only.has(g.id)) };
  const comps = await Store.list('glaze_recipe_components');
  const byGlaze = comps.reduce((m, c) => m.set(c.glaze_id, [...(m.get(c.glaze_id) || []), c]), new Map());
  for (const l of byGlaze.values()) l.sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  const n = maxLen([...byGlaze.values()], RECIPE_N), defs = glazeDefs(ctx, n);
  const rows = ctx.glazes.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')).map((g) => {
    const cells = [];
    for (let i = 0; i < n; i++) {
      const c = (byGlaze.get(g.id) || [])[i];
      cells.push(c ? c.material_name : '', c ? (c.unit && c.unit !== 'g' ? `${c.amount} ${c.unit}` : c.amount) : '');
    }
    return [g.code || '', g.name, g.brand, g.cone_temp, g.firing_range, g.is_food_safe ? 'Yes' : 'No', g.tags_raw || '', g.notes, ...cells];
  });
  return [dataSheet(defs.glazes, rows)];
}

function planGlazes(sheets, ctx) {
  const problems = [], items = [], n = countIn(sheets, 'Glazes', /^material (\d+)$/, RECIPE_N), def = glazeDefs(ctx, n).glazes;
  const G = readRows(sheets, def, problems, true);
  const have = new Set(ctx.glazes.map((g) => norm(g.name))), haveCode = new Set(ctx.glazes.filter((g) => g.code).map((g) => norm(g.code)));
  const inFile = new Set();
  for (const r of G || []) {
    const { v, error } = parse(def, r.raw), it = newItem('Glazes', r.line, v.name, error);
    if (v.name && have.has(norm(v.name))) addNote(it, 'Đã có men cùng tên trong thư viện, vẫn thêm mới');
    if (v.code && haveCode.has(norm(v.code))) addNote(it, 'Đã có men cùng mã trong thư viện, vẫn thêm mới');
    if (v.name && inFile.has(norm(v.name))) addNote(it, 'Trùng tên với dòng khác trong file');
    if (v.name) inFile.add(norm(v.name));
    const recipe = [];
    for (let k = 1; k <= n; k++) {
      const mat = v[`mat${k}`], amt = v[`amt${k}`];
      if (mat == null && amt == null) continue;
      if (mat == null) { addErr(it, `Nguyên liệu ${k}: có Amount ${k} nhưng thiếu Material ${k}`); continue; }
      if (amt == null) { addErr(it, `Nguyên liệu ${k}: thiếu Amount ${k}`); continue; }
      try { recipe.push({ material: mat, ...amountOf(amt) }); } catch (e) { addErr(it, `Amount ${k}: ${e.message}`); }
    }
    it.run = async () => {
      const g = Records.glaze({
        name: v.name, brand: v.brand || '', code: v.code || null, cone_temp: v.cone || 'Cone 6', firing_range: v.range || '',
        is_food_safe: v.food === true, tags_raw: v.tags || null, notes: v.notes || '',
      });
      await mk(it, 'glazes', g);
      for (let i = 0; i < recipe.length; i++) {
        await mk(it, 'glaze_recipe_components', Records.recipeComponent({ glaze_id: g.id, material_name: recipe[i].material, amount: recipe[i].amount, unit: recipe[i].unit, sequence: i + 1 }));
      }
    };
    items.push(it);
  }
  return { items: propagate(items), problems };
}

// =====================================================================
// CLAYS
// =====================================================================
const clayDefs = () => ({
  clays: {
    name: 'Clays',
    cols: [
      col('name', 'Name', { req: true, example: 'Stoneware B-Mix' }),
      col('brand', 'Brand', { example: 'Laguna' }),
      col('type', 'Clay Type', { type: 'enum', options: opts(CLAY_TYPES), hint: 'Mặc định Stoneware', example: 'Stoneware' }),
      col('cone', 'Cone', { type: 'cone', hint: 'Mặc định Cone 6', example: 'Cone 6' }),
      col('range', 'Firing Range', { hint: 'Ví dụ Cone 5-6' }),
      col('wet', 'Color Wet'), col('fired', 'Color Fired'),
      col('shrink', 'Shrinkage', { hint: 'Ví dụ 12%' }),
      col('food', 'Food Safe', { type: 'bool', hint: 'Yes hoặc No, mặc định Yes' }),
      col('notes', 'Notes'),
    ],
  },
});

async function exportClays(ctx) {
  if (ctx.only) ctx = { ...ctx, clays: ctx.clays.filter((c) => ctx.only.has(c.id)) };
  const rows = ctx.clays.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')).map((c) => [c.name, c.brand, c.clay_type, c.cone_temp, c.firing_range, c.color_wet, c.color_fired, c.shrinkage, c.is_food_safe ? 'Yes' : 'No', c.notes]);
  return [dataSheet(clayDefs().clays, rows)];
}

function planClays(sheets, ctx) {
  const problems = [], items = [], def = clayDefs().clays, have = new Set(ctx.clays.map((c) => norm(c.name))), inFile = new Set();
  const C = readRows(sheets, def, problems, true);
  for (const r of C || []) {
    const { v, error } = parse(def, r.raw), it = newItem('Clays', r.line, v.name, error);
    if (v.name && have.has(norm(v.name))) addNote(it, 'Đã có đất cùng tên trong thư viện, vẫn thêm mới');
    if (v.name && inFile.has(norm(v.name))) addNote(it, 'Trùng tên với dòng khác trong file');
    if (v.name) inFile.add(norm(v.name));
    it.run = async () => {
      await Store.save('clays', Records.clay({
        name: v.name, brand: v.brand || '', clay_type: v.type || 'Stoneware', cone_temp: v.cone || 'Cone 6', firing_range: v.range || '',
        color_wet: v.wet || '', color_fired: v.fired || '', shrinkage: v.shrink || '', is_food_safe: v.food !== false, notes: v.notes || '',
      }));
    };
    items.push(it);
  }
  return { items: propagate(items), problems };
}


// =====================================================================
// TEST TILES
// =====================================================================
const tileDefs = (ctx, n = LAYERS) => ({
  tiles: {
    name: 'Test Tiles',
    cols: [
      col('name', 'Name', { hint: 'Có thể để trống', example: 'Celadon on porcelain' }),
      col('clay', 'Clay Body', { list: 'clay', example: 'Porcelain' }),
      col('cone', 'Cone', { type: 'cone', example: 'Cone 6' }),
      col('atm', 'Atmosphere', { type: 'enum', options: opts(FIRING_TYPES), example: 'Oxidation' }),
      col('rating', 'Rating', { type: 'int', min: 1, max: 5, hint: 'Từ 1 đến 5 sao' }),
      col('fav', 'Favorite', { type: 'bool', hint: 'Yes hoặc No' }),
      col('date', 'Tested Date', { type: 'date', hint: 'YYYY-MM-DD, mặc định hôm nay', example: '2026-12-05' }),
      col('notes', 'Notes'),
      ...layerCols(n),
    ],
  },
});

async function exportTiles(ctx) {
  const tiles = (await Store.list('test_tiles')).filter((t) => !ctx.only || ctx.only.has(t.id)).sort((a, b) => new Date(a.tested_at) - new Date(b.tested_at));
  const label = glazeLabeler(ctx.glazes), layersOf = (t) => (Array.isArray(t.layers) ? t.layers : []);
  const n = maxLen(tiles.map(layersOf), LAYERS), def = tileDefs(ctx, n).tiles;
  const rows = tiles.map((t) => [t.name, t.clay_body, t.cone_temp, t.atmosphere, t.rating ?? '', t.is_favorite ? 'Yes' : 'No', dayText(t.tested_at), t.notes, ...layerCells(layersOf(t), n, label)]);
  return [dataSheet(def, rows, false, ctx.listRefs)];
}

function planTiles(sheets, ctx) {
  const problems = [], items = [], n = layerCount(sheets, 'Test Tiles'), def = tileDefs(ctx, n).tiles;
  const T = readRows(sheets, def, problems, true), find = glazeFinder(ctx.glazes);
  for (const r of T || []) {
    const { v, error } = parse(def, r.raw), it = newItem('Test Tiles', r.line, v.name, error);
    const layers = layersFrom(v, n, find, it);
    if (!layers.length && !it.error) addNote(it, 'Chưa có lớp men nào');
    it.run = async () => {
      await mk(it, 'test_tiles', Records.testTile({
        name: v.name || '', layers, clay_body: v.clay || '', cone_temp: v.cone || '', atmosphere: v.atm || '', rating: v.rating,
        is_favorite: v.fav === true, notes: v.notes || '', tested_at: v.date || undefined,
      }));
    };
    items.push(it);
  }
  return { items: propagate(items), problems };
}

// =====================================================================
// Bảng, mẫu, hướng dẫn
// =====================================================================
function dataSheet(def, rows, example, lists) {
  const body = rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : v)));
  if (example) body.unshift(def.cols.map((c, i) => ({ v: i === 0 && c.example !== undefined ? `#${c.example}` : c.example ?? '', s: 'hint' })));
  return {
    name: def.name, freezeHeader: true, textCols: def.cols.map((c, i) => (c.type === 'cone' || ['range', 'code', 'shrink'].includes(c.key) ? i : -1)).filter((i) => i >= 0), widths: def.cols.map((c) => Math.max(12, Math.min(34, c.label.length + 6))),
    dropdowns: def.cols.map((c, i) => (c.list && lists?.[c.list] ? { col: i, range: lists[c.list] } : { col: i, list: dropdownOf(c) })).filter((d) => d.range || d.list),
    rows: [def.cols.map(head), ...body],
  };
}
const typeText = (c) => ({
  num: 'Số', int: 'Số nguyên', bool: 'Yes hoặc No', date: 'Ngày YYYY-MM-DD', cone: `Cone: ${CONES.slice(0, 3).join(', ')}... ${CONES.at(-1)}`,
  enum: `Một trong: ${(c.options || []).map((o) => o.value).join(', ')}`, text: 'Chữ',
}[c.type]);

function guideSheet(domain, defs) {
  const rows = [
    [{ v: `Hướng dẫn nhập Excel: ${domain.title}`, s: 'head' }],
    ['1. Điền dữ liệu vào các sheet bên cạnh, mỗi dòng là một mục. Lưu lại thành .xlsx.'],
    ['2. Trong app, mở trang này, bấm nút Excel rồi chọn Import. App hiện bảng xem trước, cậu kiểm rồi mới bấm Add.'],
    ['3. Dòng 1 của mỗi sheet là tiêu đề, không đổi tên cột. Cột có dấu * là bắt buộc. Cột trống thì dùng giá trị mặc định.'],
    ['4. Dòng ví dụ có sẵn trong mẫu (ô đầu có dấu # phía trước) được app bỏ qua. Muốn dùng dòng đó thì sửa nội dung và xóa dấu #.'],
    ['5. Import luôn tạo mới, không bao giờ ghi đè dữ liệu đang có. Sau khi thêm có bảng kết quả từng dòng: thành công hoặc lỗi kèm lý do.'],
    ...domain.guide.map((g) => [g]),
    [''],
    ['Sheet', 'Cột', 'Bắt buộc', 'Giá trị hoặc ghi chú'].map((v) => ({ v, s: 'head' })),
  ];
  for (const d of Object.values(defs)) {
    for (const c of d.cols.filter((x) => !/^(g|m|l|t|mat|amt)([2-9]|\d\d)$/.test(x.key))) rows.push([d.name, c.label, c.req ? 'Có' : '', [typeText(c), c.hint].filter(Boolean).join('. ')]);
  }
  return { name: 'Hướng dẫn', widths: [22, 22, 10, 90], rows };
}


// ---------- Danh sách lĩnh vực ----------
export const DOMAINS = {
  pieces: {
    title: 'My Pieces', lists: true, file: 'mengooms-pieces', defs: pieceDefs, load: loadBase, export: exportPieces, plan: planPieces,
    guide: ['Sheet Pieces: mỗi dòng một món. Sheet Collections: mỗi dòng một bộ, app tự tạo đủ số món theo Quantity.',
      'Lớp men viết ngang trên cùng dòng: Glaze 1, Method 1, Location 1, Seconds or Coats 1, rồi lớp 2, 3, 4. Cần nhiều lớp hơn thì thêm cột Glaze 5... theo cùng kiểu. Men phải có sẵn trong thư viện Glazes (ghi tên men, hoặc mã Code khi có nhiều men trùng tên).',
      'Sheet Items (không bắt buộc): chỉnh cân nặng, kích thước, ghi chú từng món trong collection. Cột Collection Code phải trùng cột Code ở sheet Collections; không trùng thì dòng đó báo lỗi mã cha không tồn tại.',
      'Một dòng có lớp men lỗi thì cả dòng không được thêm, để khỏi thêm thiếu lớp. Tầng men theo từng món trong collection chưa hỗ trợ.',
      'Cột Glaze k và Clay Body có dropdown lấy từ sheet Lists (men và đất đang có trong kho lúc tải file). Men hoặc đất thêm sau đó chưa có trong danh sách thì tải lại mẫu, hoặc gõ tay đúng tên.',
      'Cân nặng tính bằng kg, kích thước bằng cm. Các chi tiết khác (hình học tính diện tích men, độ co, kích thước đo lúc ướt hay đã nung, ảnh) không nằm trong file Excel. Cột Cone và Code nên giữ định dạng Text để Excel không đổi 06 thành 6.',
      'Số ghi dạng chữ chỉ nhận 12, 12,5 hoặc 12.5. Dạng có dấu nghìn như 1,000 hoặc 1.000 bị từ chối vì dễ lệch 1000 lần.'],
  },
  glazes: {
    title: 'Glazes (Individual)', file: 'mengooms-glazes', defs: glazeDefs, load: loadBase, export: exportGlazes, plan: planGlazes,
    guide: ['Mỗi dòng một men. Công thức viết ngang trên cùng dòng: Material 1, Amount 1, Material 2, Amount 2... Cần nhiều nguyên liệu hơn thì thêm cột Material 13... theo cùng kiểu.',
      'Amount ghi số (mặc định đơn vị g) hoặc số kèm đơn vị: 12.5 kg, 3 oz, 40 wt%. Đơn vị nhận: g, kg, lb, oz, wt%.',
      'Ảnh và nhà cung cấp của men không nằm trong file Excel.'],
  },
  clays: {
    title: 'Clays', file: 'mengooms-clays', defs: clayDefs, load: loadBase, export: exportClays, plan: planClays,
    guide: ['Ảnh và bảng nhà cung cấp của đất không nằm trong file Excel.'],
  },
  tiles: {
    title: 'Test Tiles', lists: true, file: 'mengooms-test-tiles', defs: tileDefs, load: loadBase, export: exportTiles, plan: planTiles,
    guide: ['Mỗi dòng một test tile. Lớp men viết ngang trên cùng dòng: Glaze 1, Method 1, Location 1, Seconds or Coats 1, rồi lớp 2, 3, 4. Cần nhiều lớp hơn thì thêm cột Glaze 5... theo cùng kiểu.',
      'Men phải có sẵn trong thư viện Glazes (ghi tên men, hoặc mã Code khi có nhiều men trùng tên; men trùng tên mà chưa có Code thì nên đặt Code trong thư viện trước). Lớp men lỗi thì cả dòng không được thêm, để khỏi thiếu lớp.',
      'Cột Glaze k và Clay Body có dropdown lấy từ sheet Lists (men và đất đang có trong kho lúc tải file). Men thêm sau đó thì tải lại mẫu, hoặc gõ tay đúng tên.',
      'Ảnh của test tile không nằm trong file Excel.'],
  },
};

/** Các sheet của file xuất (dữ liệu hiện có) hoặc file mẫu (tiêu đề + dòng ví dụ + hướng dẫn). */
/** Sheet "Lists": tên men và tên đất đang có trong kho, để các cột Glaze k và Clay Body có dropdown. Chỉ cho trang có các cột đó. */
function listsSheet(ctx) {
  const label = glazeLabeler(ctx.glazes);
  const glazes = [...new Set(ctx.glazes.map((g) => label(g.id)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const clays = [...new Set(ctx.clays.map((c) => c.name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const n = Math.max(glazes.length, clays.length);
  const rows = [[{ v: 'Glaze', s: 'head' }, { v: 'Clay Body', s: 'head' }]];
  for (let i = 0; i < n; i++) rows.push([glazes[i] ?? '', clays[i] ?? '']);
  const ref = (col, len) => (len ? `Lists!$${col}$2:$${col}$${len + 1}` : null);
  ctx.listRefs = { glaze: ref('A', glazes.length), clay: ref('B', clays.length) };
  return { name: 'Lists', widths: [30, 30], rows };
}
/** only: Set id các món/collection cần xuất (không truyền thì xuất hết). Hiện chỉ lĩnh vực pieces nhận. */
export async function buildExport(key, only = null) {
  const d = DOMAINS[key], ctx = await d.load();
  ctx.only = only;
  const lists = d.lists ? listsSheet(ctx) : null;
  return { filename: `${d.file}-${dayText(new Date().toISOString())}.xlsx`, sheets: [...(await d.export(ctx)), ...(lists ? [lists] : [])] };
}
export async function buildTemplate(key) {
  const d = DOMAINS[key], ctx = await d.load(), defs = d.defs(ctx);
  const lists = d.lists ? listsSheet(ctx) : null;
  return { filename: `${d.file}-template.xlsx`, sheets: [guideSheet(d, defs), ...Object.values(defs).map((def) => dataSheet(def, [], true, ctx.listRefs)), ...(lists ? [lists] : [])] };
}
export async function planImport(key, sheets) {
  const d = DOMAINS[key];
  return d.plan(sheets, await d.load());
}
