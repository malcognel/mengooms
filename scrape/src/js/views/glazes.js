// Glaze Library — web port of GlazeLibraryView.swift (Individual + Combinations + Test Tiles, §18).
const GlazesView = {
  el: () => document.getElementById('view-glazes'),
  // Opens on Test Tiles (§18, from 5.2); the tab order stays Individual | Combinations | Test Tiles.
  S: { tab: 'tiles', search: '', filters: {} },
  ctx: null,
  HIDDEN_KEY: 'pp_hidden_combo_ids',
  BANNER_KEY: 'pp_dismissed_studio_glaze_banner',

  async render() {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    this.ctx = await Data.glazeContext();
    this.draw();
  },

  // The import banner counts one visit per appearance of the Test Tiles tab (§18.7).
  tilesVisitCounted: false,

  cleanup() { UI.closeMenu(); this.tilesVisitCounted = false; },

  hiddenCombos() {
    try { return new Set((localStorage.getItem(this.HIDDEN_KEY) || '').split('|').filter(Boolean)); } catch { return new Set(); }
  },
  setHiddenCombos(set) {
    try { localStorage.setItem(this.HIDDEN_KEY, [...set].join('|')); } catch { /* ignore */ }
  },

  activeCount() {
    const f = this.S.filters;
    return ['brand', 'cone', 'firingRange', 'clayBody', 'tag'].filter(k => f[k]).length + (f.foodSafe ? 1 : 0);
  },

  filteredGlazes() {
    const { search, filters: f } = this.S;
    const ctx = this.ctx;
    const q = search.trim().toLowerCase();
    return ctx.glazes.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')).filter(g => {
      if (q) {
        const hay = [g.name, g.brand, g.firing_range, ...Data.tags(g)].map(x => (x || '').toLowerCase());
        if (!hay.some(h => h.includes(q))) return false;
      }
      if (f.brand && g.brand !== f.brand) return false;
      if (f.firingRange && g.firing_range !== f.firingRange) return false;
      if (f.cone && g.cone_temp !== f.cone) return false;
      if (f.foodSafe && !g.is_food_safe) return false;
      if (f.tag && !Data.tags(g).includes(f.tag)) return false;
      if (f.clayBody) {
        const apps = ctx.appsByGlaze[g.id] || [];
        const hit = apps.some(a => (ctx.projectsById[a.project_id] || {}).clay_body === f.clayBody
          || (ctx.collectionsById[a.collection_id] || {}).clay_body === f.clayBody);
        if (!hit) return false;
      }
      return true;
    });
  },

  filteredCombos() {
    const ctx = this.ctx;
    const hidden = this.hiddenCombos();
    const q = this.S.search.trim().toLowerCase();
    const brand = (this.S.filters.brand || '').toLowerCase();
    const all = Data.combinations(ctx);
    const visible = all.filter(c => !hidden.has(c.key));
    const list = visible.filter(c => {
      if (q) {
        const hay = [...c.names, ...c.projects.map(p => p.name), ...c.collections.map(x => x.name), ...c.tiles.map(t => Data.tileTitle(t)), c.name].map(x => (x || '').toLowerCase());
        if (!hay.some(h => h.includes(q))) return false;
      }
      if (brand) {
        const glazes = c.names.map(n => ctx.glazes.find(g => g.name === n)).filter(Boolean);
        if (!glazes.some(g => (g.brand || '').toLowerCase().includes(brand))) return false;
      }
      return true;
    });
    return { list, hiddenCount: all.length - visible.length };
  },

  draw() {
    const el = this.el();
    const S = this.S;
    const tiles = S.tab === 'tiles';
    const count = tiles ? TestTiles.activeCount() : this.activeCount();
    const placeholder = { individual: 'Search glazes...', combinations: 'Search combinations...', tiles: 'Search test tiles...' }[S.tab];
    const showBanner = Identity.isJoined && !this.bannerDismissed();
    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Glaze Library</h1>
        <span class="gz-head-actions">
          ${tiles ? `<button type="button" class="gz-layout-btn" id="gz-layout" aria-label="Change view" aria-haspopup="menu">${UI.icon(TestTiles.layout() === 'list' ? 'list' : 'cards', 17)}</button>` : ''}
          <button type="button" class="gz-add-btn" id="gz-add" aria-label="Add" aria-haspopup="menu">${UI.icon('plus', 18)}</button>
        </span>
      </div>
      <div class="cm-search-row">
        <div class="cm-search">
          ${UI.icon('search', 16)}
          <input type="text" id="gz-q" placeholder="${placeholder}" value="${UI.escape(S.search)}" aria-label="Search">
          <button type="button" class="cm-search-clear" id="gz-q-clear" aria-label="Clear search" ${S.search ? '' : 'hidden'}>${UI.icon('xCircle', 16)}</button>
          <button type="button" class="cm-filter-btn ${count ? 'is-active' : ''}" id="gz-filter" aria-label="Filters">${UI.icon('filter', 18)}</button>
        </div>
      </div>
      ${tiles ? TestTiles.chipsHtml() : this.chipsHtml()}
      <div class="gz-tabs" role="tablist">
        <button type="button" role="tab" class="gz-tab ${S.tab === 'individual' ? 'is-on' : ''}" data-tab="individual" aria-selected="${S.tab === 'individual'}">Individual</button>
        <button type="button" role="tab" class="gz-tab ${S.tab === 'combinations' ? 'is-on' : ''}" data-tab="combinations" aria-selected="${S.tab === 'combinations'}">Combinations</button>
        <button type="button" role="tab" class="gz-tab ${tiles ? 'is-on' : ''}" data-tab="tiles" aria-selected="${tiles}">Test Tiles</button>
      </div>
      ${showBanner ? `<div class="gz-banner" id="gz-banner">
        <button type="button" class="gz-banner-main" id="gz-banner-go">${UI.icon('stack', 22)}<span><strong>Download Studio Glazes</strong><span>Import your studio's glaze library</span></span>${UI.icon('chevronRight', 14)}</button>
        <button type="button" class="gz-banner-x" id="gz-banner-x" aria-label="Dismiss">${UI.icon('close', 12)}</button>
      </div>` : ''}
      <div id="gz-list"></div>`;
    this.drawList();
    this.bind();
  },

  chipsHtml() {
    const f = this.S.filters;
    const chips = [];
    if (f.brand) chips.push(['Brand: ' + f.brand, 'brand']);
    if (f.cone) chips.push(['Cone: ' + f.cone, 'cone']);
    if (f.firingRange) chips.push(['Firing: ' + f.firingRange, 'firingRange']);
    if (f.foodSafe) chips.push(['Food Safe', 'foodSafe']);
    if (f.clayBody) chips.push(['Clay: ' + f.clayBody, 'clayBody']);
    if (f.tag) chips.push(['Tag: ' + f.tag, 'tag']);
    if (!chips.length) return '';
    return `<div class="cm-chip-scroll cm-fchips gz-chips">${chips.map(([l, k]) => `<span class="cm-fchip">${UI.escape(l)}<button type="button" data-rm="${k}" aria-label="Remove ${UI.escape(l)}">${UI.icon('close', 10)}</button></span>`).join('')}<button type="button" class="cm-clear-all" data-clear>Clear all</button></div>`;
  },

  cardHtml(g) {
    const ctx = this.ctx;
    const img = Data.glazeImage(g, ctx);
    const uses = (ctx.appsByGlaze[g.id] || []).length;
    const matches = ctx.studios.some(k => k.firing_cone_temp === g.cone_temp);
    const tags = Data.tags(g);
    const sub = [g.brand, g.firing_range].filter(Boolean).join(' · ');
    return `<div class="gz-card" data-id="${UI.escape(g.id)}" role="link" tabindex="0">
      <span class="gz-thumb">${UI.icon('photo', 20)}${Images.tag(img.kind, img.id, img.path)}</span>
      <span class="gz-card-main">
        <span class="gz-card-name">${UI.escape(g.name || 'Unnamed Glaze')}</span>
        ${sub ? `<span class="gz-card-sub">${UI.escape(sub)}</span>` : ''}
        <span class="gz-badges">
          ${g.is_food_safe ? `<span class="gz-badge sage">${UI.icon('check', 11)}Food Safe</span>` : ''}
          ${matches ? `<span class="gz-badge cobalt">${UI.icon('house', 11)}Matches Studio</span>` : ''}
          <span class="gz-badge muted">${uses} use${uses === 1 ? '' : 's'}</span>
        </span>
        ${tags.length ? `<span class="gz-tags">${tags.slice(0, 3).map(t => `<span class="gz-tag">${UI.escape(t)}</span>`).join('')}${tags.length > 3 ? `<span class="gz-tag">+${tags.length - 3}</span>` : ''}</span>` : ''}
      </span>
      <button type="button" class="ios-icon-btn muted gz-more" data-more="${UI.escape(g.id)}" aria-label="More options for ${UI.escape(g.name || 'glaze')}">${UI.icon('chevrons', 16)}</button>
    </div>`;
  },

  comboHtml(c) {
    const ctx = this.ctx;
    const img = Data.comboImage(c, ctx);
    const chain = c.names.join(' → ');
    const counts = c.projects.length || !c.tiles.length ? [`${c.projects.length} project${c.projects.length === 1 ? '' : 's'}`] : [];
    if (c.tiles.length) counts.push(`${c.tiles.length} test tile${c.tiles.length === 1 ? '' : 's'}`);
    if (c.items.length) counts.push(`${c.items.length} item${c.items.length === 1 ? '' : 's'} from ${c.collections.length} collection${c.collections.length === 1 ? '' : 's'}`);
    return `<div class="gz-card" data-combo="${UI.escape(c.key)}" role="button" tabindex="0">
      <span class="gz-thumb gz-thumb-60">${UI.icon('stack', 20)}${img ? Images.tag(img.kind, img.id, img.path) : ''}</span>
      <span class="gz-card-main">
        ${c.name ? `<span class="gz-card-name">${UI.escape(c.name)}</span><span class="gz-card-sub">${UI.escape(chain)}</span>` : `<span class="gz-card-name gz-two">${UI.escape(chain)}</span>`}
        ${c.persisted && c.persisted.is_imported ? `<span class="gz-badge terracotta">${UI.icon('people', 11)}Shared</span>` : ''}
        <span class="gz-card-sub">${UI.escape(counts.join(' · '))}</span>
        <span class="gz-tags">${c.names.map((n, i) => `<span class="gz-tag"><span class="gz-num">#${i + 1}</span> ${UI.escape(n)}</span>`).join('')}</span>
      </span>
      <button type="button" class="ios-icon-btn muted gz-more" data-hide="${UI.escape(c.key)}" aria-label="Hide combination">${UI.icon('close', 14)}</button>
    </div>`;
  },

  drawList() {
    const host = this.el().querySelector('#gz-list');
    const empty = (icon, title, text) => `<div class="empty-state">${UI.icon(icon, 40)}<div class="empty-state-title">${title}</div><div class="empty-state-text">${text}</div></div>`;
    if (this.S.tab === 'tiles') {
      if (!this.tilesVisitCounted) { this.tilesVisitCounted = true; TestTiles.countBannerVisit(this.ctx); }
      host.innerHTML = TestTiles.importBannerHtml(this.ctx) + TestTiles.listHtml(this.ctx, this.S.search);
      Images.hydrate(host);
      TestTiles.bindImportBanner(host, { onImport: () => this.openImport('banner'), onDismiss: () => this.drawList() });
      TestTiles.bindList(host, this.ctx, this.S.search, { redraw: () => this.drawList(), reload: () => this.render() });
      return;
    }
    if (this.S.tab === 'individual') {
      const list = this.filteredGlazes();
      host.innerHTML = list.length ? `<div class="gz-grid">${list.map(g => this.cardHtml(g)).join('')}</div>`
        : empty('photo', 'No glazes yet', 'Tap + to add your first glaze');
    } else {
      const { list, hiddenCount } = this.filteredCombos();
      host.innerHTML = (list.length ? `<div class="gz-grid">${list.map(c => this.comboHtml(c)).join('')}</div>`
        : empty('stack', 'No combinations yet', 'Combinations appear here when projects, collections or test tiles have two or more glazes applied'))
        + (hiddenCount ? `<button type="button" class="ios-link-btn gz-show-hidden" id="gz-unhide">Show ${hiddenCount} hidden combination${hiddenCount === 1 ? '' : 's'}</button>` : '');
    }
    Images.hydrate(host);
    this.bindList();
  },

  bind() {
    const el = this.el();
    const S = this.S;
    const q = el.querySelector('#gz-q');
    const clear = el.querySelector('#gz-q-clear');
    q.oninput = () => { S.search = q.value; clear.hidden = !q.value; this.drawList(); };
    clear.onclick = () => { S.search = ''; q.value = ''; clear.hidden = true; this.drawList(); q.focus(); };
    el.querySelector('#gz-filter').onclick = () => (S.tab === 'tiles' ? TestTiles.filterSheet(this.ctx, () => this.draw()) : this.filterSheet());
    el.querySelectorAll('[data-tab]').forEach(b => {
      b.onclick = () => {
        if (b.dataset.tab !== S.tab) this.tilesVisitCounted = false;
        S.tab = b.dataset.tab; this.draw();
      };
    });
    // One + on every tab (iOS): Log Test Tile (with the free-tile limit check), Log Individual Glaze,
    // then, after a divider, Import Test Tiles (§18.7).
    const add = el.querySelector('#gz-add');
    // Import (and its divider) only for existing users (§18.7).
    add.onclick = () => UI.menu(add, [{ items: [
      { label: 'Log Test Tile', icon: 'grid', onSelect: () => TestTiles.add(this.ctx, () => this.render()) },
      { label: 'Log Individual Glaze', icon: 'palette', onSelect: async () => { if (await LibrarySheets.newGlaze()) this.render(); } },
    ] }, ...(TestTileImport.isExistingUser(this.ctx) ? [{ items: [
      { label: 'Import Test Tiles', icon: 'download', onSelect: () => this.openImport('library') },
    ] }] : [])]);
    // Cards or List for the test tile views; only while Test Tiles is showing (§18.4).
    const layout = el.querySelector('#gz-layout');
    if (layout) layout.onclick = () => UI.menu(layout, [{ items: ['cards', 'list'].map(v => ({
      label: v === 'cards' ? 'Cards' : 'List', icon: v, selected: TestTiles.layout() === v,
      onSelect: () => { TestTiles.setLayout(v); this.draw(); },
    })) }]);
    TestTiles.bindChips(el, () => this.draw());
    el.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { delete S.filters[b.dataset.rm]; this.draw(); }; });
    const ca = el.querySelector('[data-clear]');
    if (ca) ca.onclick = () => { S.filters = {}; this.draw(); };
    const bx = el.querySelector('#gz-banner-x');
    if (bx) bx.onclick = () => { this.dismissBanner(); this.draw(); };
    const bg = el.querySelector('#gz-banner-go');
    if (bg) bg.onclick = async () => {
      await StudioLibrary.download('glazes', Identity.primaryStudio);
      this.render();
    };
  },

  // Switches to the Test Tiles tab and opens the import sheet. source: 'library' | 'banner' | 'whats_new' (§18.6).
  async openImport(source) {
    if (this.S.tab !== 'tiles') { this.S.tab = 'tiles'; this.tilesVisitCounted = false; this.draw(); }
    if (!this.ctx) this.ctx = await Data.glazeContext();
    TestTileImport.open(this.ctx, source, () => this.render());
  },

  bindList() {
    const host = this.el().querySelector('#gz-list');
    host.querySelectorAll('[data-id]').forEach(card => {
      const open = () => Router.navigate('#glaze/' + card.dataset.id);
      card.onclick = (e) => { if (!e.target.closest('[data-more]')) open(); };
      card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
    });
    host.querySelectorAll('[data-more]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        const g = this.ctx.glazesById[b.dataset.more];
        UI.menu(b, [{ items: [
          { label: 'Open', onSelect: () => Router.navigate('#glaze/' + g.id) },
          { label: 'Delete', destructive: true, onSelect: () => this.deleteGlaze(g) },
        ] }]);
      };
    });
    host.querySelectorAll('[data-combo]').forEach(card => {
      const open = () => {
        const c = Data.combinations(this.ctx).find(x => x.key === card.dataset.combo);
        if (c) GlazeCombination.open(c, this.ctx, () => this.render());
      };
      card.onclick = (e) => { if (!e.target.closest('[data-hide]')) open(); };
      card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
    });
    host.querySelectorAll('[data-hide]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        UI.alert({
          title: 'Hide Combination?',
          message: 'This combination will be hidden from the list. You can show all hidden combinations with the button at the bottom.',
          buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Hide', role: 'default', onClick: () => {
            const h = this.hiddenCombos(); h.add(b.dataset.hide); this.setHiddenCombos(h); this.drawList();
          } }],
        });
      };
    });
    const un = host.querySelector('#gz-unhide');
    if (un) un.onclick = () => { this.setHiddenCombos(new Set()); this.drawList(); };
  },

  deleteGlaze(g) {
    const uses = (this.ctx.appsByGlaze[g.id] || []).length;
    const name = g.name || 'Unnamed Glaze';
    UI.alert({
      title: 'Delete Glaze?',
      message: uses
        ? `Are you sure? "${name}" is currently used in ${uses} project${uses === 1 ? '' : 's'}. Deleting it will remove it from all projects and combinations. This cannot be undone.`
        : `Are you sure you want to delete "${name}"? This cannot be undone.`,
      buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
        for (const a of this.ctx.appsByGlaze[g.id] || []) await App.saveData('glaze_applications', { ...Data.editable(a), glaze_id: null });
        for (const c of this.ctx.componentsByGlaze[g.id] || []) await App.deleteData('glaze_recipe_components', c.id);
        await App.deleteData('glazes', g.id);
        this.render();
      } }],
    });
  },

  bannerDismissed() {
    try { return localStorage.getItem(this.BANNER_KEY) === '1'; } catch { return false; }
  },
  dismissBanner() {
    try { localStorage.setItem(this.BANNER_KEY, '1'); } catch { /* ignore */ }
  },

  filterSheet() {
    const ctx = this.ctx;
    const f = { ...this.S.filters };
    const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort();
    const brands = uniq(ctx.glazes.map(g => g.brand));
    const ranges = uniq(ctx.glazes.map(g => g.firing_range));
    const clays = uniq([...ctx.projects, ...ctx.collections].map(r => r.clay_body));
    const tags = uniq(ctx.glazes.flatMap(g => Data.tags(g)));
    const sel = (id, label, key, opts) => `<div class="ios-row"><label class="ios-row-label" for="${id}">${label}</label><span class="ios-row-value">
      <select class="ios-select" id="${id}" data-key="${key}"><option value="">Any</option>${opts.map(o => `<option ${f[key] === o ? 'selected' : ''}>${UI.escape(o)}</option>`).join('')}</select></span></div>`;
    UI.sheet({
      title: 'Filter Glazes', confirmLabel: 'Apply',
      body: `<div class="ios-card">
          ${sel('gf-brand', 'Brand', 'brand', brands)}
          ${sel('gf-cone', 'Cone', 'cone', PP.CONES)}
          ${sel('gf-range', 'Firing Range', 'firingRange', ranges)}
          ${sel('gf-clay', 'Clay Body', 'clayBody', clays)}
          ${sel('gf-tag', 'Tag', 'tag', tags)}
          <div class="ios-row"><span style="flex:1">Food Safe Only</span>${UI.toggle('gf-food', !!f.foodSafe)}</div>
        </div>
        <div class="sheet-section" style="margin-top:16px"><button type="button" class="ios-link-btn st-danger" id="gf-reset">Reset All</button></div>`,
      onMount: (el) => {
        el.querySelectorAll('select[data-key]').forEach(s => { s.onchange = () => { f[s.dataset.key] = s.value || undefined; }; });
        el.querySelector('#gf-food').onchange = (e) => { f.foodSafe = e.target.checked || undefined; };
        el.querySelector('#gf-reset').onclick = () => {
          Object.keys(f).forEach(k => delete f[k]);
          el.querySelectorAll('select').forEach(s => { s.value = ''; });
          el.querySelector('#gf-food').checked = false;
        };
      },
      onConfirm: () => {
        Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
        this.S.filters = f;
        this.draw();
      },
    });
  },
};

// Combination Details sheet (GlazeCombinationDetailSheet.swift), simplified to read + rename.
const GlazeCombination = {
  open(c, ctx, onChange) {
    const img = Data.comboImage(c, ctx);
    const hero = img ? Images.tag(img.kind, img.id, img.path, { size: 'thumb' }) : '';
    const stageOf = (rows) => {
      const latest = (rows || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      return latest ? latest.stage : '';
    };
    const projRows = c.projects.map(p => {
      const ph = Data.displayPhoto(p, ctx.photosByProject[p.id]);
      const apps = (ctx.appsByProject[p.id] || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
      return `<button type="button" class="gc-row" data-project="${UI.escape(p.id)}">
        <span class="gz-thumb">${UI.icon('cup', 16)}${ph ? Images.tag('photo', ph.id, ph.thumbnail_path) : ''}</span>
        <span class="gz-card-main">
          <span class="gz-card-name">${UI.escape(p.name || 'Untitled')}</span>
          <span class="gz-card-sub">${UI.escape([p.clay_body, p.cone_temp].filter(Boolean).join(' · '))}</span>
          <span class="gz-card-sub">${apps.map(a => `#${a.sequence} ${UI.escape(Data.appSummary(a))}`).join('<br>')}</span>
        </span>
        ${stageOf(ctx.stagesByProject[p.id]) ? `<span class="stage-badge">${UI.escape(stageOf(ctx.stagesByProject[p.id]))}</span>` : ''}
      </button>`;
    }).join('');
    const colRows = c.collections.map(col => {
      const items = c.items.filter(i => i.collection_id === col.id);
      return `<button type="button" class="gc-row" data-collection="${UI.escape(col.id)}">
        <span class="gz-thumb">${UI.icon('stack', 16)}</span>
        <span class="gz-card-main"><span class="gz-card-name">${UI.escape(col.name || 'Untitled Collection')}</span>
        <span class="gz-card-sub">${UI.escape(col.clay_body || '')}</span>
        <span class="gz-card-sub st-terracotta">${items.length} of ${col.quantity} items</span></span>
      </button>`;
    }).join('');
    UI.sheet({
      title: 'Combination Details', confirmLabel: 'Done', size: 'large', cancelLabel: 'Close',
      body: `
        <div class="gc-hero">${UI.icon('stack', 36)}${hero}</div>
        <div class="sheet-section">
          <label class="sheet-section-title" for="gc-name">Combination Name</label>
          <div class="ios-card"><div class="ios-row"><input class="ios-input left" id="gc-name" placeholder="Name this combination…" value="${UI.escape(c.name)}"></div></div>
        </div>
        ${c.persisted && c.persisted.is_imported ? `<div class="gz-badge terracotta" style="margin-bottom:12px">${UI.icon('people', 11)}Shared with you</div>` : ''}
        <div class="sheet-section"><div class="sheet-section-title">Glaze Layers (in order)</div>
          <div class="gz-tags">${c.names.map((n, i) => `<span class="gz-tag"><span class="gz-num">#${i + 1}</span> ${UI.escape(n)}</span>`).join('')}</div></div>
        ${c.projects.length ? `<div class="sheet-section"><div class="sheet-section-title">Projects (${c.projects.length})</div><div class="gc-list">${projRows}</div></div>` : ''}
        ${c.collections.length ? `<div class="sheet-section"><div class="sheet-section-title">Collection Items</div><div class="gc-list">${colRows}</div></div>` : ''}
        ${c.tiles.length ? `<div class="sheet-section gc-tiles">${TestTiles.stripHtml(c.tiles, ctx)}</div>` : ''}`,
      onMount: (el, h) => {
        Images.hydrate(el);
        TestTiles.bindStrip(el, ctx, 'combination_detail', () => { h.close(); onChange && onChange(); });
        el.querySelectorAll('[data-project]').forEach(b => { b.onclick = () => { h.close(); Router.navigate('#project/' + b.dataset.project); }; });
        el.querySelectorAll('[data-collection]').forEach(b => { b.onclick = () => { h.close(); Router.navigate('#collection/' + b.dataset.collection); }; });
      },
      onConfirm: async (h) => {
        const name = h.el.querySelector('#gc-name').value.trim();
        if (name && name !== c.name) {
          const t = new Date().toISOString();
          const base = c.persisted ? Data.editable(c.persisted) : {
            id: crypto.randomUUID(), glaze_names_raw: c.key, clay_body: '', cone_temp: '', method: '',
            dip_time_seconds: 0, notes: '', is_imported: false, hero_image_path: null, hero_thumbnail_path: null,
            created_at: t, deleted_at: null,
          };
          await App.saveData('persisted_glaze_combos', { ...base, custom_name: name, updated_at: t });
          onChange && onChange();
        }
      },
    });
  },
};

window.GlazesView = GlazesView;
window.GlazeCombination = GlazeCombination;
