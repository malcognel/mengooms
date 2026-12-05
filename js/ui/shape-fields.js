// Ô hình học của món dùng ở chế độ sửa trực tiếp (trang dự án, trang Collection), 2026-12-03:
// cân ướt hay sau nung, kích thước ướt hay sau nung, độ dày thành và đế, quai (kích thước, cân nặng).
// Form New/Edit Piece (js/views/piece-form.js) có bản riêng, cập nhật gợi ý diện tích ngay khi gõ.
import { GlazeUsage } from '../data/glaze-usage.js?v=38bbf56921';
import { segmented, bindSegmented, toggle, num, fmtNum } from './controls.js?v=38bbf56921';

const STAGES = [{ value: 'wet', label: 'Wet' }, { value: 'fired', label: 'Fired' }];

/** Hàng "Weighed: Wet / Fired" (trường weight_stage). */
export const weightStageRow = (prefix, d) => `<div class="row"><span class="grow">Weighed</span>${segmented(`${prefix}-wstage`, STAGES, d.weight_stage === 'fired' ? 'fired' : 'wet')}</div>`;

/** Hàng "Measured: Wet / Fired" (trường dim_stage). */
export const dimStageRow = (prefix, d) => `<div class="row"><span class="grow">Measured</span>${segmented(`${prefix}-dstage`, STAGES, d.dim_stage === 'fired' ? 'fired' : 'wet')}</div>`;

const KEYS = [['wall', 'wall_cm'], ['base', 'base_cm'], ['hl', 'handle_l_cm'], ['hw', 'handle_w_cm'], ['ht', 'handle_t_cm'], ['hg', 'handle_weight_g']];

/** Nhóm Thickness và quai. */
export function shapeRowsHtml(prefix, d) {
  const G = GlazeUsage.geometry();
  const handle = GlazeUsage.hasHandle(d);
  const cell = (k, label, v, name, ph = '0') => `<span class="unit">${label}</span><input class="row-input num" id="${prefix}-${k}" inputmode="decimal" placeholder="${ph}" value="${fmtNum(v)}" aria-label="${name}">`;
  return `<div class="row row-header"><span>Thickness</span><span class="caption">cm</span></div>
    <div class="row"><span class="row-value">${cell('wall', 'Wall', d.wall_cm, 'Wall thickness in centimetres', String(G.wall))}<span class="vsep"></span>${cell('base', 'Base', d.base_cm, 'Base thickness in centimetres', String(G.base))}</span></div>
    <div class="row"><span class="grow">Has a handle</span>${toggle(`${prefix}-handle`, handle)}</div>
    ${handle ? `<div class="row"><span class="row-value">${cell('hl', 'L', d.handle_l_cm, 'Handle length in centimetres')}<span class="vsep"></span>${cell('hw', 'W', d.handle_w_cm, 'Handle width in centimetres')}<span class="vsep"></span>${cell('ht', 'T', d.handle_t_cm, 'Handle thickness in centimetres')}</span></div>
    <div class="row"><label class="row-label" for="${prefix}-hg">Handle weight</label><span class="row-value"><input class="row-input num" id="${prefix}-hg" inputmode="decimal" placeholder="0" value="${fmtNum(d.handle_weight_g)}" aria-label="Handle wet weight in grams"><span class="unit">g</span></span></div>` : ''}`;
}

/** Đọc các ô vào d (ô trống thành null). */
export function readShapeRows(host, prefix, d) {
  for (const [k, key] of KEYS) {
    const input = host.querySelector(`#${prefix}-${k}`);
    if (!input) continue;
    const n = num(input.value);
    d[key] = n > 0 ? n : null;
  }
}

/** Gắn công tắc quai và hai nút Wet/Fired. collect() đọc các ô trước khi đổi; redraw() vẽ lại. */
export function bindShapeRows(host, prefix, d, collect, redraw) {
  const h = host.querySelector(`#${prefix}-handle`);
  if (h) h.onchange = () => { collect(); d.has_handle = h.checked; redraw(); };
  bindSegmented(host, `${prefix}-wstage`, (v) => { collect(); d.weight_stage = v; redraw(); });
  bindSegmented(host, `${prefix}-dstage`, (v) => { collect(); d.dim_stage = v; redraw(); });
}
