const UI = {
  _sheets: [],

  escape(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  // Stackable modal sheet. Returns a handle; the body is plain HTML wired up in onMount.
  sheet({ title, body, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel, onMount, size = 'medium', extraHeader = '', autofocus = true }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    backdrop.innerHTML = `
      <div class="sheet sheet-${size}" role="dialog" aria-modal="true" aria-label="${this.escape(title)}">
        <div class="sheet-header">
          <button type="button" class="sheet-btn sheet-cancel">${this.escape(cancelLabel)}</button>
          <div class="sheet-title">${this.escape(title)}</div>
          <div class="sheet-header-right">
            ${extraHeader}
            ${confirmLabel ? `<button type="button" class="sheet-btn sheet-confirm">${this.escape(confirmLabel)}</button>` : '<span class="sheet-btn-spacer"></span>'}
          </div>
        </div>
        <div class="sheet-body">${body}</div>
      </div>`;
    document.body.appendChild(backdrop);
    document.body.classList.add('sheet-open');

    const el = backdrop.querySelector('.sheet');
    const confirmBtn = el.querySelector('.sheet-confirm');
    const handle = {
      el,
      close: () => {
        backdrop.remove();
        this._sheets = this._sheets.filter(s => s !== handle);
        if (!this._sheets.length) document.body.classList.remove('sheet-open');
      },
      setConfirmEnabled: (on) => { if (confirmBtn) confirmBtn.disabled = !on; },
      setConfirmLabel: (label) => { if (confirmBtn) confirmBtn.textContent = label; },
      setCancelLabel: (label) => { el.querySelector('.sheet-cancel').textContent = label; },
      setBusy: (busy) => {
        if (!confirmBtn) return;
        confirmBtn.disabled = busy;
        confirmBtn.classList.toggle('is-busy', busy);
      },
    };
    this._sheets.push(handle);

    el.querySelector('.sheet-cancel').onclick = () => { onCancel && onCancel(handle); handle.close(); };
    if (confirmBtn) {
      confirmBtn.onclick = async () => {
        if (confirmBtn.disabled) return;
        const result = onConfirm ? await onConfirm(handle) : true;
        if (result !== false) handle.close();
      };
    }
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) { onCancel && onCancel(handle); handle.close(); }
    });
    if (onMount) onMount(el, handle);
    const first = el.querySelector('.sheet-body input:not([type=file]), .sheet-body textarea, .sheet-body select');
    if (first && size !== 'full' && autofocus) setTimeout(() => first.focus(), 30);
    return handle;
  },

  topSheet() {
    return this._sheets[this._sheets.length - 1];
  },

  // Dropdown menu anchored to a button. sections: [{ title?, items: [{ label, sublabel?, selected?, onSelect }] }]
  menu(anchor, sections, { align = 'right' } = {}) {
    this.closeMenu();
    const menu = document.createElement('div');
    menu.className = 'pp-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = sections.filter(s => s.items.length).map((s, si) => `
      ${s.title ? `<div class="pp-menu-section">${this.escape(s.title)}</div>` : (si > 0 ? '<div class="pp-menu-divider"></div>' : '')}
      ${s.items.map((it, ii) => `
        <button type="button" class="pp-menu-item ${it.selected ? 'is-selected' : ''} ${it.destructive ? 'is-destructive' : ''}" role="menuitem" data-s="${si}" data-i="${ii}">
          <span class="pp-menu-check">${it.selected ? '&#10003;' : ''}</span>
          ${it.icon ? `<span class="pp-menu-icon">${this.icon(it.icon, 16)}</span>` : ''}
          <span class="pp-menu-label">${this.escape(it.label)}${it.sublabel ? `<span class="pp-menu-sub">${this.escape(it.sublabel)}</span>` : ''}</span>
        </button>`).join('')}
    `).join('');
    document.body.appendChild(menu);

    const r = anchor.getBoundingClientRect();
    const mw = Math.min(menu.offsetWidth, window.innerWidth - 16);
    let left = align === 'right' ? r.right - mw : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - mw - 8));
    const spaceBelow = window.innerHeight - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    menu.style.left = left + 'px';
    menu.style.maxHeight = Math.max(160, openUp ? spaceAbove : spaceBelow) + 'px';
    if (openUp) menu.style.bottom = (window.innerHeight - r.top + 4) + 'px';
    else menu.style.top = (r.bottom + 4) + 'px';

    menu.querySelectorAll('.pp-menu-item').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const item = sections.filter(s => s.items.length)[+btn.dataset.s].items[+btn.dataset.i];
        this.closeMenu();
        item.onSelect && item.onSelect();
      };
    });
    const selected = menu.querySelector('.is-selected') || menu.querySelector('.pp-menu-item');
    if (selected) selected.focus({ preventScroll: true });
    if (selected && selected.classList.contains('is-selected')) selected.scrollIntoView({ block: 'nearest' });

    this._menu = menu;
    this._menuAnchor = anchor;
    setTimeout(() => document.addEventListener('mousedown', this._menuOutside), 0);
  },

  _menuOutside: (e) => {
    if (UI._menu && !UI._menu.contains(e.target) && e.target !== UI._menuAnchor && !UI._menuAnchor.contains(e.target)) UI.closeMenu();
  },

  closeMenu() {
    if (this._menu) this._menu.remove();
    this._menu = null;
    document.removeEventListener('mousedown', this._menuOutside);
  },

  // buttons: [{ label, role?: 'cancel'|'destructive'|'default', onClick? }]
  alert({ title, message = '', buttons = [{ label: 'OK' }] }) {
    if (title === 'Pottery Pro' && window.Track) Track.event('web_upgrade_prompt_shown', { message: message.slice(0, 120), route: window.location.hash.split('/')[0] });
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'sheet-backdrop alert-backdrop';
      wrap.innerHTML = `
        <div class="pp-alert" role="alertdialog" aria-modal="true">
          <div class="pp-alert-title">${this.escape(title)}</div>
          ${message ? `<div class="pp-alert-message">${this.escape(message)}</div>` : ''}
          <div class="pp-alert-buttons ${buttons.length > 2 ? 'stacked' : ''}">
            ${buttons.map((b, i) => `<button type="button" class="pp-alert-btn ${b.role ? 'role-' + b.role : ''}" data-i="${i}">${this.escape(b.label)}</button>`).join('')}
          </div>
        </div>`;
      document.body.appendChild(wrap);
      wrap.querySelectorAll('.pp-alert-btn').forEach(btn => {
        btn.onclick = () => {
          const b = buttons[+btn.dataset.i];
          wrap.remove();
          b.onClick && b.onClick();
          resolve(b.label);
        };
      });
      const def = wrap.querySelector('.role-default') || wrap.querySelector('.pp-alert-btn:last-child');
      def && def.focus();
    });
  },

  confirm(title, message, confirmLabel = 'OK', destructive = false) {
    return new Promise((resolve) => {
      this.alert({
        title, message,
        buttons: [
          { label: 'Cancel', role: 'cancel', onClick: () => resolve(false) },
          { label: confirmLabel, role: destructive ? 'destructive' : 'default', onClick: () => resolve(true) },
        ],
      });
    });
  },

  // Relative time as the Community cards show it.
  timeAgo(dateLike) {
    const d = new Date(dateLike);
    const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    if (s < 2419200) return Math.floor(s / 604800) + 'w ago';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  },

  avatar(url, size = 28) {
    const glyph = `<svg viewBox="0 0 24 24" width="${Math.round(size * 0.4)}" height="${Math.round(size * 0.4)}" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M3 21c0-4.4 4-7.5 9-7.5s9 3.1 9 7.5z"/></svg>`;
    return `<span class="pp-avatar" style="width:${size}px;height:${size}px">${glyph}${url ? `<img src="${this.escape(url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
  },

  icon(name, size = 16) {
    const paths = {
      plus: '<path d="M12 5v14M5 12h14"/>',
      plusCircle: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 7.5v9M7.5 12h9" stroke="var(--bg-card)" stroke-width="2.4"/>',
      minusCircle: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12h9" stroke="var(--bg-card)" stroke-width="2.4"/>',
      xCircle: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="var(--bg-card)" stroke-width="2"/>',
      chevrons: '<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>',
      chevronRight: '<path d="M9 6l6 6-6 6"/>',
      chevronDown: '<path d="M6 9l6 6 6-6"/>',
      chevronUp: '<path d="M6 15l6-6 6 6"/>',
      camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
      photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-9 8"/>',
      swapCamera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2"/>',
      flame: '<path d="M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3 0-5 0-7z"/>',
      heart: '<path d="M12 20s-7-4.4-9-9.2C1.8 7.6 4 4.5 7.2 4.5c2 0 3.4 1.2 4.8 3 1.4-1.8 2.8-3 4.8-3 3.2 0 5.4 3.1 4.2 6.3C19 15.6 12 20 12 20z"/>',
      heartFill: '<path fill="currentColor" d="M12 20s-7-4.4-9-9.2C1.8 7.6 4 4.5 7.2 4.5c2 0 3.4 1.2 4.8 3 1.4-1.8 2.8-3 4.8-3 3.2 0 5.4 3.1 4.2 6.3C19 15.6 12 20 12 20z"/>',
      comment: '<path d="M4 5h16v11H9l-5 4z"/>',
      bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
      bookmarkFill: '<path fill="currentColor" d="M6 3h12v18l-6-4-6 4z"/>',
      bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
      person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
      grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
      list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
      cards: '<rect x="4" y="3.5" width="16" height="7.5" rx="1.5"/><rect x="4" y="13" width="16" height="7.5" rx="1.5"/>',
      download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 15v4h14v-4"/>',
      checkCircle: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12.2l3 3 6-6.4" stroke="var(--bg-card)" stroke-width="2.2"/>',
      filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
      trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
      house: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',
      send: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 16V8M8.5 11.5L12 8l3.5 3.5" stroke="var(--bg-card)" stroke-width="2.2"/>',
      reply: '<path d="M10 8L4 13l6 5M4 13h10a6 6 0 0 1 6 6"/>',
      check: '<path d="M5 12l5 5 9-10"/>',
      stack: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
      cup: '<path d="M5 8h11v6a5 5 0 0 1-10 0z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
      people: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15 14.5c3 0 6 1.8 6 5"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      palette: '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.5-4-8.2-9-8.2z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="10" cy="7" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7" r="1.2" fill="currentColor" stroke="none"/><circle cx="17" cy="10.5" r="1.2" fill="currentColor" stroke="none"/>',
      ellipsisCircle: '<circle cx="12" cy="12" r="9.5"/><circle cx="7.8" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.2" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
      circle: '<circle cx="12" cy="12" r="9"/>',
      crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
      qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-7"/>',
    };
    return `<svg class="pp-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
  },

  toggle(id, on) {
    return `<label class="pp-switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="pp-switch-track"></span></label>`;
  },

  segmented(name, options, value, cls = '') {
    return `<div class="pp-segmented ${cls}" role="radiogroup" data-name="${name}">
      ${options.map(o => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return `<button type="button" role="radio" aria-checked="${v === value}" class="${v === value ? 'active' : ''}" data-value="${this.escape(v)}">${this.escape(l)}</button>`;
      }).join('')}
    </div>`;
  },

  bindSegmented(root, name, onChange) {
    const seg = root.querySelector(`.pp-segmented[data-name="${name}"]`);
    if (!seg) return;
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        seg.querySelectorAll('button').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-checked', 'false'); });
        b.classList.add('active');
        b.setAttribute('aria-checked', 'true');
        onChange(b.dataset.value);
      };
    });
  },

  num(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  },

  fmtNum(v) {
    if (v === null || v === undefined || v === 0) return '';
    return String(v);
  },
};

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (UI._menu) { UI.closeMenu(); return; }
  const alertEl = document.querySelector('.alert-backdrop');
  if (alertEl) { const c = alertEl.querySelector('.role-cancel'); if (c) c.click(); return; }
  const top = UI.topSheet();
  if (top) top.el.querySelector('.sheet-cancel').click();
});

window.UI = UI;
