// Bảng nhà cung cấp (2026-12-03): nhiều dòng link mua hàng cho một đất hoặc một men, để so giá và bấm mua.
// Cột: Main | NCC | giá | cho (số lượng) | đơn vị | giá quy đổi | link.
// Lưu trong bản ghi: suppliers = [{ supplier, price, size, unit, url, is_default }].
// Dòng có is_default (tối đa một) là giá dùng để tính MATERIAL COST; không còn ô giá riêng ở form.
import { esc } from '../core/dom.js?v=9ad3681141';
import { Money, Pack } from '../core/money.js?v=9ad3681141';
import { icon } from './icons.js?v=9ad3681141';
import { confirmRemove } from './photo-tools.js?v=9ad3681141';

/** Chỉ nhận link http/https (không nhận javascript:, data:). Trả '' khi không hợp lệ. */
export function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (!s) return '';
  const full = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const x = new URL(full);
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : '';
  } catch { return ''; }
}

/** Làm sạch danh sách đọc từ bản ghi hoặc từ form: bỏ dòng trống hoàn toàn, chỉ giữ một dòng is_default. */
export function cleanSuppliers(raw) {
  if (!Array.isArray(raw)) return [];
  let seen = false;
  return raw.filter((r) => r && typeof r === 'object').map((r) => {
    const def = !!r.is_default && !seen;
    if (def) seen = true;
    return {
      supplier: String(r.supplier ?? '').trim(), price: Money.parse(r.price) || 0,
      size: Money.parse(r.size) || 1, unit: String(r.unit || 'kg'), url: safeUrl(r.url), is_default: def,
    };
  }).filter((r) => r.supplier || r.price > 0 || r.url);
}

/** Kết quả Pack.fields của dòng chính (cost_per_unit, unit, pack_price, pack_size, pack_unit), hoặc null khi chưa có giá. */
export function mainCost(list) {
  const r = cleanSuppliers(list).find((x) => x.is_default);
  return r ? Pack.fields(r.price, r.size, r.unit) : null;
}

/** Các cột giá của bản ghi men, tính từ dòng chính (null hết khi không có). */
export function glazeCostPatch(list) {
  const f = mainCost(list);
  return f ? { cost_per_unit: f.cost_per_unit, cost_unit: f.unit, cost_price: f.pack_price, cost_pack: f.pack_size, cost_pack_unit: f.pack_unit }
    : { cost_per_unit: null, cost_unit: null, cost_price: null, cost_pack: null, cost_pack_unit: null };
}

/** Dòng NCC từ giá cũ (bản ghi có giá nhưng chưa có bảng NCC): giữ giá, thành dòng chính. */
export function legacyRow(price, size, unit) {
  return { supplier: '', price: Number(price) || 0, size: Number(size) || 1, unit: unit || 'kg', url: '', is_default: true };
}

/** "≈ 40.000 ₫/kg" hoặc '' khi chưa đủ giá. */
function perText(r) {
  const f = Pack.fields(r.price, r.size, r.unit);
  return f ? `${Money.vnd(f.cost_per_unit)}/${f.unit}` : '';
}

const linkBtn = (u) => `<a class="icon-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="Open product link" title="Open link">${icon('globe', 18)}</a>`;

const rowHtml = (r, i, units, group) => `
  <tr data-i="${i}">
    <td class="sup-main"><input type="radio" name="${group}" data-main ${r.is_default ? 'checked' : ''} aria-label="Use this price for cost" title="Use this price for cost tracking"></td>
    <td><input class="field" data-k="supplier" placeholder="Shop / NCC" value="${esc(r.supplier)}" aria-label="Supplier"></td>
    <td><input class="field sup-num" data-k="price" inputmode="decimal" placeholder="0" value="${r.price > 0 ? esc(r.price) : ''}" aria-label="Cost in VND"></td>
    <td><input class="field sup-num sup-size" data-k="size" inputmode="decimal" placeholder="1" value="${esc(r.size)}" aria-label="Pack size"></td>
    <td><select class="field sup-unit" data-k="unit" aria-label="Unit">${units.map((u) => `<option${u === r.unit ? ' selected' : ''}>${u}</option>`).join('')}</select></td>
    <td class="sup-per" data-per>${esc(perText(r))}</td>
    <td class="sup-link"><input class="field" data-k="url" placeholder="https://…" value="${esc(r.url)}" aria-label="Product link"></td>
    <td class="sup-act">${safeUrl(r.url) ? linkBtn(safeUrl(r.url)) : ''}
      <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove supplier">${icon('xCircle', 20)}</button></td>
  </tr>`;

/** HTML của mục SUPPLIERS. Phải đi kèm bindSuppliers(el, id, list, units). */
export function suppliersHtml(id) {
  return `<div><span class="field-label">SUPPLIERS &amp; COST</span>
    <div class="sup-wrap" id="${id}"></div>
    <div class="caption">Tick “Main” on the shop whose price counts as this material's cost. No tick means no cost is tracked. Add more shops to compare prices.</div></div>`;
}

