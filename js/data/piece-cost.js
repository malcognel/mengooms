// Tiền vật liệu của một món: một dòng đất, một dòng mỗi lớp men (2026-12-03).
// Dùng ở trang dự án (js/views/project-detail.js) và trang Collection (js/views/collection-detail.js).
// Mỗi dòng: { label, detail, amount (null khi thiếu giá hoặc số liệu), hint (cần làm gì để có số) }.
import { Money, Pack } from '../core/money.js?v=aaaeba72ab';
import { GlazeUsage } from './glaze-usage.js?v=aaaeba72ab';
import { applicationSummary } from './derive.js?v=aaaeba72ab';
import { FiringCost } from './firing-cost.js?v=aaaeba72ab';

/** Cân nặng đã nhập, đổi ra kg (chưa quy về ướt). */
const enteredKg = (p) => ((p.weight_unit || 'lb') === 'kg'
  ? Number(p.weight_kg) || 0
  : ((Number(p.weight_pounds) || 0) * 16 + (Number(p.weight_ounces) || 0)) / 35.274);

/** Cân nặng quai (kg ướt) khi món có quai và đã nhập. */
const handleKg = (p) => (GlazeUsage.hasHandle(p) && p.handle_weight_g > 0 ? p.handle_weight_g / 1000 : 0);

/**
 * Cân đất ướt (kg) dùng tính tiền đất: cân đã nhập (quy về ướt nếu cân sau nung) cộng quai.
 * null khi cân sau nung mà chưa điền hao hụt trong Settings.
 */
function wetClayKg(p) {
  const raw = enteredKg(p);
  const f = GlazeUsage.wetWeightFactor(p);
  if (raw > 0 && f == null) return null;
  return raw * (f || 1) + handleKg(p);
}

/** Giá đất mỗi kg theo Clay Costs, hoặc null. */
function clayPerKg(p, costs) {
  const rec = (costs || []).find((m) => m.category === 'Clay' && m.material_name === p.clay_body);
  if (!rec) return null;
  return rec.unit === 'lb' ? rec.cost_per_unit / 0.453592 : rec.cost_per_unit;
}

/** Dòng đất và dòng men của một món. prefix đặt trước nhãn (ví dụ "Item 2 · "). */
export function pieceCostLines(p, apps, { glazesById = {}, costs = [], rules = GlazeUsage.rules(), prefix = '', firing = true } = {}) {
  const lines = [];
  const raw = enteredKg(p);
  const kg = wetClayKg(p);
  const label = `${prefix}Clay`;
  if (p.clay_body || raw > 0 || kg > 0) {
    const notes = [p.weight_stage === 'fired' && raw > 0 ? `from ${Math.round(raw * 1000) / 1000} kg fired` : '', handleKg(p) > 0 ? `incl. handle ${Math.round(p.handle_weight_g)} g` : ''].filter(Boolean);
    const w = kg > 0 ? `${Math.round(kg * 1000) / 1000} kg wet${notes.length ? ` (${notes.join(', ')})` : ''}` : '';
    const perKg = clayPerKg(p, costs);
    if (kg === null) lines.push({ label, detail: p.clay_body || '', amount: null, hint: 'Weighed after firing: set "Weight lost wet → fired" in Settings › Glaze Usage Rules' });
    else if (!p.clay_body) lines.push({ label, detail: w, amount: null, hint: 'Choose a clay body' });
    else if (!(kg > 0)) lines.push({ label, detail: p.clay_body, amount: null, hint: 'Add the weight' });
    else if (perKg == null) lines.push({ label, detail: `${p.clay_body} · ${w}`, amount: null, hint: 'No price: add it in Edit Clay or Clay Costs' });
    else lines.push({ label, detail: `${p.clay_body} · ${w} × ${Money.vnd(perKg)}/kg`, amount: kg * perKg });
  }
  for (const a of apps) {
    const g = glazesById[a.glaze_id];
    const e = GlazeUsage.estimate(a, p, g, rules);
    const gl = `${prefix}Glaze #${a.sequence}`;
    const name = `${g ? g.name : 'Unknown Glaze'} · ${applicationSummary(a)}`;
    if (!e) lines.push({ label: gl, detail: name, amount: null, hint: 'Add the dimensions' });
    else if (e.cost == null) lines.push({ label: gl, detail: `${name} · ${GlazeUsage.describe(e)}`, amount: null, hint: 'No price: add it on the glaze page' });
    else lines.push({ label: gl, detail: `${name} · ${GlazeUsage.describe(e)} × ${Pack.glazeUnitText(g)}`, amount: e.cost });
  }
  // Giá nung thuê (2026-12-03): một dòng cho nung mộc, một dòng cho nung men; hệ số 0 trong Settings thì bỏ dòng đó.
  // Collection tự tính phí nung cho cả bộ (firing: false), theo cách nung đã chọn.
  if (!firing) return lines;
  const prov = FiringCost.provider(p.firing_provider_id);
  const fr = prov.rules;
  const many = FiringCost.providers().length > 1;
  for (const [which, name] of [['bisque', 'Bisque firing'], ['glaze', 'Glaze firing']]) {
    const q = FiringCost.quote(p, which, fr);
    if (!q) continue;
    const fl = `${prefix}${name}`;
    if (q.amount == null) lines.push({ label: fl, detail: 'Rented kiln', amount: null, hint: 'Add the dimensions' });
    else lines.push({ label: fl, detail: many ? `${prov.name}: ${q.how}` : q.how, amount: q.amount, hint: q.warn });
  }
  return lines;
}

