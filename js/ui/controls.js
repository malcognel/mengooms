// Small form controls rendered as markup, with matching binders.
import { esc } from '../core/dom.js?v=806766a2bf';
import { icon } from './icons.js?v=806766a2bf';

export function toggle(id, on) {
  return `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="switch-track"></span></label>`;
}

export function segmented(name, options, value, cls = '') {
  return `<div class="segmented ${cls}" role="radiogroup" data-name="${name}">
    ${options.map((o) => {
      const v = typeof o === 'string' ? o : o.value;
      const l = typeof o === 'string' ? o : o.label;
      return `<button type="button" role="radio" aria-checked="${v === value}" class="${v === value ? 'active' : ''}" data-value="${esc(v)}">${esc(l)}</button>`;
    }).join('')}
  </div>`;
}

export function bindSegmented(root, name, onChange) {
  const seg = root.querySelector(`.segmented[data-name="${name}"]`);
  if (!seg) return;
  seg.querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      seg.querySelectorAll('button').forEach((x) => { x.classList.remove('active'); x.setAttribute('aria-checked', 'false'); });
      b.classList.add('active');
      b.setAttribute('aria-checked', 'true');
      onChange(b.dataset.value);
    };
  });
}

/** Minus/plus pair; `data-d` carries the step. Read the current value from `value`. */
export function stepper(id, value, min, max) {
  return `<span class="stepper" id="${id}" data-value="${value}">
    <button type="button" class="stepper-btn minus" data-d="-1" aria-label="Decrease" ${value <= min ? 'disabled' : ''}>${icon('minusCircle', 24)}</button>
    <button type="button" class="stepper-btn plus" data-d="1" aria-label="Increase" ${value >= max ? 'disabled' : ''}>${icon('plusCircle', 24)}</button>
  </span>`;
}

export function bindStepper(root, id, min, max, onChange) {
  const s = root.querySelector(`#${id}`);
  if (!s) return;
  s.querySelectorAll('[data-d]').forEach((b) => {
    b.onclick = () => onChange(Math.max(min, Math.min(max, Number(s.dataset.value) + Number(b.dataset.d))));
  });
}

/**
 * Số lớp men (coats) dạng nút 1 2 3 4 X (2026-12-04). X = nhiều hơn 4: hiện thêm hàng +/- cho 5 đến 10.
 * Dùng cùng bindCoats(root, id, value, onChange).
 */
export const COATS_MAX = 10;
export function coatsRows(id, value, label = 'Coats') {
  const v = Math.max(1, Math.min(COATS_MAX, Number(value) || 1));
  const opts = [1, 2, 3, 4].map(String).concat('X');
  const sel = v > 4 ? 'X' : String(v);
  return `<div class="row"><span>${esc(label)}</span>${segmented(id, opts, sel, 'segmented--coats')}</div>
    ${v > 4 ? `<div class="row"><span>More coats</span><span class="row-value"><span class="unit">${v}</span>${stepper(`${id}-more`, v, 5, COATS_MAX)}</span></div>` : ''}`;
}

export function bindCoats(root, id, value, onChange) {
  bindSegmented(root, id, (x) => onChange(x === 'X' ? Math.max(5, Number(value) || 5) : Number(x)));
  bindStepper(root, `${id}-more`, 5, COATS_MAX, onChange);
}

/** Native select as a labelled field. */
export function selectField(id, options, value, cls = 'field') {
  return `<select class="${cls}" id="${id}">${options.map((o) => `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
}

/** '' → null; otherwise the number, or null when it is not one. */
export function num(v) {
  if (v === '' || v === null || v === undefined) return null;
  // Cân nặng, kích thước, số lượng: nhận cả dấu phẩy thập phân kiểu Việt Nam ("0,8" là 0.8). Không coi dấu chấm là ngăn hàng nghìn.
  const s = String(v).trim();
  const n = Number(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s);
  return Number.isFinite(n) ? n : null;
}

/** Number for an input's value: blank for null and 0. */
export const fmtNum = (v) => (v === null || v === undefined || v === 0 ? '' : String(v));
