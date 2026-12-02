// Overlays: stackable sheets, anchored popover menus, alert/confirm dialogs and the toast.
import { esc } from '../core/dom.js';
import { icon } from './icons.js';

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
  size = 'medium', extraHeader = '', autofocus = true,
}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet ${size === 'large' ? 'sheet--large' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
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

  const handle = {
    el,
    close() {
      backdrop.remove();
      const i = sheets.indexOf(handle);
      if (i >= 0) sheets.splice(i, 1);
      if (!sheets.length) document.body.classList.remove('sheet-open');
    },
    cancel() { onCancel?.(handle); handle.close(); },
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
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) handle.cancel(); });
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

export const topSheet = () => sheets[sheets.length - 1];

// ---------- Menu ----------
/**
 * Popover menu anchored to `anchor`.
 * sections: [{ title?, items: [{ label, sublabel?, icon?, selected?, destructive?, onSelect }] }]
 */
export function openMenu(anchor, sections, { align = 'right' } = {}) {
  closeMenu();
  const shown = sections.filter((s) => s.items.length);
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = shown.map((s, si) => `
    ${s.title ? `<div class="menu-section">${esc(s.title)}</div>` : si > 0 ? '<div class="menu-divider"></div>' : ''}
    ${s.items.map((it, ii) => `
      <button type="button" class="menu-item ${it.selected ? 'is-selected' : ''} ${it.destructive ? 'is-destructive' : ''}" role="menuitem" data-s="${si}" data-i="${ii}">
        <span class="menu-check">${it.selected ? '&#10003;' : ''}</span>
        ${it.icon ? `<span class="menu-icon">${icon(it.icon, 16)}</span>` : ''}
        <span class="menu-label">${esc(it.label)}${it.sublabel ? `<span class="menu-sub">${esc(it.sublabel)}</span>` : ''}</span>
      </button>`).join('')}`).join('');
  document.body.append(menu);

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

  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('.menu-item');
    if (!btn) return;
    e.stopPropagation();
    const item = shown[+btn.dataset.s].items[+btn.dataset.i];
    closeMenu();
    item.onSelect?.();
  });
  const first = menu.querySelector('.is-selected') || menu.querySelector('.menu-item');
  first?.focus({ preventScroll: true });
  first?.classList.contains('is-selected') && first.scrollIntoView({ block: 'nearest' });

  activeMenu = { menu, anchor };
  setTimeout(() => document.addEventListener('mousedown', outsideMenu), 0);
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

// Escape closes the topmost layer: menu, then alert (as Cancel), then sheet.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (activeMenu) { closeMenu(); return; }
  const alertEl = document.querySelector('.alert-backdrop');
  if (alertEl) { alertEl.querySelector('.role-cancel')?.click(); return; }
  topSheet()?.cancel();
});