/** Bảng MATERIAL COST (HTML). lines đã có; sale là giá bán (hoặc tổng đã bán), saleLabel là nhãn của nó. */
export function costTableHtml(lines, { esc, sale = 0, saleLabel = 'SALE PRICE', caption = '', extra = '', top = '' }) {
  // Làm tròn từng dòng về đồng trước khi cộng, để tổng khớp với các dòng hiện ra.
  const rows = lines.map((l) => (l.amount == null ? l : { ...l, amount: Math.round(l.amount) }));
  if (!rows.length) return '';
  const total = rows.reduce((s, l) => s + (l.amount || 0), 0);
  const missing = rows.filter((l) => l.amount == null).length;
  const profit = sale > 0 && total > 0 ? sale - total : null;
  const line = (l) => `<div class="pd-row cost-row"><span class="pd-row-k">${esc(l.label)}</span><span class="pd-row-v"><span>${esc(l.detail)}</span>${l.hint ? `<span class="caption">${esc(l.hint)}</span>` : ''}</span><span class="cost-amt ${l.amount == null ? 'muted' : ''}">${l.amount == null ? '—' : Money.vnd(l.amount)}</span></div>`;
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">MATERIAL COST</span></div><div class="pd-card">
    ${top}${rows.map(line).join('')}
    <div class="pd-row cost-row cost-total"><span class="pd-row-k">TOTAL</span><span class="pd-row-v">${missing ? `<span class="caption">${missing} item${missing === 1 ? '' : 's'} without a cost</span>` : ''}</span><span class="cost-amt">${Money.both(total)}</span></div>
    ${extra}
    ${sale > 0 ? `<div class="pd-row cost-row"><span class="pd-row-k">${esc(saleLabel)}</span><span class="pd-row-v"></span><span class="cost-amt">${Money.both(sale)}</span></div>` : ''}
    ${profit !== null ? `<div class="pd-row cost-row ${profit >= 0 ? 'sage' : 'danger'}"><span class="pd-row-k">PROFIT</span><span class="pd-row-v"></span><span class="cost-amt">${Money.both(profit)}</span></div>` : ''}
  </div>${caption ? `<div class="caption">${caption}</div>` : ''}</section>`;
}
