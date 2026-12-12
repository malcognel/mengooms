// Chọn nhiều thẻ dùng chung cho Glazes, Clays, Test Tiles (2026-12-06): kéo khung hoặc bấm nút tick, thanh Actions ở đáy (Export, Delete).
// Làm bằng DOM nên không phải sửa mẫu thẻ của từng trang. Trang gọi ms.bind(box) sau mỗi lần vẽ lại danh sách.
// My Pieces có bản riêng (chọn nhiều + Combine, Add Glaze...) trong js/views/projects.js, vẫn dùng chung bindMarquee và .pj-check.
import { icon } from './icons.js?v=03df5b6e7d';
import { openMenu, confirmDialog, toast } from './overlay.js?v=03df5b6e7d';
import { bindMarquee } from './marquee-select.js?v=03df5b6e7d';
import { exportSelected } from './excel-ui.js?v=03df5b6e7d';
import { showSelectBar, removeSelectBar } from './select-bar.js?v=03df5b6e7d';
import { setSelectionContext, clearSelectionContext } from './context-menu.js?v=03df5b6e7d';

/**
 * onDelete(ids, bump): gọi bump() sau mỗi mục xóa xong để báo đúng số lượng khi lỗi giữa chừng.
 * @param {{cardSel:string, idOf:(card:HTMLElement)=>string, noun:string, exportKey?:string,
 *   deleteMessage?:string, onDelete?:(ids:string[])=>Promise<number>, onChange:()=>void, extraItems?:(ids:string[])=>object[], canSelect?:(card:HTMLElement)=>boolean}} o
 *   noun: tên số ít, ví dụ "glaze". onDelete trả số mục đã xóa; không truyền thì không có mục Delete (Combinations chỉ ẩn). onChange: trang vẽ lại sau khi xóa.
 *   extraItems(ids): các mục menu thêm vào Actions (ví dụ "Hide selected" của Combinations).
 */
export function createMultiSelect({ cardSel, idOf, noun, exportKey, deleteMessage, onDelete, onChange, extraItems, canSelect = () => true }) {
  let active = false, sel = new Set(), box = null;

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

  // Chuột phải khi đang chọn: mở menu Actions tại con trỏ (js/ui/context-menu.js).
  const ctxSel = {
    get box() { return box; }, cardSel, count: () => sel.size,
    selectOnly: (c) => { if (canSelect(c) && !sel.has(idOf(c))) { sel = new Set([idOf(c)]); paint(); } },
    openActions: (a) => actions(a),
  };

  function drawBar() {
    if (!active) { removeSelectBar(); clearSelectionContext(ctxSel); return; }
    setSelectionContext(ctxSel);
    const n = sel.size, all = selectable();
    showSelectBar(box, {
      count: n, allOn: n > 0 && n >= all.length,
      onCancel: end,
      onAll: () => { sel = n >= all.length ? new Set() : new Set(all); paint(); },
      onActions: actions,
    });
  }

  function actions(anchor) {
    const ids = [...sel];
    openMenu(anchor, [
      ...(exportKey ? [{ items: [{ label: 'Export selected (.xlsx)', onSelect: () => exportSelected(exportKey, new Set(ids)) }] }] : []),
      ...(extraItems ? [{ items: extraItems(ids) }] : []),
      ...(onDelete ? [{ items: [{ label: 'Delete', destructive: true, onSelect: () => remove(ids) }] }] : []),
    ]);
  }

  async function remove(ids) {
    if (!ids.length) return;
    const msg = deleteMessage || 'This cannot be undone.';
    if (!(await confirmDialog(`Delete ${plural(ids.length)}?`, msg, 'Delete', true))) return;
    let done = 0;
    try { await onDelete(ids, () => { done += 1; if (ids.length > 1) toast(`Deleting ${done}/${ids.length}…`, 60000); }); toast(`Deleted ${done}`); } catch (e) { toast(`Deleted ${done} of ${ids.length}, then failed: ${e.message || 'error'}`, 5000); }
    end();
    onChange();
  }

  const onKey = () => end(); // Esc (sự kiện app:escape từ overlay.js, chỉ phát khi không còn menu, hộp thoại hay sheet)

  function start() {
    if (active) return;
    active = true; sel = new Set();
    document.body.classList.add('is-multiselect');
    window.addEventListener('hashchange', end);
    document.addEventListener('app:escape', onKey);
    paint();
  }

  function end() {
    if (!active) return;
    active = false; sel = new Set();
    document.body.classList.remove('is-multiselect');
    window.removeEventListener('hashchange', end);
    document.removeEventListener('app:escape', onKey);
    paint();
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
