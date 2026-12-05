// Xuất, nhập và mẫu Excel cho My Pieces, Glazes (Individual), Clays, Test Tiles (2026-12-05).
// Nhập luôn TẠO MỚI, không bao giờ ghi đè dữ liệu có sẵn. Mỗi dòng có kết quả riêng (thành công hoặc lỗi kèm lý do).
// plan(sheets, ctx) → { items, problems }: items là các dòng đã kiểm, mỗi dòng có error (rỗng nếu hợp lệ) và run(state) để ghi.
import { Store } from '../core/store.js?v=35cc804a79';
import { Records } from './records.js?v=35cc804a79';
import { Library } from './library.js?v=35cc804a79';
import {
  CONES, FORMING_METHODS, KILN_TYPES, FIRING_TYPES, CLAY_TYPES, GLAZE_LOCATIONS, GLAZE_METHODS, TIMED_METHODS, COATED_METHODS, RECIPE_UNITS,
} from './constants.js?v=35cc804a79';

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
    let k = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
    if (k) { y = +k[1]; m = +k[2]; d = +k[3]; } else if ((k = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) { d = +k[1]; m = +k[2]; y = +k[3]; }
  }
  const t = new Date(y, (m || 1) - 1, d || 1, 12);
  if (!y || t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d) throw new Error(`"${v}" không phải ngày hợp lệ (dùng YYYY-MM-DD)`);
  return t.toISOString();
}
function conv(c, raw) {
  if (isBlank(raw)) { if (c.req) throw new Error(`Thiếu "${c.label}"`); return null; }
  const v = typeof raw === 'string' ? raw.trim() : raw;
  switch (c.type) {
    case 'num': case 'int': {
      if (typeof v === 'string' && /^\d{1,3}(,\d{3})+$/.test(v)) throw new Error(`"${c.label}" = "${v}" không rõ dấu phân cách (chỉ dùng dấu chấm hoặc phẩy cho phần thập phân)`);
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
  const undo = async (it) => { for (const [t, id] of [...it.created].reverse()) { try { await Store.remove(t, id); } catch { /* bỏ qua */ } } };
  let done = 0;
  for (const it of items) {
    it.result = 'fail';
    if (it.error) it.reason = it.error;
    else {
      const bad = it.deps.find((d) => d.result !== 'ok');
      if (bad) it.reason = `Dòng cha lỗi, nên không thêm (${bad.sheet}, dòng ${bad.line})`;
      else {
        try { await it.run(state); it.result = 'ok'; it.reason = it.note; } catch (e) { await undo(it); it.reason = `Lỗi khi ghi: ${e.message || e}${it.created.length ? ' (đã hoàn tác phần đã tạo)' : ''}`; }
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
  return (name, code) => {
    if (!isBlank(code)) {
      const l = byCode.get(norm(code)) || [];
      if (l.length === 1) return { g: l[0] };
      return { err: l.length ? `Có ${l.length} men cùng mã "${code}", hãy dùng tên` : `Không có men mã "${code}" trong thư viện` };
    }
    const l = byName.get(norm(name)) || [];
    if (l.length === 1) return { g: l[0] };
    return { err: l.length ? `Có ${l.length} men trùng tên "${name}", hãy điền thêm Glaze Code` : `Không có men "${name}" trong thư viện Glazes` };
  };
}

// ---------- Định nghĩa cột ----------
const LAYER_COLS = (parentLabel) => [
  col('parent', parentLabel, { req: true, hint: 'Mã cha: phải trùng cột Code ở sheet cha trong cùng file', example: 'T1' }),
  col('glaze', 'Glaze', { req: true, hint: 'Tên men đã có trong thư viện Glazes', example: 'Celadon' }),
  col('glaze_code', 'Glaze Code', { hint: 'Chỉ cần khi có nhiều men trùng tên' }),
  col('method', 'Method', { type: 'enum', options: opts(GLAZE_METHODS), hint: 'Mặc định Brush' }),
  col('location', 'Location', { type: 'enum', options: opts(GLAZE_LOCATIONS), hint: 'Mặc định All Over' }),
  col('dip', 'Dip Seconds', { type: 'num', hint: 'Chỉ dùng cho Dip, Pour' }),
  col('coats', 'Coats', { type: 'int', min: 1, max: 20, hint: 'Dùng cho các phương pháp còn lại, mặc định 1' }),
  col('notes', 'Notes'),
];

function layerOf(v, find, it) {
  const r = find(v.glaze, v.glaze_code);
  if (r.err) { addErr(it, r.err); return null; }
  const method = v.method || 'Brush';
  const timed = TIMED_METHODS.includes(method);
  if (timed && v.coats) addNote(it, `Bỏ qua Coats vì ${method} dùng Dip Seconds`);
  if (!timed && v.dip) addNote(it, `Bỏ qua Dip Seconds vì ${method} dùng Coats`);
  return {
    glaze_id: r.g.id, glaze_name: r.g.name || '', brand: r.g.brand || '', method, location: v.location || 'All Over',
    dip_time_seconds: timed ? v.dip || 0 : 0, coats: timed ? 1 : v.coats || 1, notes: v.notes || '',
  };
}

// =====================================================================
// MY PIECES
// =====================================================================
function pieceDefs(ctx) {
  const stages = ctx.stages.filter((s) => s.is_visible !== false).map((s) => ({ value: s.base_name, match: [s.base_name, s.display_name] }));
  const base = (hasQty) => [
    col('code', 'Code', { hint: 'Mã do cậu tự đặt (P1, P2...) để nối với sheet khác. Không lưu vào app', example: hasQty ? 'C1' : 'P1' }),
    col('name', 'Name', { req: true, example: hasQty ? 'Bộ chén cơm' : 'Mug xanh' }),
    col('form', 'Form', { hint: 'Ví dụ Mug, Bowl, Vase (tự do)', example: hasQty ? 'Bowl' : 'Mug' }),
    col('clay', 'Clay Body', { hint: 'Tên đất, nên trùng tên trong Clays', example: 'Stoneware B-Mix' }),
    col('method', 'Forming Method', { type: 'enum', options: opts(FORMING_METHODS), hint: 'Mặc định Wheel Thrown', example: 'Wheel Thrown' }),
    ...(hasQty ? [col('qty', 'Quantity', { type: 'int', min: 1, max: 200, hint: 'Số món trong collection, mặc định 1', example: 4 })] : []),
    col('stage', 'Stage', { type: 'enum', options: stages, hint: 'Giai đoạn hiện tại, mặc định Project', example: 'Project' }),
    col('location', 'Location', { hint: 'Vị trí hiện tại (kệ, lò...)', example: 'Shelf A' }),
    col('cone', 'Firing Cone', { type: 'cone', hint: 'Ví dụ Cone 6', example: 'Cone 6' }),
    col('kiln', 'Kiln Type', { type: 'enum', options: opts(KILN_TYPES), example: 'Electric' }),
    ...(hasQty ? [] : [
      col('kg', 'Weight (kg)', { type: 'num', example: 0.35 }),
      col('l', 'Length (cm)', { type: 'num', example: 9 }), col('w', 'Width (cm)', { type: 'num', example: 9 }), col('h', 'Height (cm)', { type: 'num', example: 10 }),
      col('customer', 'Customer'), col('order', 'Order No'),
      col('price', 'Sale Price', { type: 'num', hint: 'Giá bán, số' }),
    ]),
    col('notes', 'Notes'),
  ];
  return {
    pieces: { name: 'Pieces', cols: base(false) },
    collections: { name: 'Collections', cols: base(true) },
    items: {
      name: 'Items',
      cols: [
        col('parent', 'Collection Code', { req: true, hint: 'Mã cha: trùng cột Code ở sheet Collections', example: 'C1' }),
        col('no', 'Item #', { req: true, type: 'int', min: 1, hint: 'Số thứ tự món trong collection (1 đến Quantity)', example: 1 }),
        col('kg', 'Weight (kg)', { type: 'num' }), col('l', 'Length (cm)', { type: 'num' }), col('w', 'Width (cm)', { type: 'num' }), col('h', 'Height (cm)', { type: 'num' }),
        col('notes', 'Notes'),
      ],
    },
    layers: { name: 'Glaze Layers', cols: LAYER_COLS('Parent Code') },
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
  const defs = pieceDefs(ctx), glazeById = new Map(ctx.glazes.map((g) => [g.id, g]));
  const by = (list, key) => list.reduce((m, r) => (r[key] ? m.set(r[key], [...(m.get(r[key]) || []), r]) : m), new Map());
  const entP = by(d.stage_entries, 'project_id'), entC = by(d.stage_entries, 'collection_id');
  const appP = by(d.glaze_applications, 'project_id'), appC = by(d.glaze_applications.filter((a) => !a.collection_item_id), 'collection_id');
  const pieces = [], colls = [], items = [], layers = [];
  const layerRows = (code, apps) => (apps || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).forEach((a) => {
    const g = glazeById.get(a.glaze_id);
    layers.push([code, g?.name || '', g?.code || '', a.method, a.glaze_location, orBlank(a.dip_time_seconds), TIMED_METHODS.includes(a.method) ? '' : a.coats, a.notes]);
  });
  d.projects.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).forEach((p, i) => {
    const code = `P${i + 1}`, e = latestEntry(entP.get(p.id));
    pieces.push([code, p.name, p.form, p.clay_body, p.forming_method, e.stage || '', e.location || p.location, e.firing_cone || '', e.kiln_type || '', orBlank(kgOf(p)),
      orBlank(cmOf(p.dim_length, p.dim_unit)), orBlank(cmOf(p.dim_width, p.dim_unit)), orBlank(cmOf(p.dim_height, p.dim_unit)), p.customer_tag, p.order_number, p.sale_price ?? '', p.notes]);
    layerRows(code, appP.get(p.id));
  });
  d.collections.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).forEach((c, i) => {
    const code = `C${i + 1}`, e = latestEntry(entC.get(c.id));
    colls.push([code, c.name, c.form, c.clay_body, c.forming_method, c.quantity, e.stage || '', e.location || c.location, e.firing_cone || '', e.kiln_type || '', c.notes]);
    d.collection_items.filter((x) => x.collection_id === c.id).sort((a, b) => a.item_index - b.item_index).forEach((it) => {
      const kg = it.weight_kg ?? (it.weight_pounds != null ? kgOf({ weight_unit: 'lb', weight_pounds: it.weight_pounds, weight_ounces: it.weight_ounces }) : 0);
      items.push([code, it.item_index + 1, orBlank(kg), orBlank(cmOf(it.dim_length, c.dim_unit)), orBlank(cmOf(it.dim_width, c.dim_unit)), orBlank(cmOf(it.dim_height, c.dim_unit)), it.notes]);
    });
    layerRows(code, appC.get(c.id));
  });
  return [
    dataSheet(defs.pieces, pieces), dataSheet(defs.collections, colls), dataSheet(defs.items, items), dataSheet(defs.layers, layers),
  ];
}

function planPieces(sheets, ctx) {
  const problems = [], items = [], defs = pieceDefs(ctx);
  const P = readRows(sheets, defs.pieces, problems), C = readRows(sheets, defs.collections, problems);
  const I = readRows(sheets, defs.items, problems), L = readRows(sheets, defs.layers, problems);
  if (!P && !C && !I && !L) problems.push('Không thấy sheet nào của mẫu My Pieces (Pieces, Collections, Items, Glaze Layers).');
  const find = glazeFinder(ctx.glazes), clayNames = new Set(ctx.clays.map((c) => norm(c.name)));
  const defStage = (ctx.stages.find((s) => s.base_name === 'Project') || ctx.stages.find((s) => s.is_visible !== false))?.base_name || 'Project';
  const codes = new Map(); // mã (chữ thường) → dòng
  const reg = (it, v) => {
    if (isBlank(v.code)) return;
    const k = norm(v.code), old = codes.get(k);
    if (old) addErr(it, `Mã "${v.code}" trùng với dòng ${old.line} của sheet ${old.sheet}`);
    else codes.set(k, it);
    it.code = v.code;
  };
  const clayNote = (it, v) => { if (v.clay && !clayNames.has(norm(v.clay))) addNote(it, `Đất "${v.clay}" chưa có trong Clays`); };

  for (const r of P || []) {
    const { v, error } = parse(defs.pieces, r.raw), it = newItem('Pieces', r.line, v.name, error);
    it.kind = 'project'; reg(it, v); clayNote(it, v);
    it.run = async (st) => {
      const p = Records.project({
        name: v.name, form: v.form || '', clay_body: v.clay || '', forming_method: v.method || 'Wheel Thrown', location: v.location || '', notes: v.notes || '',
        cone_temp: v.cone || '', weight_kg: v.kg || 0, weight_unit: 'kg', dim_length: v.l || 0, dim_width: v.w || 0, dim_height: v.h || 0, dim_unit: 'cm',
        customer_tag: v.customer || '', order_number: v.order || '', sale_price: v.price ?? null,
      });
      await mk(it, 'projects', p);
      await mk(it, 'stage_entries', Records.stageEntry({ project_id: p.id, stage: v.stage || defStage, location: v.location || '', firing_cone: v.cone || '', kiln_type: v.kiln || '' }));
      st.made.set(it, { kind: 'project', id: p.id, seq: 0 });
    };
    items.push(it);
  }
  for (const r of C || []) {
    const { v, error } = parse(defs.collections, r.raw), it = newItem('Collections', r.line, v.name, error);
    it.kind = 'collection'; it.qty = v.qty || 1; it.itemNos = new Set(); reg(it, v); clayNote(it, v);
    it.run = async (st) => {
      const stage = v.stage || defStage;
      const c = Records.collection({
        name: v.name, form: v.form || '', clay_body: v.clay || '', forming_method: v.method || 'Wheel Thrown', quantity: it.qty, location: v.location || '',
        notes: v.notes || '', cone_temp: v.cone || '', weight_unit: 'kg', dim_unit: 'cm',
      });
      await mk(it, 'collections', c);
      const made = { kind: 'collection', id: c.id, seq: 0, col: c, items: [] };
      for (let i = 0; i < it.qty; i++) {
        const row = Records.collectionItem({ collection_id: c.id, item_index: i, stage });
        await mk(it, 'collection_items', row);
        made.items.push(row);
      }
      await mk(it, 'stage_entries', Records.stageEntry({ collection_id: c.id, stage, location: v.location || '', firing_cone: v.cone || '', kiln_type: v.kiln || '' }));
      st.made.set(it, made);
    };
    items.push(it);
  }
  const parentOf = (it, code, kindWanted) => {
    const par = codes.get(norm(code));
    if (!par) { addErr(it, `Mã cha "${code}" không tồn tại${kindWanted === 'collection' ? ' trong sheet Collections' : ' trong sheet Pieces hoặc Collections'}`); return null; }
    if (kindWanted && par.kind !== kindWanted) { addErr(it, `Mã cha "${code}" là ${par.kind === 'project' ? 'Piece' : 'Collection'}, không phải ${kindWanted === 'collection' ? 'Collection' : 'Piece'}`); return null; }
    it.deps.push(par);
    return par;
  };
  for (const r of I || []) {
    const { v, error } = parse(defs.items, r.raw), it = newItem('Items', r.line, `${v.parent || '?'} #${v.no ?? '?'}`, error);
    const par = isBlank(r.raw.parent) ? null : parentOf(it, v.parent, 'collection');
    if (par && v.no) {
      if (v.no > par.qty) addErr(it, `Item # ${v.no} vượt Quantity (${par.qty}) của collection "${v.parent}"`);
      else if (par.itemNos.has(v.no)) addErr(it, `Item # ${v.no} của "${v.parent}" bị lặp`);
      else par.itemNos.add(v.no);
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
  for (const r of L || []) {
    const { v, error } = parse(defs.layers, r.raw), it = newItem('Glaze Layers', r.line, `${v.parent || '?'} · ${v.glaze || '?'}`, error);
    const par = isBlank(r.raw.parent) ? null : parentOf(it, v.parent);
    const layer = !error ? layerOf(v, find, it) : null;
    it.run = async (st) => {
      const made = st.made.get(par);
      await Store.save('glaze_applications', Records.glazeApplication({
        [made.kind === 'project' ? 'project_id' : 'collection_id']: made.id, glaze_id: layer.glaze_id, sequence: ++made.seq,
        glaze_location: layer.location, method: layer.method, dip_time_seconds: layer.dip_time_seconds, coats: layer.coats, notes: layer.notes,
      }));
    };
    items.push(it);
  }
  return { items: propagate(items), problems };
}

// =====================================================================
// GLAZES (Individual)
// =====================================================================
const glazeDefs = () => ({
  glazes: {
    name: 'Glazes',
    cols: [
      col('code', 'Code', { hint: 'Mã men (lưu vào app). Dùng được làm mã cha cho sheet Recipe', example: 'CL-01' }),
      col('name', 'Name', { req: true, example: 'Celadon' }),
      col('brand', 'Brand', { example: 'Mayco' }),
      col('cone', 'Cone', { type: 'cone', hint: 'Mặc định Cone 6', example: 'Cone 6' }),
      col('range', 'Firing Range', { hint: 'Ví dụ Cone 5-6' }),
      col('food', 'Food Safe', { type: 'bool', hint: 'Yes hoặc No, mặc định No', example: 'Yes' }),
      col('tags', 'Tags', { hint: 'Cách nhau bằng dấu phẩy', example: 'green, glossy' }),
      col('notes', 'Notes'),
    ],
  },
  recipe: {
    name: 'Recipe',
    cols: [
      col('parent', 'Glaze', { req: true, hint: 'Mã cha: Code hoặc Name của men ở sheet Glazes trong cùng file', example: 'CL-01' }),
      col('material', 'Material', { req: true, example: 'Silica' }),
      col('amount', 'Amount', { req: true, type: 'num', example: 40 }),
      col('unit', 'Unit', { type: 'enum', options: opts(RECIPE_UNITS), hint: 'Mặc định g', example: 'g' }),
    ],
  },
});

async function exportGlazes(ctx) {
  const comps = await Store.list('glaze_recipe_components'), defs = glazeDefs();
  const key = (g) => g.code || g.name;
  const dupKey = new Set(), seen = new Set();
  ctx.glazes.forEach((g) => { const k = norm(key(g)); if (seen.has(k)) dupKey.add(k); seen.add(k); });
  const glazes = ctx.glazes.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const rows = glazes.map((g) => [g.code || '', g.name, g.brand, g.cone_temp, g.firing_range, g.is_food_safe ? 'Yes' : 'No', g.tags_raw || '', g.notes]);
  const rec = [];
  for (const g of glazes) {
    if (dupKey.has(norm(key(g)))) continue; // trùng mã/tên thì không nối được, bỏ để khỏi sai
    comps.filter((c) => c.glaze_id === g.id).sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).forEach((c) => rec.push([key(g), c.material_name, c.amount, c.unit]));
  }
  return [dataSheet(defs.glazes, rows), dataSheet(defs.recipe, rec)];
}

function planGlazes(sheets, ctx) {
  const problems = [], items = [], defs = glazeDefs();
  const G = readRows(sheets, defs.glazes, problems), R = readRows(sheets, defs.recipe, problems);
  if (!G && !R) problems.push('Không thấy sheet nào của mẫu Glazes (Glazes, Recipe).');
  const have = new Set(ctx.glazes.map((g) => norm(g.name))), haveCode = new Set(ctx.glazes.filter((g) => g.code).map((g) => norm(g.code)));
  const byKey = new Map(); // mã hoặc tên (chữ thường) → [item]
  const put = (k, it) => { if (!isBlank(k)) byKey.set(norm(k), [...(byKey.get(norm(k)) || []), it]); };
  const inFile = new Set();
  for (const r of G || []) {
    const { v, error } = parse(defs.glazes, r.raw), it = newItem('Glazes', r.line, v.name, error);
    if (v.name && have.has(norm(v.name))) addNote(it, 'Đã có men cùng tên trong thư viện, vẫn thêm mới');
    if (v.code && haveCode.has(norm(v.code))) addNote(it, 'Đã có men cùng mã trong thư viện, vẫn thêm mới');
    if (v.name && inFile.has(norm(v.name))) addNote(it, 'Trùng tên với dòng khác trong file');
    if (v.name) inFile.add(norm(v.name));
    put(v.code, it); if (norm(v.name) !== norm(v.code)) put(v.name, it);
    it.run = async (st) => {
      const g = Records.glaze({
        name: v.name, brand: v.brand || '', code: v.code || null, cone_temp: v.cone || 'Cone 6', firing_range: v.range || '',
        is_food_safe: v.food === true, tags_raw: v.tags || null, notes: v.notes || '',
      });
      await Store.save('glazes', g);
      st.made.set(it, { id: g.id, seq: 0 });
    };
    items.push(it);
  }
  for (const r of R || []) {
    const { v, error } = parse(defs.recipe, r.raw), it = newItem('Recipe', r.line, `${v.parent || '?'} · ${v.material || '?'}`, error);
    let par = null;
    if (!isBlank(r.raw.parent)) {
      const hit = byKey.get(norm(v.parent)) || [];
      if (!hit.length) addErr(it, `Mã cha "${v.parent}" không tồn tại trong sheet Glazes`);
      else if (new Set(hit).size > 1) addErr(it, `Mã cha "${v.parent}" trùng nhiều dòng ở sheet Glazes, hãy dùng mã khác`);
      else { par = hit[0]; it.deps.push(par); }
    }
    it.run = async (st) => {
      const made = st.made.get(par);
      await Store.save('glaze_recipe_components', Records.recipeComponent({ glaze_id: made.id, material_name: v.material, amount: v.amount, unit: v.unit || 'g', sequence: ++made.seq }));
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
const tileDefs = () => ({
  tiles: {
    name: 'Test Tiles',
    cols: [
      col('code', 'Code', { hint: 'Mã do cậu tự đặt (T1, T2...) để nối với sheet Layers. Không lưu vào app', example: 'T1' }),
      col('name', 'Name', { hint: 'Có thể để trống', example: 'Celadon on porcelain' }),
      col('clay', 'Clay Body', { example: 'Porcelain' }),
      col('cone', 'Cone', { type: 'cone', example: 'Cone 6' }),
      col('atm', 'Atmosphere', { type: 'enum', options: opts(FIRING_TYPES), example: 'Oxidation' }),
      col('rating', 'Rating', { type: 'int', min: 1, max: 5, hint: 'Từ 1 đến 5 sao' }),
      col('fav', 'Favorite', { type: 'bool', hint: 'Yes hoặc No' }),
      col('date', 'Tested Date', { type: 'date', hint: 'YYYY-MM-DD, mặc định hôm nay', example: '2026-12-05' }),
      col('notes', 'Notes'),
    ],
  },
  layers: { name: 'Layers', cols: LAYER_COLS('Tile Code') },
});

async function exportTiles(ctx) {
  const tiles = (await Store.list('test_tiles')).sort((a, b) => new Date(a.tested_at) - new Date(b.tested_at)), defs = tileDefs();
  const glazeById = new Map(ctx.glazes.map((g) => [g.id, g]));
  const rows = [], layers = [];
  tiles.forEach((t, i) => {
    const code = `T${i + 1}`;
    rows.push([code, t.name, t.clay_body, t.cone_temp, t.atmosphere, t.rating ?? '', t.is_favorite ? 'Yes' : 'No', dayText(t.tested_at), t.notes]);
    for (const l of Array.isArray(t.layers) ? t.layers : []) {
      const g = glazeById.get(l.glaze_id);
      layers.push([code, g?.name || l.glaze_name || '', g?.code || '', l.method, l.location || '', orBlank(l.dip_time_seconds), TIMED_METHODS.includes(l.method) ? '' : l.coats, l.notes || '']);
    }
  });
  return [dataSheet(defs.tiles, rows), dataSheet(defs.layers, layers)];
}

function planTiles(sheets, ctx) {
  const problems = [], items = [], defs = tileDefs();
  const T = readRows(sheets, defs.tiles, problems), L = readRows(sheets, defs.layers, problems);
  if (!T && !L) problems.push('Không thấy sheet nào của mẫu Test Tiles (Test Tiles, Layers).');
  const find = glazeFinder(ctx.glazes), codes = new Map();
  for (const r of T || []) {
    const { v, error } = parse(defs.tiles, r.raw), it = newItem('Test Tiles', r.line, v.name || v.code, error);
    it.layers = []; it.children = [];
    if (!isBlank(v.code)) {
      const old = codes.get(norm(v.code));
      if (old) addErr(it, `Mã "${v.code}" trùng với dòng ${old.line}`); else codes.set(norm(v.code), it);
    }
    it.run = async () => {
      await Store.save('test_tiles', Records.testTile({
        name: v.name || '', layers: it.layers, clay_body: v.clay || '', cone_temp: v.cone || '', atmosphere: v.atm || '', rating: v.rating,
        is_favorite: v.fav === true, notes: v.notes || '', tested_at: v.date || undefined,
      }));
    };
    items.push(it);
  }
  const bad = [];
  for (const r of L || []) {
    const { v, error } = parse(defs.layers, r.raw), it = newItem('Layers', r.line, `${v.parent || '?'} · ${v.glaze || '?'}`, error);
    let par = null;
    if (!isBlank(r.raw.parent)) {
      par = codes.get(norm(v.parent));
      if (!par) addErr(it, `Mã cha "${v.parent}" không tồn tại trong sheet Test Tiles`);
      else it.deps.push(par);
    }
    const layer = !error ? layerOf(v, find, it) : null;
    if (par && layer && !it.error) par.layers.push(layer);
    if (par) par.children.push(it);
    if (it.error && par) bad.push([par, it]);
    items.push(it);
  }
  // Một test tile là một bản ghi trọn vẹn: có lớp men lỗi thì cả tile không thêm, để khỏi thêm thiếu lớp.
  for (const [par, it] of bad) addErr(par, `Lớp men ở sheet Layers dòng ${it.line} lỗi, sửa rồi nhập lại`);
  for (const it of items) if (it.sheet === 'Test Tiles' && !it.error && !it.layers.length) addNote(it, 'Chưa có lớp men nào (sheet Layers)');
  // Dòng Layers hợp lệ mà tile cha bị lỗi cũng không thêm; lý do hiện ở cột ghi chú.
  return { items: propagate(items), problems };
}

// =====================================================================
// Bảng, mẫu, hướng dẫn
// =====================================================================
function dataSheet(def, rows, example) {
  const body = rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : v)));
  if (example) body.unshift(def.cols.map((c, i) => ({ v: i === 0 && c.example !== undefined ? `#${c.example}` : c.example ?? '', s: 'hint' })));
  return {
    name: def.name, freezeHeader: true, widths: def.cols.map((c) => Math.max(12, Math.min(34, c.label.length + 6))),
    dropdowns: def.cols.map((c, i) => ({ col: i, list: dropdownOf(c) })).filter((d) => d.list),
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
    for (const c of d.cols) rows.push([d.name, c.label, c.req ? 'Có' : '', [typeText(c), c.hint].filter(Boolean).join('. ')]);
  }
  return { name: 'Hướng dẫn', widths: [22, 22, 10, 90], rows };
}

// ---------- Danh sách lĩnh vực ----------
export const DOMAINS = {
  pieces: {
    title: 'My Pieces', file: 'mengooms-pieces', defs: pieceDefs, load: loadBase, export: exportPieces, plan: planPieces,
    guide: ['Sheet Pieces: mỗi dòng một món. Sheet Collections: mỗi dòng một bộ, app tự tạo đủ số món theo Quantity.',
      'Cột Code do cậu tự đặt để nối: Items (chỉnh từng món trong collection) và Glaze Layers (tầng men) trỏ về Code của Pieces/Collections. Mã cha không có trong file thì dòng đó báo lỗi.',
      'Glaze Layers chỉ nối được men đã có sẵn trong thư viện Glazes (theo tên, hoặc Glaze Code khi trùng tên). Tầng men theo từng món trong collection chưa hỗ trợ.'],
  },
  glazes: {
    title: 'Glazes (Individual)', file: 'mengooms-glazes', defs: glazeDefs, load: loadBase, export: exportGlazes, plan: planGlazes,
    guide: ['Sheet Recipe: mỗi dòng một nguyên liệu. Cột Glaze là Code hoặc Name của men ở sheet Glazes trong cùng file. Không có thì dòng đó báo lỗi.',
      'Ảnh và nhà cung cấp của men không nằm trong file Excel.'],
  },
  clays: {
    title: 'Clays', file: 'mengooms-clays', defs: clayDefs, load: loadBase, export: exportClays, plan: planClays,
    guide: ['Ảnh và bảng nhà cung cấp của đất không nằm trong file Excel.'],
  },
  tiles: {
    title: 'Test Tiles', file: 'mengooms-test-tiles', defs: tileDefs, load: loadBase, export: exportTiles, plan: planTiles,
    guide: ['Sheet Layers: mỗi dòng một lớp men, cột Tile Code trỏ về Code của sheet Test Tiles. Tile có lớp men lỗi thì cả tile không được thêm, để khỏi thiếu lớp.',
      'Men phải có sẵn trong thư viện Glazes. Ảnh của test tile không nằm trong file Excel.'],
  },
};

/** Các sheet của file xuất (dữ liệu hiện có) hoặc file mẫu (tiêu đề + dòng ví dụ + hướng dẫn). */
export async function buildExport(key) {
  const d = DOMAINS[key], ctx = await d.load();
  return { filename: `${d.file}-${dayText(new Date().toISOString())}.xlsx`, sheets: await d.export(ctx) };
}
export async function buildTemplate(key) {
  const d = DOMAINS[key], ctx = await d.load(), defs = d.defs(ctx);
  return { filename: `${d.file}-template.xlsx`, sheets: [guideSheet(d, defs), ...Object.values(defs).map((def) => dataSheet(def, [], true))] };
}
export async function planImport(key, sheets) {
  const d = DOMAINS[key];
  return d.plan(sheets, await d.load());
}
