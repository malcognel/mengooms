// Chọn nhiều thẻ dùng chung cho Glazes, Clays, Test Tiles (2026-12-06): kéo khung hoặc bấm nút tick, thanh Actions ở đáy (Export, Delete).
// Làm bằng DOM nên không phải sửa mẫu thẻ của từng trang. Trang gọi ms.bind(box) sau mỗi lần vẽ lại danh sách.
// My Pieces có bản riêng (chọn nhiều + Combine, Add Glaze...) trong js/views/projects.js, vẫn dùng chung bindMarquee và .pj-check.
import { icon } from './icons.js?v=25784ad146';
import { openMenu, confirmDialog, toast } from './overlay.js?v=25784ad146';
import { bindMarquee } from './marquee-select.js?v=25784ad146';
import { exportSelected } from './excel-ui.js?v=25784ad146';

/**
 * onDelete(ids, bump): gọi bump() sau mỗi mục xóa xong để báo đúng số lượng khi lỗi giữa chừng.
 * @param {{cardSel:string, idOf:(card:HTMLElement)=>string, noun:string, exportKey?:string,
 *   deleteMessage?:string, onDelete:(ids:string[])=>Promise<number>, onChange:()=>void, canSelect?:(card:HTMLElement)=>boolean}} o
 *   noun: tên số ít, ví dụ "glaze". onDelete trả số mục đã xóa. onChange: trang vẽ lại sau khi xóa.
 */
export function createMultiSelect({ cardSel, idOf, noun, exportKey, deleteMessage, onDelete, onChange, canSelect = () => true }) {
  let active = false, sel = new Set(), box = null, bar = null;

  const cards = () => (box && box.isConnected ? [...box.querySelectorAll(cardSel)] : []);
  const selectable = () => cards().filter(canSelect).map(idOf);
  const plural = (n) => `${n} ${noun}${n === 1 ? '' : 's'}`;

  function paint() {
    cards().forEach((c) => {
      const on = active && sel.has(idOf(c));
      c.classList.toggle('is-selected', on);
      let tick = c.querySelector(':scope > .pj-check');
      if (active && !tick && canSelect(c)) { c.insertAdjacentHTML('afterbegin', `<span class="pj-check">${icon('check', 14)}</span>`); tick = c.querySelector(':scope > .pj-check'); }
      if (!active && tick) tick.remove();
      tick?.classList.toggle('is-on', on);
      if (active) c.setAttribute('aria-checked', String(on)); else c.removeAttribute('aria-checked');
    });
    drawBar();
  }

  function drawBar() {
    if (!active) { bar?.remove(); bar = null; return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ms-bar'; bar.className = 'pj-combine-bar';
      document.body.append(bar);
    }
    const n = sel.size, all = selectable();
    bar.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" data-ms="cancel">Cancel</button>
      <button type="button" class="btn btn-secondary btn-sm" data-ms="all">${n && n >= all.length ? 'None' : 'All'}</button>
      <span>${n} selected</span>
      <button type="button" class="btn btn-primary btn-sm" data-ms="go" ${n ? '' : 'disabled'} aria-haspopup="menu">Actions</button>`;
    bar.querySelector('[data-ms="cancel"]').onclick = end;
    bar.querySelector('[data-ms="all"]').onclick = () => { sel = n >= all.length ? new Set() : new Set(all); paint(); };
    bar.querySelector('[data-ms="go"]').onclick = (e) => actions(e.currentTarget);
  }

  function actions(anchor) {
    const ids = [...sel];
    openMenu(anchor, [
      ...(exportKey ? [{ items: [{ label: 'Export selected (.xlsx)', onSelect: () => exportSelected(exportKey, new Set(ids)) }] }] : []),
      { items: [{ label: 'Delete', destructive: true, onSelect: () => remove(ids) }] },
    ]);
  }

  async function remove(ids) {
    if (!ids.length) return;
    const msg = deleteMessage || 'This cannot be undone.';
    if (!(await confirmDialog(`Delete ${plural(ids.length)}?`, msg, 'Delete', true))) return;
    let done = 0;
    try { await onDelete(ids, () => { done += 1; }); toast(`Deleted ${done}`); } catch (e) { toast(`Deleted ${done} of ${ids.length}, then failed: ${e.message || 'error'}`, 5000); }
    end();
    onChange();
  }

  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.sheet-backdrop, .alert-backdrop, .menu')) end(); };

  function start() {
    if (active) return;
    active = true; sel = new Set();
    document.body.classList.add('is-multiselect');
    window.addEventListener('hashchange', end);
    window.addEventListener('keydown', onKey);
    paint();
  }

  function end() {
    if (!active && !bar) return;
    active = false; sel = new Set();
    document.body.classList.remove('is-multiselect');
    window.removeEventListener('hashchange', end);
    window.removeEventListener('keydown', onKey);
    paint();
    bar?.remove(); bar = null;
  }

  function toggle(card) {
    if (!canSelect(card)) return;
    const id = idOf(card);
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    paint();
  }

  /** Gọi sau mỗi lần vẽ lại danh sách trong `list`. */
  function bind(list) {
    if (box && box !== list) { box.removeEventListener('click', onClick, true); box.removeEventListener('keydown', onEnter, true); }
    box = list;
    box.removeEventListener('click', onClick, true); box.removeEventListener('keydown', onEnter, true);
    box.addEventListener('click', onClick, true); box.addEventListener('keydown', onEnter, true);
    bindMarquee(box, {
      cardSel, idOf, canSelect, getSelected: () => sel,
      onCommit: (ids) => { if (!ids.size && !active) return; start(); sel = new Set(ids); paint(); },
    });
    if (active) { sel = new Set([...sel].filter((id) => selectable().includes(id))); paint(); } // danh sách đổi (lọc, tìm kiếm) thì bỏ thẻ đã ẩn
  }

  // Đang chọn thì bấm thẻ (hoặc Enter) là thêm/bỏ thẻ, không mở popup.
  function onClick(e) {
    if (!active) return;
    const card = e.target.closest(cardSel);
    if (!card || !box.contains(card)) return;
    if (e.target.closest('[data-tt-seg], .tt-group-head, .segmented')) return;
    e.stopPropagation(); e.preventDefault();
    toggle(card);
  }
  function onEnter(e) {
    if (!active || (e.key !== 'Enter' && e.key !== ' ')) return;
    const card = e.target.closest(cardSel);
    if (!card || e.target !== card) return;
    e.stopPropagation(); e.preventDefault();
    toggle(card);
  }

  return { bind, start, end, get active() { return active; } };
}
