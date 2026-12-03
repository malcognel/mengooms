// Bảng nhà cung cấp (2026-12-03): nhiều dòng link mua hàng cho một đất hoặc một men, để so giá và bấm mua.
// Cột: NCC | giá | cho (số lượng) | đơn vị | giá quy đổi | link. Lưu trong bản ghi: suppliers = [{ supplier, price, size, unit, url }].
import { esc } from '../core/dom.js?v=ad1c352e17';
import { Money, Pack } from '../core/money.js?v=ad1c352e17';
import { icon } from './icons.js?v=ad1c352e17';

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

/** Làm sạch danh sách đọc từ bản ghi hoặc từ form: bỏ dòng trống hoàn toàn. */
export function cleanSuppliers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r) => r && typeof r === 'object').map((r) => ({
    supplier: String(r.supplier ?? '').trim(), price: Money.parse(r.price) || 0,
    size: Money.parse(r.size) || 1, unit: String(r.unit || 'kg'), url: safeUrl(r.url),
  })).filter((r) => r.supplier || r.price > 0 || r.url);
}

/** "≈ 40.000 ₫/kg" hoặc '' khi chưa đủ giá. */
function perText(r) {
  const f = Pack.fields(r.price, r.size, r.unit);
  return f ? `${Money.vnd(f.cost_per_unit)}/${f.unit}` : '';
}

const rowHtml = (r, i, units) => `
  <tr data-i="${i}">
    <td><input class="field" data-k="supplier" placeholder="Shop / NCC" value="${esc(r.supplier)}" aria-label="Supplier"></td>
    <td><input class="field sup-num" data-k="price" inputmode="decimal" placeholder="0" value="${r.price > 0 ? esc(r.price) : ''}" aria-label="Cost in VND"></td>
    <td><input class="field sup-num sup-size" data-k="size" inputmode="decimal" placeholder="1" value="${esc(r.size)}" aria-label="Pack size"></td>
    <td><select class="field sup-unit" data-k="unit" aria-label="Unit">${units.map((u) => `<option${u === r.unit ? ' selected' : ''}>${u}</option>`).join('')}</select></td>
    <td class="sup-per" data-per>${esc(perText(r))}</td>
    <td class="sup-link"><input class="field" data-k="url" placeholder="https://…" value="${esc(r.url)}" aria-label="Product link"></td>
    <td class="sup-act">${safeUrl(r.url) ? `<a class="icon-link" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer" aria-label="Open product link" title="Open link">${icon('globe', 18)}</a>` : ''}
      <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove supplier">${icon('xCircle', 20)}</button></td>
  </tr>`;

/** HTML của mục SUPPLIERS. Phải đi kèm bindSuppliers(el, id, list, units). */
export function suppliersHtml(id) {
  return `<div><span class="field-label">SUPPLIERS</span>
    <div class="sup-wrap" id="${id}"></div>
    <div class="caption">Compare prices from several shops. Cost is for one pack of the size and unit shown.</div></div>`;
}

/**
 * Gắn bảng vào #id. `list` được sửa tại chỗ (mảng của form); đọc kết quả bằng cleanSuppliers(list).
 * units: Pack.UNITS cho đất, Pack.GLAZE_UNITS cho men.
 */
export function bindSuppliers(el, id, list, units) {
  const host = el.querySelector(`#${id}`);
  const draw = () => {
    host.innerHTML = `${list.length ? `<div class="sup-scroll"><table class="sup-table">
      <thead><tr><th>Supplier</th><th>Cost (₫)</th><th>For</th><th></th><th>Per unit</th><th>Product link</th><th></th></tr></thead>
      <tbody>${list.map((r, i) => rowHtml(r, i, units)).join('')}</tbody></table></div>` : ''}
      <button type="button" class="link-btn" data-add>${icon('plusCircle', 16)}<span>Add supplier</span></button>`;
  };
  draw();
  host.addEventListener('input', (e) => {
    const t = e.target.closest('[data-k]');
    const tr = e.target.closest('tr[data-i]');
    if (!t || !tr) return;
    const r = list[Number(tr.dataset.i)];
    r[t.dataset.k] = t.value;
    const cell = tr.querySelector('[data-per]');
    cell.textContent = perText({ ...r, price: Money.parse(r.price), size: Money.parse(r.size) || 1 });
  });
  // Đổi đơn vị: tính lại giá quy đổi. Rời ô link: vẽ lại để hiện nút mở link.
  host.addEventListener('change', (e) => {
    const t = e.target.closest('[data-k]');
    const tr = e.target.closest('tr[data-i]');
    if (!t || !tr) return;
    const r = list[Number(tr.dataset.i)];
    r[t.dataset.k] = t.value;
    if (t.dataset.k === 'url') {
      const act = tr.querySelector('.sup-act');
      const u = safeUrl(t.value);
      act.querySelector('a')?.remove();
      if (u) act.insertAdjacentHTML('afterbegin', `<a class="icon-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="Open product link" title="Open link">${icon('globe', 18)}</a>`);
    }
    tr.querySelector('[data-per]').textContent = perText({ ...r, price: Money.parse(r.price), size: Money.parse(r.size) || 1 });
  });
  host.addEventListener('click', (e) => {
    if (e.target.closest('[data-add]')) { list.push({ supplier: '', price: '', size: 1, unit: units.includes('kg') ? 'kg' : units[0], url: '' }); draw(); host.querySelector('tr:last-child input')?.focus(); return; }
    const rm = e.target.closest('[data-rm]');
    if (rm) { list.splice(Number(rm.dataset.rm), 1); draw(); }
  });
}

/** Bảng chỉ xem: NCC, giá gói, giá quy đổi, nút mở link (mua hàng). */
export function suppliersView(list) {
  return `<div class="sup-scroll"><table class="sup-table sup-table--view">
    <thead><tr><th>Supplier</th><th>Cost</th><th>Per unit</th><th></th></tr></thead>
    <tbody>${list.map((r) => {
    const u = safeUrl(r.url);
    return `<tr><td>${esc(r.supplier || '—')}</td><td class="sup-per">${esc(Money.vnd(r.price))} / ${esc(r.size)} ${esc(r.unit)}</td><td class="sup-per">${esc(perText(r))}</td>
      <td class="sup-act">${u ? `<a class="link-btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Buy ${icon('globe', 14)}</a>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}

/** Danh sách sửa được (bản sao) từ bản ghi. */
export const loadSuppliers = (rec) => cleanSuppliers(rec?.suppliers).map((r) => ({ ...r }));