/**
 * Gắn bảng vào #id. `list` được sửa tại chỗ (mảng của form); đọc kết quả bằng cleanSuppliers(list).
 * units: Pack.UNITS cho đất, Pack.GLAZE_UNITS cho men. Trả về hàm vẽ lại (dùng khi code thêm dòng vào list).
 */
export function bindSuppliers(el, id, list, units) {
  const host = el.querySelector(`#${id}`);
  const group = `${id}-main`;
  const draw = () => {
    host.innerHTML = `${list.length ? `<div class="sup-scroll"><table class="sup-table">
      <thead><tr><th>Main</th><th>Supplier</th><th>Cost (₫)</th><th>For</th><th></th><th>Per unit</th><th>Product link</th><th></th></tr></thead>
      <tbody>${list.map((r, i) => rowHtml(r, i, units, group)).join('')}</tbody></table></div>` : ''}
      <button type="button" class="link-btn" data-add>${icon('plusCircle', 16)}<span>Add supplier</span></button>`;
  };
  draw();
  const refreshPer = (tr, r) => { tr.querySelector('[data-per]').textContent = perText({ ...r, price: Money.parse(r.price), size: Money.parse(r.size) || 1 }); };
  host.addEventListener('input', (e) => {
    const t = e.target.closest('[data-k]');
    const tr = e.target.closest('tr[data-i]');
    if (!t || !tr) return;
    const r = list[Number(tr.dataset.i)];
    r[t.dataset.k] = t.value;
    refreshPer(tr, r);
  });
  host.addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr) return;
    const r = list[Number(tr.dataset.i)];
    const t = e.target.closest('[data-k]');
    if (!t) return;
    r[t.dataset.k] = t.value;
    if (t.dataset.k === 'url') {
      const act = tr.querySelector('.sup-act');
      const u = safeUrl(t.value);
      act.querySelector('a')?.remove();
      if (u) act.insertAdjacentHTML('afterbegin', linkBtn(u));
    }
    refreshPer(tr, r);
  });
  // Chọn dòng chính. Bấm lại dòng đang chọn thì bỏ chọn (không theo dõi giá).
  host.addEventListener('click', async (e) => {
    const radio = e.target.closest('[data-main]');
    if (radio) {
      const i = Number(radio.closest('tr').dataset.i);
      const was = !!list[i].is_default;
      list.forEach((r) => { r.is_default = false; });
      list[i].is_default = !was;
      radio.checked = list[i].is_default;
      return;
    }
    if (e.target.closest('[data-add]')) {
      list.push({ supplier: '', price: '', size: 1, unit: units.includes('kg') ? 'kg' : units[0], url: '', is_default: !list.some((r) => r.is_default) });
      draw();
      host.querySelector('tr:last-child [data-k="supplier"]')?.focus();
      return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const row = list[Number(rm.dataset.rm)];
      if (row && !isBlankRow(row) && !(await confirmRemove(`Remove ${row.supplier || 'this supplier'}?`))) return;
      const [gone] = list.splice(Number(rm.dataset.rm), 1);
      // Xóa dòng Main: chuyển Main sang dòng có giá đầu tiên còn lại, để giá cost không mất âm thầm.
      if (gone?.is_default) { const next = list.find((r) => Money.parse(r.price) > 0); if (next) next.is_default = true; }
      draw();
    }
  });
  return draw;
}

/** Bảng chỉ xem: NCC (★ = dòng chính), giá gói, giá quy đổi, nút mở link (mua hàng). */
export function suppliersView(list) {
  return `<div class="sup-scroll"><table class="sup-table sup-table--view">
    <thead><tr><th>Supplier</th><th>Cost</th><th>Per unit</th><th></th></tr></thead>
    <tbody>${list.map((r) => {
    const u = safeUrl(r.url);
    return `<tr><td>${r.is_default ? '<span title="Main price used for cost">&#9733; </span>' : ''}${esc(r.supplier || '—')}</td><td class="sup-per">${esc(Money.vnd(r.price))} / ${esc(r.size)} ${esc(r.unit)}</td><td class="sup-per">${esc(perText(r))}</td>
      <td class="sup-act">${u ? `<a class="link-btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Buy ${icon('globe', 14)}</a>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}

/** Dòng NCC còn trống (chưa có tên, giá, link). */
export const isBlankRow = (r) => !String(r.supplier ?? '').trim() && !(Money.parse(r.price) > 0) && !String(r.url ?? '').trim();

/** Danh sách sửa được (bản sao) từ bản ghi. */
export const loadSuppliers = (rec) => cleanSuppliers(rec?.suppliers).map((r) => ({ ...r }));
