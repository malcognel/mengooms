// Overlays: stackable sheets, anchored popover menus, alert/confirm dialogs and the toast.
import { esc } from '../core/dom.js?v=2b3a161763';
import { icon } from './icons.js?v=2b3a161763';
import { Images } from '../core/images.js?v=2b3a161763';

const sheets = [];
let activeMenu = null;
let toastTimer = null;

// ---------- Sheet ----------
/**
 * Open a modal sheet. `body` is HTML; wire it up in `onMount(el, handle)`.
 * `onConfirm(handle)` may return false (or throw) to keep the sheet open.
 */
export function openSheet({
  title, body, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel, onMount,
  size = 'medium', extraHeader = '', autofocus = true, confirmDiscard = true,
}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet ${size === 'large' ? 'sheet--large' : ''}${size === 'compact' ? ' sheet--compact' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-header">
        <button type="button" class="sheet-btn sheet-cancel">${esc(cancelLabel)}</button>
        <div class="sheet-title">${esc(title)}</div>
        <div class="sheet-header-right">
          ${extraHeader}
          ${confirmLabel ? `<button type="button" class="sheet-btn sheet-btn--confirm sheet-confirm">${esc(confirmLabel)}</button>` : '<span></span>'}
        </div>
      </div>
      <div class="sheet-body">${body}</div>
    </div>`;
  document.body.append(backdrop);
  document.body.classList.add('sheet-open');

  const el = backdrop.querySelector('.sheet');
  const confirmBtn = el.querySelector('.sheet-confirm');
  const cancelBtn = el.querySelector('.sheet-cancel');
  // Theo dõi thay đổi: người dùng gõ, chọn (input, change) hoặc nội dung tự vẽ lại sau khi mở (thêm ảnh, lớp men...).
  let dirty = false, asking = false;
  let edits = 0; // đếm lần người dùng gõ/chọn, để biết có sửa xen vào lúc đang chờ không
  el.addEventListener('input', () => { dirty = true; edits++; }, true);
  el.addEventListener('change', () => { dirty = true; edits++; }, true);
  // Nội dung đổi (thêm ảnh, thêm lớp men...) chỉ tính là thay đổi khi người dùng đã bấm hoặc gõ trong sheet; vẽ lại tự động (tải dữ liệu, ảnh lỗi) thì không.
  let touched = false;
  const touch = () => { touched = true; };
  el.addEventListener('pointerdown', touch, true);
  el.addEventListener('keydown', touch, true);
  const dirtyObserver = new MutationObserver(() => { if (touched) dirty = true; });
  dirtyObserver.observe(el.querySelector('.sheet-body'), { childList: true, subtree: true });

  const handle = {
    el,
    close() {
      backdrop.remove();
      const i = sheets.indexOf(handle);
      if (i >= 0) sheets.splice(i, 1);
      if (!sheets.length) document.body.classList.remove('sheet-open');
    },
    cancel() { onCancel?.(handle); handle.close(); },
    /**
     * Đóng do bấm ra ngoài hoặc Esc (dễ bấm nhầm): sheet có nút xác nhận mà đã có thay đổi thì hỏi trước khi bỏ.
     * Nút Cancel trong sheet là chủ ý nên đóng thẳng.
     */
    async requestCancel() {
      if (!confirmDiscard || !confirmBtn || !dirty || asking || confirmBtn.classList.contains('is-busy')) { handle.cancel(); return; }
      asking = true;
      const ask = confirmDialog('Discard changes?', 'What you entered will be lost.', 'Discard', true);
      document.querySelector('.alert-backdrop .role-cancel')?.focus(); // Enter nhầm thì giữ lại, không bỏ
      const ok = await ask;
      asking = false;
      if (ok && sheets.includes(handle)) handle.cancel();
    },
    isDirty() { return dirty; },
    editCount() { return edits; },
    /** Đặt lại cờ "đã sửa" sau lần vẽ lại do thao tác đã lưu ngay (không tính là thay đổi chưa lưu).
     *  Gọi liền sau lần vẽ lại, không có await xen giữa: takeRecords bỏ mọi thay đổi DOM đang chờ. */
    setDirty(v) { dirtyObserver.takeRecords(); dirty = !!v; },
    setConfirmEnabled(on) { if (confirmBtn) confirmBtn.disabled = !on; },
    setConfirmLabel(text) { if (confirmBtn) confirmBtn.textContent = text; },
    setCancelLabel(text) { cancelBtn.textContent = text; },
    setBusy(busy) {
      if (!confirmBtn) return;
      confirmBtn.disabled = busy;
      confirmBtn.classList.toggle('is-busy', busy);
    },
  };
  sheets.push(handle);

  cancelBtn.onclick = () => handle.cancel();
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop && !activeMenu) handle.requestCancel(); }); // đang mở menu thì bấm ra ngoài chỉ đóng menu
  if (confirmBtn) {
    confirmBtn.onclick = async () => {
      if (confirmBtn.disabled) return;
      let keepOpen = false;
      try {
        keepOpen = onConfirm ? (await onConfirm(handle)) === false : false;
      } catch (e) {
        keepOpen = true;
        handle.setBusy(false);
        toast(e.message || 'Something went wrong');
      }
      if (!keepOpen) handle.close();
    };
  }

  onMount?.(el, handle);
  const first = el.querySelector('.sheet-body input:not([type=file]), .sheet-body textarea, .sheet-body select');
  if (first && autofocus) setTimeout(() => first.focus(), 30);
  return handle;
}

const topSheet = () => sheets[sheets.length - 1];

// ---------- Menu ----------
/** Từ lúc menu có từ chừng này mục trở lên thì hiện ô tìm (và ô <select> dài mở menu có ô tìm). */
const MENU_SEARCH_MIN = 7;

/** Chữ thường, bỏ dấu tiếng Việt, để "men" khớp "Mén", "do" khớp "Đỏ". */
const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Chuỗi để tìm: các từ cách nhau một dấu cách, có dấu cách ở đầu để so khớp phần đầu từ. */
const wordText = (t) => ` ${fold(t).replace(/[^a-z0-9]+/g, ' ').trim()}`;

/**
 * Popover menu anchored to `anchor`.
 * sections: [{ title?, items: [{ label, sublabel?, icon?, selected?, destructive?, onSelect }] }]
 * Menu có từ MENU_SEARCH_MIN mục trở lên thì có ô tìm ở đầu (lọc theo tên và chú thích, không có thì theo cả tên nhóm; Enter chọn mục đầu).
 */
let nextAnchor = null;
/** Chuột phải: lần openMenu kế tiếp (ngay trong lúc gọi) dùng điểm neo này, menu mở tại con trỏ. */
export function armMenuAt(anchor) {
  nextAnchor = anchor;
  setTimeout(() => { nextAnchor = null; }, 0); // lần bấm không mở menu thì thôi
}

export function openMenu(anchor, sections, { align = 'right', search } = {}) {
  if (nextAnchor) { anchor = nextAnchor; nextAnchor = null; }
  if (anchor.menuAlign) align = anchor.menuAlign; // điểm neo ảo (chuột phải) mở menu về bên phải con trỏ
  closeMenu();
  const shown = sections.filter((s) => s.items.length);
  const total = shown.reduce((n, s) => n + s.items.length, 0);
  const withSearch = search ?? total >= MENU_SEARCH_MIN;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `${withSearch ? `<div class="menu-search">${icon('search', 14)}<input type="search" placeholder="Search…" aria-label="Search the list" autocomplete="off" spellcheck="false"></div>` : ''}
    ${shown.map((s, si) => `<div class="menu-group" data-s="${si}">
    ${s.title ? `<div class="menu-section">${esc(s.title)}</div>` : si > 0 ? '<div class="menu-divider"></div>' : ''}
    ${s.items.map((it, ii) => `
      <button type="button" class="menu-item ${it.selected ? 'is-selected' : ''} ${it.destructive ? 'is-destructive' : ''}" role="menuitem" data-s="${si}" data-i="${ii}" data-l="${esc(wordText(`${it.label} ${it.sublabel || ''}`))}" data-q="${esc(wordText(`${it.label} ${it.sublabel || ''} ${s.title || ''}`))}">
        <span class="menu-check">${it.selected ? '&#10003;' : ''}</span>
        ${it.icon ? `<span class="menu-icon">${icon(it.icon, 16)}</span>` : ''}
        ${it.thumb !== undefined ? `<span class="menu-thumb">${Images.tag(it.thumb)}</span>` : ''}
        <span class="menu-label">${esc(it.label)}${it.sublabel ? `<span class="menu-sub">${esc(it.sublabel)}</span>` : ''}</span>
      </button>`).join('')}</div>`).join('')}
    ${withSearch ? '<div class="menu-empty" hidden>No matches</div>' : ''}`;
  document.body.append(menu);
  if (menu.querySelector('.menu-thumb')) Images.hydrate(menu);

  // Place under the anchor, or above it when there is little room below.
  const r = anchor.getBoundingClientRect();
  const width = Math.min(menu.offsetWidth, window.innerWidth - 16);
  const left = Math.max(8, Math.min(align === 'right' ? r.right - width : r.left, window.innerWidth - width - 8));
  const below = window.innerHeight - r.bottom - 12;
  const above = r.top - 12;
  const up = below < 220 && above > below;
  menu.style.left = `${left}px`;
  menu.style.maxHeight = `${Math.max(160, up ? above : below)}px`;
  if (up) menu.style.bottom = `${window.innerHeight - r.top + 4}px`;
  else menu.style.top = `${r.bottom + 4}px`;

  const pick = (btn) => {
    const item = shown[+btn.dataset.s].items[+btn.dataset.i];
    closeMenu();
    item.onSelect?.();
  };
  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('.menu-item');
    if (!btn) return;
    e.stopPropagation();
    pick(btn);
  });

  const input = menu.querySelector('.menu-search input');
  if (input) {
    menu.style.width = `${width}px`; // giữ bề rộng khi lọc bớt mục
    const visible = () => [...menu.querySelectorAll('.menu-item')].filter((b) => !b.hidden);
    input.addEventListener('input', () => {
      const q = wordText(input.value).trim();
      const terms = q.split(' ').filter(Boolean);
      // Ưu tiên khớp tên mục; chỉ khi không mục nào khớp mới tính cả tên nhóm (ví dụ "drinkware cup").
      // Mỗi từ gõ vào khớp phần đầu một từ trong mục: "am" khớp "Ấm trà", không khớp "Ramen".
      const items = [...menu.querySelectorAll('.menu-item')];
      const hit = (b, key) => terms.every((w) => b.dataset[key].includes(` ${w}`));
      const key = items.some((b) => hit(b, 'l')) ? 'l' : 'q';
      items.forEach((b) => { b.hidden = !hit(b, key); });
      menu.querySelectorAll('.menu-group').forEach((g) => { g.hidden = !g.querySelector('.menu-item:not([hidden])'); });
      // Khi đang lọc thì bỏ vạch ngăn giữa các nhóm cho gọn.
      menu.querySelectorAll('.menu-divider').forEach((d) => { d.hidden = !!q; });
      menu.querySelector('.menu-empty').hidden = visible().length > 0;
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); const first = visible()[0]; if (first) pick(first); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); visible()[0]?.focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); anchor.focus?.(); }
    });
  }

  const first = menu.querySelector('.is-selected') || menu.querySelector('.menu-item');
  // Chuột: con trỏ vào ô tìm luôn. Cảm ứng: không tự bật bàn phím, chỉ cuộn tới mục đang chọn.
  if (input && window.matchMedia?.('(pointer: fine)').matches) input.focus({ preventScroll: true });
  else first?.focus({ preventScroll: true });
  first?.classList.contains('is-selected') && first.scrollIntoView({ block: 'nearest' });

  activeMenu = { menu, anchor };
  setTimeout(() => document.addEventListener('mousedown', outsideMenu), 0);
}

/**
 * Ô <select> có từ MENU_SEARCH_MIN lựa chọn trở lên: bấm chuột hoặc chạm thì mở menu có ô tìm thay cho danh sách gốc.
 * Bàn phím (Tab rồi phím mũi tên) vẫn dùng danh sách gốc. Chọn xong thì gán value và phát 'input', 'change' như bình thường.
 */
export function enableSelectSearch() {
  const open = (sel) => {
    const opts = [...sel.options].filter((o) => !o.hidden);
    openMenu(sel, [{ items: opts.map((o) => ({
      label: o.textContent, selected: o.selected && (o.value !== '' || sel.selectedIndex === o.index),
      onSelect: () => {
        if (o.disabled) return;
        sel.value = o.value;
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      },
    })) }], { align: 'left', search: true });
  };
  const handler = (e) => {
    const sel = e.target.closest?.('select');
    if (!sel || sel.disabled || sel.multiple || sel.options.length < MENU_SEARCH_MIN || e.button > 0) return;
    e.preventDefault();
    if (activeMenu?.anchor === sel) { closeMenu(); return; }
    sel.focus({ preventScroll: true });
    open(sel);
  };
  document.addEventListener('pointerdown', handler, true);
  // Một số trình duyệt mở danh sách gốc ở mousedown dù pointerdown đã chặn.
  document.addEventListener('mousedown', (e) => { if (e.target.closest?.('select')?.options.length >= MENU_SEARCH_MIN) e.preventDefault(); }, true);
}

function outsideMenu(e) {
  if (!activeMenu) return;
  const { menu, anchor } = activeMenu;
  if (!menu.contains(e.target) && !anchor.contains(e.target)) closeMenu();
}

export function closeMenu() {
  activeMenu?.menu.remove();
  activeMenu = null;
  document.removeEventListener('mousedown', outsideMenu);
}

// ---------- Alert / confirm ----------
/** buttons: [{ label, role?: 'cancel'|'destructive'|'default', onClick? }] → resolves to the pressed label. */
export function alertDialog({ title, message = '', buttons = [{ label: 'OK' }] }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-backdrop alert-backdrop';
    wrap.innerHTML = `
      <div class="alert" role="alertdialog" aria-modal="true">
        <div class="alert-title">${esc(title)}</div>
        ${message ? `<div class="alert-message">${esc(message)}</div>` : ''}
        <div class="alert-buttons ${buttons.length > 2 ? 'is-stacked' : ''}">
          ${buttons.map((b, i) => `<button type="button" class="alert-btn ${b.role ? `role-${b.role}` : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}
        </div>
      </div>`;
    document.body.append(wrap);
    wrap.querySelectorAll('.alert-btn').forEach((btn) => {
      btn.onclick = () => {
        const b = buttons[+btn.dataset.i];
        wrap.remove();
        b.onClick?.();
        resolve(b.label);
      };
    });
    (wrap.querySelector('.role-default') || wrap.querySelector('.alert-btn:last-child'))?.focus();
  });
}

/** Resolves true when the confirm button is pressed. */
export function confirmDialog(title, message, confirmLabel = 'OK', destructive = false) {
  return new Promise((resolve) => {
    alertDialog({
      title, message,
      buttons: [
        { label: 'Cancel', role: 'cancel', onClick: () => resolve(false) },
        { label: confirmLabel, role: destructive ? 'destructive' : 'default', onClick: () => resolve(true) },
      ],
    });
  });
}

// ---------- Toast ----------
export function toast(message, ms = 3000) {
  let node = document.getElementById('toast');
  if (!node) {
    node = document.createElement('div');
    node.id = 'toast';
    node.className = 'toast';
    node.setAttribute('role', 'status');
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add('hidden'), ms);
}

// Escape closes the topmost layer: menu, then alert (as Cancel), then sheet; nothing open: page-level event 'app:escape' (thoát chế độ chọn nhiều...).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (activeMenu) { closeMenu(); return; }
  const alertEl = document.querySelector('.alert-backdrop');
  if (alertEl) { alertEl.querySelector('.role-cancel')?.click(); return; }
  if (topSheet()) { topSheet().requestCancel(); return; }
  document.dispatchEvent(new CustomEvent('app:escape'));
});
