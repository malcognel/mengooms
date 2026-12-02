// Glaze test tiles — web port of the iOS 5.2 Test Tiles tab (SYNC_CONTRACT.md §18).
// The Glaze Library hosts the tab (GlazesView); this module draws the Feed / Favorites views, the filter
// sheet, the add/edit form, the expanded tile, and the strips shown on glaze and combination pages.
const TestTiles = {
  FREE_LIMIT: 100,
  MAX_PHOTOS: 4,
  VIEW_KEY: 'pp_test_tile_view',
  LAYOUT_KEY: 'pp_test_tile_layout',
  COLLAPSED_KEY: 'pp_test_tile_collapsed_clays',
  NO_CLAY: 'No clay body',
  VIEWS: ['feed', 'favorites', 'clay_body'],
  S: { view: null, layout: null, filters: {} },
  // Import banner (§18.7): first few visits to the tab, until used or dismissed. Same keys as iOS, pp_ prefixed.
  BANNER_VISITS_KEY: 'pp_test_tiles_import_banner_visits',
  BANNER_DISMISSED_KEY: 'pp_test_tiles_import_banner_dismissed',
  BANNER_MAX_VISITS: 3,

  view() {
    if (!this.S.view) {
      let v = null;
      try { v = localStorage.getItem(this.VIEW_KEY); } catch { /* ignore */ }
      this.S.view = this.VIEWS.includes(v) ? v : 'feed';
    }
    return this.S.view;
  },

  setView(v) {
    if (v === this.view()) return;
    this.S.view = v;
    try { localStorage.setItem(this.VIEW_KEY, v); } catch { /* ignore */ }
    Track.event('test_tile_view_changed', { view: v });
  },

  // Cards (the photo feed) or List (compact rows); applies to all three views (§18.4).
  layout() {
    if (!this.S.layout) {
      let v = null;
      try { v = localStorage.getItem(this.LAYOUT_KEY); } catch { /* ignore */ }
      this.S.layout = v === 'list' ? 'list' : 'cards';
    }
    return this.S.layout;
  },

  setLayout(v) {
    if (v === this.layout()) return;
    this.S.layout = v;
    try { localStorage.setItem(this.LAYOUT_KEY, v); } catch { /* ignore */ }
    Track.event('test_tile_layout_changed', { layout: v });
  },

  // Clay Body groups the user has collapsed, remembered on the device.
  collapsed() {
    try {
      const v = JSON.parse(localStorage.getItem(this.COLLAPSED_KEY) || '[]');
      return new Set(Array.isArray(v) ? v : []);
    } catch { return new Set(); }
  },

  toggleCollapsed(clay) {
    const set = this.collapsed();
    if (set.has(clay)) set.delete(clay); else set.add(clay);
    try { localStorage.setItem(this.COLLAPSED_KEY, JSON.stringify([...set].sort())); } catch { /* ignore */ }
  },

  // Clay groups A–Z ignoring case, "No clay body" last; tiles keep their newest-first order inside each group.
  clayGroups(tiles) {
    const map = new Map();
    for (const t of tiles) {
      const clay = (t.clay_body || '').trim() || this.NO_CLAY;
      if (!map.has(clay)) map.set(clay, []);
      map.get(clay).push(t);
    }
    return [...map.keys()].sort((a, b) => {
      if (a === this.NO_CLAY) return 1;
      if (b === this.NO_CLAY) return -1;
      return a.localeCompare(b, undefined, { sensitivity: 'base' });
    }).map(clay => ({ clay, tiles: map.get(clay) }));
  },

  // ---------- Helpers ----------
  stars(rating, cls = '') {
    const r = Number(rating) || 0;
    if (!r) return '';
    return `<span class="tt-stars ${cls}" role="img" aria-label="Rated ${r} of 5">${'&#9733;'.repeat(r)}<span class="tt-stars-off">${'&#9733;'.repeat(5 - r)}</span></span>`;
  },

  img(ph, size = 'thumb') {
    const path = size === 'full' ? (ph.image_path || ph.thumbnail_path) : (ph.thumbnail_path || ph.image_path);
    return Images.tag('photo', ph.id, path, { size });
  },

  // Feed tags (§18.4): one row of at most three — clay, the first glaze layer's label, cone. Empty values are skipped.
  chipValues(t) {
    const first = Data.tileLayers(t)[0];
    return [t.clay_body, first ? Data.layerLabel(first) : '', t.cone_temp].filter(Boolean);
  },

  isFavorite(t) { return !!(t && t.is_favorite); },

  dateLabel(t) {
    const d = new Date(t.tested_at || t.created_at);
    return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  },

  sorted(tiles) {
    return tiles.slice().sort((a, b) => Data.time(b, 'tested_at') - Data.time(a, 'tested_at'));
  },

  // ---------- Search + filters (§18.4) ----------
  activeCount() {
    const f = this.S.filters;
    return ['clayBody', 'glaze', 'cone', 'atmosphere', 'minRating'].filter(k => f[k]).length;
  },

  filtered(ctx, search) {
    const f = this.S.filters;
    const q = (search || '').trim().toLowerCase();
    return this.sorted(ctx.test_tiles || []).filter(t => {
      const layers = Data.tileLayers(t);
      if (q) {
        const hay = [t.name, t.clay_body, t.notes, ...layers.map(l => l.glaze_name), ...layers.map(l => l.brand)].map(x => (x || '').toLowerCase());
        if (!hay.some(h => h.includes(q))) return false;
      }
      if (f.clayBody && (f.clayBody === '__none' ? t.clay_body : t.clay_body !== f.clayBody)) return false;
      if (f.glaze && !layers.some(l => (l.glaze_name || '').toLowerCase() === f.glaze.toLowerCase())) return false;
      if (f.cone && t.cone_temp !== f.cone) return false;
      if (f.atmosphere && t.atmosphere !== f.atmosphere) return false;
      if (f.minRating && (Number(t.rating) || 0) < f.minRating) return false;
      return true;
    });
  },

  chipsHtml() {
    const f = this.S.filters;
    const chips = [];
    if (f.clayBody) chips.push(['Clay: ' + (f.clayBody === '__none' ? 'No clay body' : f.clayBody), 'clayBody']);
    if (f.glaze) chips.push(['Glaze: ' + f.glaze, 'glaze']);
    if (f.cone) chips.push(['Cone: ' + f.cone, 'cone']);
    if (f.atmosphere) chips.push(['Atmosphere: ' + f.atmosphere, 'atmosphere']);
    if (f.minRating) chips.push([`Rating: ${f.minRating}+ ★`, 'minRating']);
    if (!chips.length) return '';
    return `<div class="cm-chip-scroll cm-fchips gz-chips">${chips.map(([l, k]) => `<span class="cm-fchip">${UI.escape(l)}<button type="button" data-trm="${k}" aria-label="Remove ${UI.escape(l)}">${UI.icon('close', 10)}</button></span>`).join('')}<button type="button" class="cm-clear-all" data-tclear>Clear all</button></div>`;
  },

  bindChips(root, onChange) {
    root.querySelectorAll('[data-trm]').forEach(b => { b.onclick = () => { delete this.S.filters[b.dataset.trm]; onChange(); }; });
    const ca = root.querySelector('[data-tclear]');
    if (ca) ca.onclick = () => { this.S.filters = {}; onChange(); };
  },

  // iOS TestTileTypeAheadFilter: names starting with the text first, then names containing it, ignoring case;
  // at most 8. With nothing typed, the first 8 values.
  typeAheadMatches(options, text) {
    const q = (text || '').trim().toLowerCase();
    if (!q) return options.slice(0, 8);
    const prefix = options.filter(o => o.toLowerCase().startsWith(q));
    const contains = options.filter(o => !prefix.includes(o) && o.toLowerCase().includes(q));
    return [...prefix, ...contains].slice(0, 8);
  },

  // The option with the typed part in bold.
  highlightHtml(option, text) {
    const q = (text || '').trim();
    const i = q ? option.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (i < 0) return UI.escape(option);
    return `${UI.escape(option.slice(0, i))}<strong>${UI.escape(option.slice(i, i + q.length))}</strong>${UI.escape(option.slice(i + q.length))}`;
  },

  filterSheet(ctx, onApply) {
    const tiles = ctx.test_tiles || [];
    const f = { ...this.S.filters };
    const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });
    const uniq = (arr) => [...new Map(arr.filter(Boolean).map(x => [x.toLowerCase(), x])).values()].sort(byName);
    const clays = uniq(tiles.map(t => t.clay_body));
    const glazes = uniq(tiles.flatMap(t => Data.tileLayers(t).map(l => l.glaze_name)));
    // Cone and atmosphere list the values used on the tiles, in the app's order (iOS), plus a current selection.
    const usedIn = (all, key, cur) => all.filter(v => v === cur || tiles.some(t => t[key] === v));
    const cones = usedIn(PP.CONES, 'cone_temp', f.cone);
    const atmos = usedIn(PP.FIRING_TYPES, 'atmosphere', f.atmosphere);
    const typeAhead = { clayBody: { title: 'Clay body', placeholder: 'Start typing a clay body', options: clays },
      glaze: { title: 'Glaze', placeholder: 'Start typing a glaze', options: glazes } };
    const opt = (key, value, label) => `<option value="${UI.escape(value)}" ${String(f[key] || '') === String(value) ? 'selected' : ''}>${UI.escape(label)}</option>`;
    const sel = (id, label, key, opts) => `<div class="ios-row"><label class="ios-row-label" for="${id}">${label}</label><span class="ios-row-value">
      <select class="ios-select" id="${id}" data-key="${key}" ${opts.length ? '' : 'disabled'}><option value="">Any</option>${opts.join('')}</select></span></div>`;
    const taSection = (key) => `<div class="sheet-section"><div class="sheet-section-title">${typeAhead[key].title}</div><div class="ios-card tt-ta" data-ta="${key}"></div></div>`;
    UI.sheet({
      title: 'Filter Test Tiles', confirmLabel: 'Apply', autofocus: false,
      body: `${taSection('clayBody')}${taSection('glaze')}
        <div class="ios-card">
          ${sel('tf-cone', 'Cone', 'cone', cones.map(c => opt('cone', c, c)))}
          ${sel('tf-atmo', 'Atmosphere', 'atmosphere', atmos.map(a => opt('atmosphere', a, a)))}
          ${sel('tf-rating', 'Minimum Rating', 'minRating', [1, 2, 3, 4, 5].map(n => opt('minRating', n, `${'★'.repeat(n)}${n < 5 ? ' & up' : ''}`)))}
        </div>
        <div class="sheet-section" style="margin-top:16px"><button type="button" class="ios-link-btn st-danger" id="tf-reset">Reset All</button></div>`,
      onMount: (el) => {
        const drawTA = (key, focus = false) => {
          const box = el.querySelector(`[data-ta="${key}"]`);
          const cfg = typeAhead[key];
          const value = f[key] && f[key] !== '__none' ? f[key] : (f[key] === '__none' ? this.NO_CLAY : '');
          if (value) {
            box.innerHTML = `<div class="ios-row tt-ta-selected"><span class="tt-ta-value">${UI.escape(value)}</span>
              <button type="button" class="ios-icon-btn muted" data-ta-clear aria-label="Clear ${cfg.title.toLowerCase()}">${UI.icon('xCircle', 18)}</button></div>`;
            box.querySelector('[data-ta-clear]').onclick = () => { delete f[key]; drawTA(key, true); };
            return;
          }
          const none = !cfg.options.length;
          box.innerHTML = `<div class="ios-row tt-ta-field">${UI.icon('search', 15)}
              <input class="ios-input left" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
                placeholder="${UI.escape(none ? 'None on your tiles yet' : cfg.placeholder)}" aria-label="${cfg.title}" ${none ? 'disabled' : ''}></div>
            <div class="tt-ta-list" role="listbox" aria-label="${cfg.title} suggestions"></div>`;
          const input = box.querySelector('input');
          const listEl = box.querySelector('.tt-ta-list');
          let focused = false;
          const pick = (v) => { f[key] = v; drawTA(key); };
          const drawList = () => {
            const text = input.value;
            const q = text.trim();
            const hits = q || focused ? this.typeAheadMatches(cfg.options, text) : [];
            listEl.innerHTML = hits.map(o => `<button type="button" class="ios-row tt-ta-option" role="option" data-v="${UI.escape(o)}">${this.highlightHtml(o, text)}</button>`).join('')
              + (q && !hits.length ? `<div class="ios-row tt-ta-empty">No ${cfg.title.toLowerCase()} matches "${UI.escape(q)}"</div>` : '');
            listEl.querySelectorAll('[data-v]').forEach(b => {
              b.onpointerdown = (e) => e.preventDefault(); // keep focus in the field until the pick lands
              b.onclick = () => pick(b.dataset.v);
            });
          };
          input.onfocus = () => { focused = true; drawList(); };
          input.onblur = () => { focused = false; drawList(); };
          input.oninput = drawList;
          input.onkeydown = (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const first = this.typeAheadMatches(cfg.options, input.value)[0];
            if (first) pick(first);
          };
          if (focus && !none) input.focus();
        };
        drawTA('clayBody');
        drawTA('glaze');
        el.querySelectorAll('select[data-key]').forEach(s => {
          s.onchange = () => { f[s.dataset.key] = s.dataset.key === 'minRating' ? (Number(s.value) || undefined) : (s.value || undefined); };
        });
        el.querySelector('#tf-reset').onclick = () => {
          Object.keys(f).forEach(k => delete f[k]);
          el.querySelectorAll('select').forEach(s => { s.value = ''; });
          drawTA('clayBody');
          drawTA('glaze');
        };
      },
      onConfirm: () => {
        Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
        this.S.filters = f;
        onApply();
      },
    });
  },

  // ---------- Import banner (§18.7) ----------
  bannerVisits() {
    try { const n = parseInt(localStorage.getItem(this.BANNER_VISITS_KEY) || '0', 10); return n > 0 ? n : 0; } catch { return 0; }
  },
  bannerDismissed() {
    try { return localStorage.getItem(this.BANNER_DISMISSED_KEY) === '1'; } catch { return false; }
  },
  dismissBanner() {
    try { localStorage.setItem(this.BANNER_DISMISSED_KEY, '1'); } catch { /* ignore */ }
  },
  bannerEligible(ctx) {
    return !this.bannerDismissed() && this.bannerVisits() <= this.BANNER_MAX_VISITS && TestTileImport.hasImportable(ctx);
  },
  // One visit per appearance of the tab while the banner is eligible (the caller makes it once per appearance).
  countBannerVisit(ctx) {
    if (!this.bannerEligible(ctx)) return;
    const n = this.bannerVisits() + 1;
    try { localStorage.setItem(this.BANNER_VISITS_KEY, String(n)); } catch { /* ignore */ }
    if (n <= this.BANNER_MAX_VISITS) Track.event('test_tile_import_banner', { action: 'shown' });
  },
  importBannerHtml(ctx) {
    if (!this.bannerEligible(ctx)) return '';
    return `<div class="tt-ib" id="tt-ib">
      <button type="button" class="tt-ib-main" id="tt-ib-go">
        <span class="tt-ib-icon">${UI.icon('download', 19)}</span>
        <span class="tt-ib-text"><strong>Tracking tests in collections?</strong><span>Import them as test tiles</span></span>
      </button>
      <button type="button" class="tt-ib-x" id="tt-ib-x" aria-label="Dismiss import suggestion">${UI.icon('close', 12)}</button>
    </div>`;
  },
  bindImportBanner(host, { onImport, onDismiss }) {
    const go = host.querySelector('#tt-ib-go');
    if (go) go.onclick = () => { Track.event('test_tile_import_banner', { action: 'tap' }); onImport(); };
    const x = host.querySelector('#tt-ib-x');
    if (x) x.onclick = () => { this.dismissBanner(); Track.event('test_tile_import_banner', { action: 'dismiss' }); onDismiss(); };
  },

  // ---------- Tab content ----------
  empty(icon, title, text) {
    return `<div class="empty-state">${UI.icon(icon, 40)}<div class="empty-state-title">${title}</div><div class="empty-state-text">${text}</div></div>`;
  },

  listHtml(ctx, search) {
    const all = ctx.test_tiles || [];
    const list = this.filtered(ctx, search);
    const view = this.view();
    const shown = view === 'favorites' ? list.filter(t => this.isFavorite(t)) : list;
    const seg = UI.segmented('tt-view', [{ value: 'feed', label: 'Feed' }, { value: 'favorites', label: 'Favorites' }, { value: 'clay_body', label: 'Clay Body' }], view, 'tt-seg');
    if (!shown.length) {
      // Same choice as iOS TestTilesContent: the favorites message once there are tiles to favorite.
      if (view === 'favorites' && all.length && list.length) return seg + this.empty('heart', 'No favorites yet', 'Tap the heart on a test tile to save it here.');
      return seg + (all.length
        ? this.empty('grid', 'No tiles match', 'Try a different search or clear the filters.')
        : this.empty('grid', 'No test tiles yet', 'Photograph your test tiles to see how each glaze and combination fires on every clay body. Tap + at the top to add your first.'));
    }
    if (view === 'clay_body') {
      const collapsed = this.collapsed();
      return `${seg}<div class="tt-groups">${this.clayGroups(shown).map(g => {
        const closed = collapsed.has(g.clay);
        return `<section class="tt-group ${closed ? 'is-collapsed' : ''}">
          <button type="button" class="tt-group-head" data-clay="${UI.escape(g.clay)}" aria-expanded="${!closed}" aria-label="${UI.escape(g.clay)}, ${g.tiles.length} tile${g.tiles.length === 1 ? '' : 's'}, ${closed ? 'collapsed' : 'expanded'}">
            <span class="tt-group-chev">${UI.icon('chevronRight', 13)}</span>
            <span class="tt-group-name ${g.clay === this.NO_CLAY ? 'is-none' : ''}">${UI.escape(g.clay)}</span>
            <span class="tt-group-count">${g.tiles.length}</span>
          </button>
          ${closed ? '' : this.stackHtml(g.tiles, ctx, true)}
        </section>`;
      }).join('')}</div>`;
    }
    return seg + this.stackHtml(shown, ctx, false);
  },

  stackHtml(tiles, ctx, hidesClay) {
    return this.layout() === 'list'
      ? `<div class="tt-list">${tiles.map(t => this.listRowHtml(t, ctx, hidesClay)).join('')}</div>`
      : `<div class="tt-feed">${tiles.map(t => this.feedCardHtml(t, ctx)).join('')}</div>`;
  },

  // iOS TestTileListRow: 64 pt thumbnail (+N for the rest), title, feed tags joined with " · ", stars, heart.
  // Inside a Clay Body group the clay tag is left out (the heading names it).
  listRowHtml(t, ctx, hidesClay) {
    const photos = Data.tilePhotos(t, ctx);
    const title = Data.tileTitle(t);
    let tags = this.chipValues(t);
    if (hidesClay) { while (tags.length && tags[0] === t.clay_body) tags = tags.slice(1); }
    const extra = photos.length - 1;
    return `<article class="tt-row" data-tile="${UI.escape(t.id)}" role="button" tabindex="0" aria-label="${UI.escape(title)}">
      <span class="tt-photo tt-row-thumb">${UI.icon(photos.length ? 'photo' : 'grid', 18)}${photos[0] ? this.img(photos[0]) : ''}${extra > 0 ? `<span class="tt-more tt-more-sm" aria-label="${extra} more photos">+${extra}</span>` : ''}</span>
      <span class="tt-row-main">
        <span class="tt-row-title">${UI.escape(title)}</span>
        ${tags.length ? `<span class="tt-row-tags">${UI.escape(tags.join(' · '))}</span>` : ''}
        ${this.stars(t.rating, 'sm')}
      </span>
      ${this.favButtonHtml(t, 'tt-fav-row')}
    </article>`;
  },

  favButtonHtml(t, cls = '') {
    const on = this.isFavorite(t);
    return `<button type="button" class="tt-fav ${cls} ${on ? 'is-on' : ''}" data-fav="${UI.escape(t.id)}" aria-pressed="${on}" aria-label="${on ? 'Remove from favorites' : 'Add to favorites'}">${UI.icon(on ? 'heartFill' : 'heart', 18)}</button>`;
  },

  // One photo: full width, square. Two or more: the first two side by side at 3:4, "+N" on the second (§18.3).
  photoRowHtml(photos) {
    if (!photos.length) return `<div class="tt-photos is-empty"><span class="tt-photo">${UI.icon('grid', 28)}</span></div>`;
    if (photos.length === 1) return `<div class="tt-photos is-single"><span class="tt-photo">${UI.icon('photo', 22)}${this.img(photos[0], 'full')}</span></div>`;
    const extra = photos.length - 2;
    return `<div class="tt-photos">${photos.slice(0, 2).map((ph, i) => `<span class="tt-photo">${UI.icon('photo', 22)}${this.img(ph, 'full')}${i === 1 && extra > 0 ? `<span class="tt-more" aria-label="${extra} more photos">+${extra}</span>` : ''}</span>`).join('')}</div>`;
  },

  feedCardHtml(t, ctx) {
    const photos = Data.tilePhotos(t, ctx);
    const chips = this.chipValues(t);
    const title = Data.tileTitle(t);
    return `<article class="tt-card" data-tile="${UI.escape(t.id)}" role="button" tabindex="0" aria-label="${UI.escape(title)}">
      ${this.photoRowHtml(photos)}
      <div class="tt-card-body">
        <div class="tt-title">${UI.escape(title)}</div>
        ${chips.length ? `<div class="tt-chips">${chips.map(c => `<span class="gz-badge tt-chip">${UI.escape(c)}</span>`).join('')}</div>` : ''}
        <div class="tt-card-foot">${this.stars(t.rating)}${this.favButtonHtml(t, 'tt-fav-card')}</div>
      </div>
    </article>`;
  },

  // Saves straight away (§18.4): is_favorite and updated_at, through the normal local save + sync path.
  async toggleFavorite(t, source) {
    const next = !this.isFavorite(t);
    const rec = Records.testTile({ ...t, is_favorite: next });
    Object.assign(t, rec);
    Track.event('test_tile_favorited', { favorited: next, source });
    try {
      await App.saveData('test_tiles', rec);
    } catch (e) {
      App.showToast('Could not save: ' + (e.message || e));
    }
  },

  // host: element holding listHtml; redraw: re-draws the list; reload: refetches after a change.
  bindList(host, ctx, search, { redraw, reload }) {
    UI.bindSegmented(host, 'tt-view', (v) => { this.setView(v); redraw(); });
    host.querySelectorAll('[data-clay]').forEach(b => { b.onclick = () => { this.toggleCollapsed(b.dataset.clay); redraw(); }; });
    const add = host.querySelector('[data-tt-add]');
    if (add) add.onclick = () => this.add(ctx, reload);
    const find = (id) => (ctx.test_tiles || []).find(x => x.id === id);
    host.querySelectorAll('[data-fav]').forEach(b => {
      // The heart has its own taps: it never opens the tile.
      b.onclick = (e) => {
        e.stopPropagation();
        const t = find(b.dataset.fav);
        if (!t) return;
        this.toggleFavorite(t, 'feed');
        redraw();
      };
      b.onkeydown = (e) => e.stopPropagation();
    });
    host.querySelectorAll('[data-tile]').forEach(card => {
      const open = () => {
        const t = find(card.dataset.tile);
        if (t) this.openDetail(t, ctx, this.view(), reload, redraw);
      };
      card.onclick = open;
      card.onkeydown = (e) => { if (e.key === 'Enter' && e.target === card) open(); };
    });
  },

  // ---------- Free limit (§18.4) ----------
  canAdd(ctx) {
    const count = (ctx.test_tiles || []).length;
    if (App.premium || count < this.FREE_LIMIT) return true;
    Track.event('test_tile_limit_hit', { count });
    return App.requirePro(`Free accounts can save up to ${this.FREE_LIMIT} test tiles. Your existing tiles stay available.`, 'test_tile_limit');
  },

  add(ctx, onSaved) {
    if (!this.canAdd(ctx)) return;
    this.openForm({ ctx, tile: null, onSaved });
  },

  // ---------- Expanded tile (iOS TestTileDetailSheet) ----------
  viewerUrls(root) {
    return [...root.querySelectorAll('.tt-pager img')].map(i => i.currentSrc || i.src).filter(Boolean);
  },

  // onChange: after an edit or delete. onFavorite: after the heart is toggled (the tile object is updated in place).
  openDetail(t, ctx, source, onChange, onFavorite) {
    Track.event('test_tile_opened', { source });
    const photos = Data.tilePhotos(t, ctx);
    const layers = Data.tileLayers(t);
    const row = (label, value) => value ? `<div class="ios-row"><span class="ios-row-label">${label}</span><span class="ios-row-value tt-val">${UI.escape(value)}</span></div>` : '';
    const details = [
      row('Clay body', t.clay_body), row('Cone', t.cone_temp), row('Atmosphere', t.atmosphere), row('Fired', this.dateLabel(t)),
    ].join('');
    UI.sheet({
      title: 'Test Tile', cancelLabel: 'Close', size: 'large',
      extraHeader: `<span class="tt-detail-actions">${this.favButtonHtml(t)}<button type="button" class="ios-icon-btn tt-detail-more" id="tt-more" aria-label="Tile actions">${UI.icon('ellipsisCircle', 22)}</button></span>`,
      body: `
        ${photos.length ? `<div class="tt-pager">
          <div class="tt-pager-track">${photos.map((ph, i) => `<button type="button" class="tt-photo tt-slide" data-i="${i}" aria-label="View photo ${i + 1}">${UI.icon('photo', 22)}${this.img(ph, 'full')}</button>`).join('')}</div>
          ${photos.length > 1 ? `<div class="tt-dots" aria-label="Photo 1 of ${photos.length}">${photos.map((_, i) => `<span class="tt-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
        </div>` : ''}
        <h2 class="tt-detail-title">${UI.escape(Data.tileTitle(t))}</h2>
        ${t.rating ? `<div class="tt-detail-rating">${this.stars(t.rating, 'lg')}</div>` : ''}
        ${layers.length ? `<div class="sheet-section"><div class="sheet-section-title">Glaze Layers</div>
          ${layers.map((l, i) => {
            const notes = (typeof l.notes === 'string' ? l.notes : '').trim();
            const main = `<span class="tt-num">${i + 1}</span>
              <span class="tt-layer-main"><strong>${UI.escape(l.glaze_name || 'Glaze')}</strong><span>${UI.escape([l.brand, Data.layerDetail(l)].filter(Boolean).join(' · '))}</span>
              ${notes ? `<span class="tt-layer-notes" data-notes-first>${UI.escape(notes.split('\n')[0])}</span><span class="tt-layer-notes tt-layer-notes-full" data-notes-full hidden>${UI.escape(notes)}</span>` : ''}</span>`;
            // Only layers with notes are clickable; tapping toggles the full notes (§18.2).
            return notes
              ? `<button type="button" class="tt-layer-row tt-layer-toggle" data-layer-notes aria-expanded="false">${main}<span class="tt-layer-chev">${UI.icon('chevronDown', 14)}</span></button>`
              : `<div class="tt-layer-row">${main}</div>`;
          }).join('')}
          ${layers.length > 1 ? '<div class="ios-caption tt-hint">Layer 1 went on first.</div>' : ''}
        </div>` : ''}
        ${details ? `<div class="sheet-section"><div class="ios-card">${details}</div></div>` : ''}
        ${t.notes ? `<div class="sheet-section"><div class="sheet-section-title">Notes</div><p class="gd-notes tt-notes">${UI.escape(t.notes)}</p></div>` : ''}`,
      onMount: (el, h) => {
        Images.hydrate(el);
        el.querySelectorAll('[data-layer-notes]').forEach(b => {
          b.onclick = () => {
            const open = b.getAttribute('aria-expanded') !== 'true';
            b.setAttribute('aria-expanded', String(open));
            b.querySelector('[data-notes-first]').hidden = open;
            b.querySelector('[data-notes-full]').hidden = !open;
            b.querySelector('.tt-layer-chev').innerHTML = UI.icon(open ? 'chevronUp' : 'chevronDown', 14);
          };
        });
        const track = el.querySelector('.tt-pager-track');
        if (track) {
          const dots = el.querySelectorAll('.tt-dot');
          const dotsBox = el.querySelector('.tt-dots');
          track.addEventListener('scroll', () => {
            const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
            dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
            if (dotsBox) dotsBox.setAttribute('aria-label', `Photo ${i + 1} of ${photos.length}`);
          }, { passive: true });
          track.querySelectorAll('[data-i]').forEach(b => {
            b.onclick = () => {
              const urls = this.viewerUrls(el);
              if (urls.length) CommunityViewer.open(urls, Math.min(+b.dataset.i, urls.length - 1));
            };
          });
        }
        const fav = el.querySelector('[data-fav]');
        fav.onclick = async () => {
          const p = this.toggleFavorite(t, 'detail');
          const on = this.isFavorite(t);
          fav.classList.toggle('is-on', on);
          fav.setAttribute('aria-pressed', String(on));
          fav.setAttribute('aria-label', on ? 'Remove from favorites' : 'Add to favorites');
          fav.innerHTML = UI.icon(on ? 'heartFill' : 'heart', 18);
          await p;
          onFavorite && onFavorite();
        };
        const more = el.querySelector('#tt-more');
        more.onclick = () => UI.menu(more, [{ items: [
          { label: 'Edit', onSelect: () => { h.close(); this.openForm({ ctx, tile: t, onSaved: onChange }); } },
          { label: 'Delete', destructive: true, onSelect: () => this.confirmDelete(t, ctx, h, onChange) },
        ] }]);
      },
    });
  },

  async confirmDelete(t, ctx, h, onChange) {
    if (!(await UI.confirm('Delete this test tile?', "Its photos are deleted too. This can't be undone.", 'Delete Test Tile', true))) return;
    try {
      await this.deleteTile(t, ctx);
      h.close();
      App.showToast('Test tile deleted');
      onChange && onChange();
    } catch (e) { App.showToast('Could not delete: ' + (e.message || e)); }
  },

  // Soft delete (§1 rule 5): the tile and its photo rows get deleted_at; nothing is hard-deleted.
  async deleteTile(t, ctx) {
    for (const ph of Data.tilePhotos(t, ctx)) await App.deleteData('photos', ph.id);
    await App.deleteData('test_tiles', t.id);
    Track.event('test_tile_deleted', {});
  },

  // ---------- Strips on glaze + combination pages (§18.5) ----------
  stripHtml(tiles, ctx, { title = 'TEST TILES', empty = '' } = {}) {
    if (!tiles.length && !empty) return '';
    return `<section class="gd-sec tt-strip">
      <div class="gd-sec-head"><span class="gd-label">${title}</span>${tiles.length ? `<span class="lib-count">${tiles.length}</span>` : ''}</div>
      ${tiles.length ? `<div class="gd-results">${tiles.map(t => {
        const ph = Data.tilePhotos(t, ctx)[0];
        const name = Data.tileTitle(t);
        return `<div class="gd-result tt-strip-item">
          <button type="button" class="gd-result-img tt-strip-img" data-tt-open="${UI.escape(t.id)}" aria-label="Open ${UI.escape(name)}">${UI.icon('photo', 18)}${ph ? this.img(ph) : ''}</button>
          <span class="gd-result-title">${UI.escape(name)}</span>
        </div>`;
      }).join('')}</div>` : `<div class="ios-caption">${UI.escape(empty)}</div>`}
    </section>`;
  },

  bindStrip(root, ctx, source, onChange) {
    root.querySelectorAll('[data-tt-open]').forEach(b => {
      b.onclick = () => {
        const t = (ctx.test_tiles || []).find(x => x.id === b.dataset.ttOpen);
        if (t) this.openDetail(t, ctx, source, onChange);
      };
    });
  },

  // ---------- Add / edit form ----------
  pickFiles(capture) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (capture) input.capture = 'environment';
      else input.multiple = true;
      input.onchange = () => resolve(input.files ? [...input.files] : []);
      input.click();
    });
  },

  async openForm({ ctx, tile, onSaved }) {
    const [glazes, clays, kilns] = await Promise.all([
      Library.glazes().catch(() => []), Library.clays().catch(() => []), Library.kilns().catch(() => []),
    ]);
    const editing = !!tile;
    const t = tile || {};
    const toPending = (l) => {
      const g = (l.glaze_id && glazes.find(x => x.id === l.glaze_id))
        || glazes.find(x => (x.name || '').toLowerCase() === (l.glaze_name || '').toLowerCase());
      // src keeps the stored layer so save() can spread it: location, notes and unknown keys survive (§18.2).
      return {
        src: l, glaze: g || { id: null, name: l.glaze_name || 'Glaze', brand: l.brand || '' },
        location: l.location || '', method: l.method || 'Dip', dipTimeSeconds: Number(l.dip_time_seconds) || 0, coats: Number(l.coats) || 1, notes: l.notes || '',
      };
    };
    const dateOnly = (iso) => {
      const d = iso ? new Date(iso) : new Date();
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };
    const st = {
      photos: editing ? Data.tilePhotos(tile, ctx).map(p => ({ existing: p })) : [],
      removed: [],
      name: t.name || '',
      layers: Data.tileLayers(t).map(toPending),
      clayBody: t.clay_body || '',
      cone: t.cone_temp || '',
      atmosphere: t.atmosphere || '',
      rating: Number(t.rating) || 0,
      tested: dateOnly(t.tested_at),
      notes: t.notes || '',
      kiln: null,
    };
    // A kiln sets the tile's cone and atmosphere (New Piece's kiln, not stored on the tile).
    const applyKiln = (k) => {
      st.kiln = k;
      if (!k) return;
      if (k.firing_cone_temp) st.cone = k.firing_cone_temp;
      if (k.firing_type) st.atmosphere = k.firing_type;
    };
    // New tiles start like New Piece: the default clay and the selected kiln. Editing keeps the tile's values.
    if (!editing) {
      const def = Library.defaultClay(clays);
      if (def) st.clayBody = def.name;
      applyKiln(Library.defaultKiln(kilns));
    }
    const origTested = st.tested;
    let handle;

    // Section order follows iOS TestTileEditorSheet: Photos, Glaze Layers, Clay Body, Firing, Rating, Name, Notes.
    const render = () => {
      const root = handle.el.querySelector('#tt-form');
      const canMore = st.photos.length < this.MAX_PHOTOS;
      const n = st.layers.length;
      root.innerHTML = `
        <div class="sheet-section">
          <div class="sheet-section-title tt-sec-title"><span>Photos<span class="tt-req" aria-label="required">*</span></span><span class="tt-sec-count">${st.photos.length}/${this.MAX_PHOTOS}</span></div>
          <div class="tt-form-photos">
            ${st.photos.map((p, i) => `<span class="tt-photo tt-form-photo">${UI.icon('photo', 18)}${p.existing ? this.img(p.existing) : `<img src="${p.image.preview}" alt="Photo ${i + 1}">`}
              <button type="button" class="tt-photo-x" data-rmphoto="${i}" aria-label="Remove photo ${i + 1}">${UI.icon('xCircle', 20)}</button></span>`).join('')}
            ${canMore ? `<button type="button" class="tt-photo tt-photo-add" id="tt-add-photo" aria-label="Add photo">${UI.icon('camera', 22)}<span>Add Photo</span></button>` : ''}
          </div>
          <div class="sheet-section-footer">The feed shows the first two photos. All of them show when the tile is opened.</div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title tt-sec-title"><span>Glaze Layers</span>
            <button type="button" class="ios-link-btn medium" id="tt-add-glaze">${UI.icon('plusCircle', 16)}<span>Add Glaze</span></button></div>
          ${n ? st.layers.map((l, i) => `<div class="pending-layer tt-form-layer"><span class="tt-num">${i + 1}</span><span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0">
                <span class="pending-layer-name">${UI.escape(l.glaze.name)}</span><span class="pending-layer-meta">${UI.escape(Data.layerDetail({ method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats, location: l.location }))}</span>
                ${(l.notes || '').trim() ? `<span class="pending-layer-meta tt-layer-notes-line">${UI.escape(l.notes.trim().replace(/\s*\n\s*/g, ' '))}</span>` : ''}</span>
                ${n > 1 ? `<button type="button" class="ios-icon-btn muted" data-up="${i}" aria-label="Move layer up" ${i === 0 ? 'disabled' : ''}>${UI.icon('chevronUp', 16)}</button>
                <button type="button" class="ios-icon-btn muted" data-down="${i}" aria-label="Move layer down" ${i === n - 1 ? 'disabled' : ''}>${UI.icon('chevronDown', 16)}</button>` : ''}
                <button type="button" class="ios-icon-btn muted" data-rm="${i}" aria-label="Remove layer">${UI.icon('xCircle', 20)}</button></div>`).join('')
            + (n > 1 ? '<div class="sheet-section-footer">First layer on the bottom, top coat last. Two or more layers also show under Combinations.</div>' : '')
            : '<div class="ios-caption" style="padding:8px 4px">No glazes added yet</div>'}
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title">Clay Body</div>
          <div class="ios-card"><div class="ios-row"><span class="ios-row-value tt-clay-row">${Library.clayFieldHtml('tt-clay', clays, st.clayBody, 'style="text-align:left"')}</span></div></div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title">Firing</div>
          <div class="ios-card">
            <div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value">${Library.kilnFieldHtml('tt-kiln', kilns, st.kiln)}</span></div>
            <div class="ios-row"><span class="ios-row-label">Cone</span><span class="ios-row-value">
              <button type="button" class="ios-picker" id="tt-cone"><span class="ios-picker-text">${UI.escape(st.cone || 'Not set')}</span>${UI.icon('chevrons', 11)}</button></span></div>
            <div class="ios-row"><span class="ios-row-label">Atmosphere</span><span class="ios-row-value">
              <button type="button" class="ios-picker" id="tt-atmo"><span class="ios-picker-text">${UI.escape(st.atmosphere || 'Not set')}</span>${UI.icon('chevrons', 11)}</button></span></div>
            <div class="ios-row"><label class="ios-row-label" for="tt-date">Fired</label><span class="ios-row-value"><input type="date" class="ios-input" id="tt-date" value="${UI.escape(st.tested)}"></span></div>
          </div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title">Rating</div>
          <div class="tt-rate" role="radiogroup" aria-label="Rating">
            ${[1, 2, 3, 4, 5].map(k => `<button type="button" class="tt-rate-btn ${k <= st.rating ? 'is-on' : ''}" data-rate="${k}" role="radio" aria-checked="${k === st.rating}" aria-label="${k} star${k === 1 ? '' : 's'}">&#9733;</button>`).join('')}
            ${st.rating ? '<button type="button" class="ios-link-btn tt-rate-clear" id="tt-rate-clear">Clear</button>' : ''}
          </div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title"><label for="tt-name">Name</label></div>
          <input class="field-input" id="tt-name" placeholder="Optional, e.g. Ivy over Smoke" value="${UI.escape(st.name)}" maxlength="120">
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title"><label for="tt-notes">Notes</label></div>
          <textarea class="field-input tt-notes-input" id="tt-notes" rows="3" placeholder="Thickness, breaking, how it moved…">${UI.escape(st.notes)}</textarea>
        </div>
        ${st.photos.length ? '' : `<div class="tt-need-photo">${UI.icon('info', 14)}<span>Add at least one photo to save.</span></div>`}`;

      handle.setConfirmEnabled(st.photos.length >= 1);
      Images.hydrate(root);
      const $ = (id) => root.querySelector('#' + id);
      $('tt-name').oninput = (e) => { st.name = e.target.value; };
      const clayText = $('tt-clay-text');
      if (clayText) clayText.oninput = (e) => { st.clayBody = e.target.value; };
      $('tt-notes').oninput = (e) => { st.notes = e.target.value; };
      $('tt-date').onchange = (e) => { st.tested = e.target.value || st.tested; };
      root.querySelectorAll('[data-rmphoto]').forEach(b => {
        b.onclick = () => {
          const [p] = st.photos.splice(+b.dataset.rmphoto, 1);
          if (p && p.existing) st.removed.push(p.existing);
          render();
        };
      });
      const addPhoto = $('tt-add-photo');
      if (addPhoto) addPhoto.onclick = () => UI.menu(addPhoto, [{ items: [
        { label: 'Photo Library', onSelect: () => choose(false) },
        { label: 'Take Photo', onSelect: () => choose(true) },
      ] }], { align: 'left' });
      $('tt-add-glaze').onclick = async () => {
        // No layer limit on tiles (isPremium: true), as on iOS.
        await LibrarySheets.glazeLayers({ glazes, pending: st.layers, isPremium: true, forTile: true });
        render();
      };
      root.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { st.layers.splice(+b.dataset.rm, 1); render(); }; });
      const swap = (i, j) => { [st.layers[i], st.layers[j]] = [st.layers[j], st.layers[i]]; render(); };
      root.querySelectorAll('[data-up]').forEach(b => { b.onclick = () => { const i = +b.dataset.up; if (i > 0) swap(i - 1, i); }; });
      root.querySelectorAll('[data-down]').forEach(b => { b.onclick = () => { const i = +b.dataset.down; if (i < st.layers.length - 1) swap(i, i + 1); }; });
      // Clay Body works like iOS ClayBodyPicker: Recent, firing-range sections, Add New Clay Body, None when set.
      const pickClay = (c) => { st.clayBody = c.name; Library.markClayUsed(c); render(); };
      const newClay = async () => {
        const clay = await LibrarySheets.newClay();
        if (!clay) return;
        clays.push(clay);
        clays.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        pickClay(clay);
      };
      const clayPick = $('tt-clay');
      if (clayPick) clayPick.onclick = () => UI.menu(clayPick, Library.clayPickerSections(clays, st.clayBody, {
        onSelect: pickClay, onAddNew: newClay, onNone: () => { st.clayBody = ''; render(); },
      }), { align: 'left' });
      $('tt-clay-new').onclick = newClay;
      const kilnBtn = $('tt-kiln');
      if (kilnBtn) kilnBtn.onclick = () => UI.menu(kilnBtn, Library.kilnSections(kilns, st.kiln, (k) => { applyKiln(k); render(); }));
      const kilnCreate = $('tt-kiln-create');
      if (kilnCreate) kilnCreate.onclick = async () => {
        const k = await LibrarySheets.kiln();
        if (!k) return;
        kilns.push(k);
        applyKiln(k);
        render();
      };
      const cone = $('tt-cone');
      cone.onclick = () => UI.menu(cone, [{ items: [
        { label: 'Not set', selected: !st.cone, onSelect: () => { st.cone = ''; render(); } },
        ...PP.CONES.map(c => ({ label: c, selected: c === st.cone, onSelect: () => { st.cone = c; render(); } })),
      ] }]);
      const atmo = $('tt-atmo');
      atmo.onclick = () => UI.menu(atmo, [{ items: [
        { label: 'Not set', selected: !st.atmosphere, onSelect: () => { st.atmosphere = ''; render(); } },
        ...PP.FIRING_TYPES.map(a => ({ label: a, selected: a === st.atmosphere, onSelect: () => { st.atmosphere = a; render(); } })),
      ] }]);
      root.querySelectorAll('[data-rate]').forEach(b => {
        b.onclick = () => { const k = +b.dataset.rate; st.rating = st.rating === k ? 0 : k; render(); };
      });
      const clear = $('tt-rate-clear');
      if (clear) clear.onclick = () => { st.rating = 0; render(); };
    };

    const choose = async (capture) => {
      const files = await this.pickFiles(capture);
      const room = this.MAX_PHOTOS - st.photos.length;
      if (files.length > room) App.showToast(`A test tile holds up to ${this.MAX_PHOTOS} photos.`);
      for (const f of files.slice(0, Math.max(0, room))) {
        try { st.photos.push({ image: await Images.fromFile(f, 200) }); }
        catch (e) { App.showToast(e.message); }
      }
      render();
    };

    handle = UI.sheet({
      title: editing ? 'Edit Test Tile' : 'New Test Tile', confirmLabel: 'Save', size: 'large',
      body: '<div id="tt-form"></div>',
      onConfirm: async (h) => {
        if (!st.photos.length) { App.showToast('Add at least one photo.'); return false; }
        h.setBusy(true);
        try {
          await this.save(tile, st, origTested);
          App.showToast(editing ? 'Saved' : 'Test tile added');
          onSaved && onSaved();
          return true;
        } catch (e) {
          console.error('[TestTiles] save failed', e);
          App.showToast('Could not save: ' + (e.message || e), 5000);
          h.setBusy(false);
          return false;
        }
      },
    });
    render();
  },

  async save(tile, st, origTested) {
    const editing = !!tile;
    // Keep the original timestamp unless the user changed the date.
    const testedAt = editing && st.tested === origTested ? tile.tested_at : new Date(st.tested + 'T12:00:00').toISOString();
    const rec = Records.testTile({
      ...(editing ? tile : {}),
      name: st.name.trim(),
      // Spread the stored layer (l.src) so location, notes and keys this client doesn't know are kept;
      // Records.testTileLayer spreads again and drops location/notes only when empty.
      layers: st.layers.map(l => ({
        ...(l.src || {}),
        glaze_id: l.glaze.id || null, glaze_name: l.glaze.name || '', brand: l.glaze.brand || '',
        method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats,
        location: l.location || '', notes: l.notes || '',
      })),
      clay_body: st.clayBody.trim(), cone_temp: st.cone, atmosphere: st.atmosphere,
      rating: st.rating || null, notes: st.notes.trim(), tested_at: testedAt,
    });
    // Parent first, then its photos (§18.1).
    await App.saveData('test_tiles', rec);
    for (const p of st.removed) await App.deleteData('photos', p.id);
    // New photos get their own captured_at 1 ms apart, in picking order, after any photos the tile keeps.
    const kept = st.photos.filter(p => p.existing).map(p => Data.time(p.existing));
    let base = Math.max(Date.now(), kept.length ? Math.max(...kept) + 1 : 0);
    let added = 0;
    for (const p of st.photos) {
      if (p.existing) continue;
      const id = Records.uuid();
      const paths = await Images.save('photo', id, p.image);
      await App.saveData('photos', Records.testTilePhoto({
        id, test_tile_id: rec.id, captured_at: new Date(base++).toISOString(),
        image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
      }));
      added++;
    }
    const layerCount = rec.layers.length;
    const photoCount = st.photos.length;
    if (editing) Track.event('test_tile_edited', { layer_count: layerCount, photo_count: photoCount });
    else Track.event('test_tile_created', { layer_count: layerCount, photo_count: photoCount, has_clay: !!rec.clay_body, has_rating: rec.rating !== null });
    return { rec, added };
  },
};

window.TestTiles = TestTiles;
