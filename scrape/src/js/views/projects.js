// My Pieces — web port of ProjectsListView.swift.
const ProjectsView = {
  el: () => document.getElementById('view-projects'),
  S: { chip: 'all', search: '', filters: {}, combine: false, selected: new Set() },
  ctx: null,
  stages: [],

  async render() {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    const [ctx, stages] = await Promise.all([Data.glazeContext(), Library.stages()]);
    this.ctx = ctx;
    this.stages = stages;
    this.draw();
  },

  cleanup() {
    UI.closeMenu();
    this.S.combine = false;
    this.S.selected = new Set();
    const bar = document.getElementById('pj-combine-bar');
    if (bar) bar.remove();
  },

  stageOfProject(p) { return Data.projectStage(this.ctx.stagesByProject[p.id]) || null; },
  itemStages(c) { return Data.itemStages(c, this.ctx.itemsByCollection[c.id], this.ctx.stagesByCollection[c.id]); },
  collectionEntryStage(c) { return Data.projectStage(this.ctx.stagesByCollection[c.id]) || 'Project'; },

  // Collection-level apps plus every item's own apps (item apps link to the item only, as on iOS).
  collectionApps(c) {
    const own = this.ctx.appsByCollection[c.id] || [];
    const items = (this.ctx.itemsByCollection[c.id] || []).flatMap(i => this.ctx.appsByItem[i.id] || []);
    return [...new Map([...own, ...items].map(a => [a.id, a])).values()];
  },

  glazeNames(rows) {
    return rows.map(a => (this.ctx.glazesById[a.glaze_id] || {}).name).filter(Boolean);
  },

  items() {
    const ctx = this.ctx;
    const list = [
      ...ctx.projects.map(p => ({ kind: 'project', rec: p })),
      ...(this.S.combine ? [] : ctx.collections.map(c => ({ kind: 'collection', rec: c }))),
    ];
    return list.sort((a, b) => Data.time(b.rec, 'created_at') - Data.time(a.rec, 'created_at'));
  },

  matchesChip(it) {
    const chip = this.S.chip;
    const r = it.rec;
    const notStarted = ['Draft', 'Complete', 'Sold', 'Archived'];
    if (it.kind === 'project') {
      const stage = this.stageOfProject(r);
      if (chip === 'all') return stage !== 'Archived';
      if (chip === 'shared') return r.is_shared_with_me === true;
      if (r.is_shared_only) return false;
      if (chip === 'progress') return !notStarted.includes(stage);
      return stage === chip;
    }
    const raws = this.itemStages(r);
    const any = raws.length ? raws : [this.collectionEntryStage(r)];
    if (chip === 'all') return !raws.length || raws.some(s => s !== 'Archived');
    if (chip === 'shared') return r.is_shared_with_me === true;
    if (chip === 'progress') return any.some(s => !notStarted.includes(s));
    return any.includes(chip) || this.collectionEntryStage(r) === chip && !raws.length;
  },

  matchesSearch(it) {
    const q = this.S.search.trim().toLowerCase();
    if (!q) return true;
    const ctx = this.ctx;
    const r = it.rec;
    const glazeBits = (apps) => apps.flatMap(a => { const g = ctx.glazesById[a.glaze_id] || {}; return [g.name, g.brand, a.notes]; });
    const base = [r.name, r.clay_body, r.form, r.location, r.studio_name, r.cone_temp, r.notes, r.forming_method];
    let extra;
    if (it.kind === 'project') {
      extra = [r.customer_tag, ...glazeBits(ctx.appsByProject[r.id] || []),
        ...(ctx.stagesByProject[r.id] || []).flatMap(e => [e.stage, e.location, e.notes])];
    } else {
      const items = ctx.itemsByCollection[r.id] || [];
      extra = [...glazeBits(this.collectionApps(r)), ...items.map(i => i.notes),
        ...(ctx.stagesByCollection[r.id] || []).flatMap(e => [e.stage, e.location, e.notes])];
    }
    return [...base, ...extra].some(v => (v || '').toLowerCase().includes(q));
  },

  matchesFilters(it) {
    const f = this.S.filters;
    const r = it.rec;
    if (f.clay && r.clay_body !== f.clay) return false;
    if (f.form && r.form !== f.form) return false;
    if (f.cone && r.cone_temp !== f.cone) return false;
    if (f.method && r.forming_method !== f.method) return false;
    if (f.studio && r.studio_name !== f.studio) return false;
    if (f.glazes && f.glazes.length) {
      const apps = it.kind === 'project' ? (this.ctx.appsByProject[r.id] || []) : this.collectionApps(r);
      const names = new Set(this.glazeNames(apps));
      if (!f.glazes.every(g => names.has(g))) return false;
    }
    return true;
  },

  thumbFor(it) {
    const ctx = this.ctx;
    const r = it.rec;
    if (it.kind === 'project') {
      const ph = Data.displayPhoto(r, ctx.photosByProject[r.id]);
      return ph ? { kind: 'photo', id: ph.id, path: ph.thumbnail_path || ph.image_path } : null;
    }
    const cp = (ctx.photosByCollection[r.id] || []).slice().sort((a, b) => Data.time(a) - Data.time(b))[0];
    if (cp) return { kind: 'photo', id: cp.id, path: cp.thumbnail_path || cp.image_path };
    const items = (ctx.itemsByCollection[r.id] || []).slice().sort((a, b) => a.item_index - b.item_index);
    const chosen = r.display_photo_item_index != null ? items.find(i => i.item_index === r.display_photo_item_index) : null;
    const it2 = (chosen && (chosen.thumbnail_path || chosen.image_path)) ? chosen : items.find(i => i.thumbnail_path || i.image_path);
    return it2 ? { kind: 'item', id: it2.id, path: it2.thumbnail_path || it2.image_path } : null;
  },

  draw() {
    const el = this.el();
    const S = this.S;
    const filterCount = Object.keys(S.filters).filter(k => S.filters[k] && (!Array.isArray(S.filters[k]) || S.filters[k].length)).length;
    const visible = this.stages.filter(s => s.is_visible !== false);
    const chips = [{ v: 'all', l: 'All' }, { v: 'progress', l: 'In Progress' }, { v: 'shared', l: 'Shared' }, ...visible.map(s => ({ v: s.base_name, l: s.display_name }))];
    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">My Pieces</h1>
        <button type="button" class="btn btn-primary btn-sm pj-add" id="pj-add" aria-haspopup="menu">${UI.icon('plus', 14)} Add</button>
      </div>
      <div class="cm-search-row">
        <div class="cm-search">
          ${UI.icon('search', 16)}
          <input type="text" id="pj-q" placeholder="Search by name, glaze, clay, studio..." value="${UI.escape(S.search)}" aria-label="Search pieces">
          <button type="button" class="cm-search-clear" id="pj-q-clear" aria-label="Clear search" ${S.search ? '' : 'hidden'}>${UI.icon('xCircle', 16)}</button>
          <button type="button" class="cm-filter-btn ${filterCount ? 'is-active' : ''}" id="pj-filter" aria-label="Filters">${UI.icon('filter', 18)}</button>
        </div>
      </div>
      ${this.filterChipsHtml()}
      <div class="pj-chips chip-row" role="radiogroup" aria-label="Stage filter">
        ${chips.map(c => `<button type="button" class="pj-chip ${S.chip === c.v ? 'is-on' : ''}" role="radio" aria-checked="${S.chip === c.v}" data-chip="${UI.escape(c.v)}">${UI.escape(c.l)}</button>`).join('')}
      </div>
      <div id="pj-list"></div>`;
    this.drawList();
    this.bind();
  },

  filterChipsHtml() {
    const f = this.S.filters;
    const chips = [];
    if (f.clay) chips.push(['Clay: ' + f.clay, 'clay']);
    if (f.form) chips.push(['Form: ' + f.form, 'form']);
    if (f.cone) chips.push(['Cone: ' + f.cone, 'cone']);
    if (f.method) chips.push(['Method: ' + f.method, 'method']);
    if (f.studio) chips.push(['Studio: ' + f.studio, 'studio']);
    if (f.glazes && f.glazes.length) chips.push(['Glazes: ' + f.glazes.slice().sort().join(', '), 'glazes']);
    if (!chips.length) return '';
    return `<div class="cm-chip-scroll cm-fchips gz-chips">${chips.map(([l, k]) => `<span class="cm-fchip">${UI.escape(l)}<button type="button" data-rmf="${k}" aria-label="Remove ${UI.escape(l)}">${UI.icon('close', 10)}</button></span>`).join('')}<button type="button" class="cm-clear-all" data-clearf>Clear all</button></div>`;
  },

  cardHtml(it) {
    const r = it.rec;
    const thumb = this.thumbFor(it);
    const sub = [r.clay_body, r.form].filter(Boolean).join(' · ');
    let stageHtml = '';
    if (it.kind === 'project') {
      if (!r.is_shared_only) stageHtml = Data.stageChip(this.stages, this.stageOfProject(r));
    } else {
      const raws = this.itemStages(r);
      const distinct = [...new Set(raws)];
      if (distinct.length > 1) {
        stageHtml = distinct.sort((a, b) => Library.sortIndex(this.stages, a) - Library.sortIndex(this.stages, b))
          .map(s => Data.stageChip(this.stages, s, { count: raws.filter(x => x === s).length })).join('');
      } else {
        stageHtml = Data.stageChip(this.stages, distinct[0] || this.collectionEntryStage(r));
      }
    }
    const sel = this.S.combine && this.S.selected.has(r.id);
    return `<div class="pj-card ${sel ? 'is-selected' : ''}" data-kind="${it.kind}" data-id="${UI.escape(r.id)}" role="${this.S.combine ? 'checkbox' : 'link'}" ${this.S.combine ? `aria-checked="${sel}"` : ''} tabindex="0" aria-label="${UI.escape(r.name || 'Untitled')}">
      ${this.S.combine ? `<span class="pj-check ${sel ? 'is-on' : ''}">${UI.icon(sel ? 'check' : 'circle', 16)}</span>` : ''}
      <span class="pj-thumb">
        <span class="pp-img-fallback">${UI.icon(it.kind === 'project' ? 'cup' : 'stack', 22)}</span>
        ${thumb ? Images.tag(thumb.kind, thumb.id, thumb.path) : ''}
        ${it.kind === 'collection' ? `<span class="pj-qty">×${r.quantity}</span>` : ''}
      </span>
      <span class="pj-main">
        <span class="pj-name">${UI.escape(r.name || 'Untitled')}</span>
        ${sub ? `<span class="pj-sub">${UI.escape(sub)}</span>` : ''}
        <span class="pj-badges">${r.is_shared_with_me ? `<span class="gz-badge terracotta">${UI.icon('people', 11)}Shared</span>` : ''}${stageHtml}</span>
      </span>
      ${this.S.combine || r.is_shared_only ? '' : `<button type="button" class="pj-next" data-next="${UI.escape(r.id)}" title="Move to the next stage" aria-label="Next step for ${UI.escape(r.name || 'piece')}">Next ${UI.icon('chevronRight', 12)}</button>`}
      ${this.S.combine ? '' : `<button type="button" class="ios-icon-btn muted pj-more" data-more="${UI.escape(r.id)}" aria-label="Actions for ${UI.escape(r.name || 'piece')}">${UI.icon('chevrons', 16)}</button>`}
    </div>`;
  },

  drawList() {
    const host = this.el().querySelector('#pj-list');
    const list = this.items().filter(it => this.matchesChip(it) && this.matchesSearch(it) && this.matchesFilters(it));
    host.innerHTML = list.length
      ? `<div class="pj-grid">${list.map(it => this.cardHtml(it)).join('')}</div>`
      : `<div class="empty-state">${UI.icon('cup', 40)}<div class="empty-state-title">No pieces yet</div><div class="empty-state-text">Tap + to track your first piece</div></div>`;
    Images.hydrate(host);
    host.querySelectorAll('.pj-card').forEach(card => {
      const open = () => {
        if (this.S.combine) {
          const sel = this.S.selected;
          if (sel.has(card.dataset.id)) sel.delete(card.dataset.id); else sel.add(card.dataset.id);
          this.drawList();
          this.drawCombineBar();
          const again = this.el().querySelector(`.pj-card[data-id="${CSS.escape(card.dataset.id)}"]`);
          if (again) again.focus();
          return;
        }
        Router.navigate((card.dataset.kind === 'project' ? '#project/' : '#collection/') + card.dataset.id);
      };
      card.onclick = (e) => { if (!e.target.closest('[data-more], [data-next]')) open(); };
      card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
    });
    host.querySelectorAll('[data-next]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        const card = b.closest('.pj-card');
        const done = () => this.render();
        if (card.dataset.kind === 'project') StageSheets.advanceProject(this.ctx.projectsById[card.dataset.id], done);
        else StageSheets.advanceCollection(this.ctx.collectionsById[card.dataset.id], done);
      };
    });
    host.querySelectorAll('[data-more]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        const card = b.closest('.pj-card');
        this.rowMenu(b, card.dataset.kind, card.dataset.id);
      };
    });
  },

  rowMenu(anchor, kind, id) {
    const ctx = this.ctx;
    const r = kind === 'project' ? ctx.projectsById[id] : ctx.collectionsById[id];
    const done = () => this.render();
    const items = [];
    if (r.is_shared_only) {
      items.push({ label: 'Start Tracking', onSelect: async () => { await App.saveData(kind === 'project' ? 'projects' : 'collections', { ...Data.editable(r), is_shared_only: false }); done(); } });
    } else {
      if (r.is_shared_with_me) items.push({ label: 'Shared Only', onSelect: async () => { await App.saveData(kind === 'project' ? 'projects' : 'collections', { ...Data.editable(r), is_shared_only: true }); done(); } });
      const glazing = kind === 'project'
        ? Data.stageConfig(this.stages, this.stageOfProject(r)).stage_type === 'glazing'
        : [this.collectionEntryStage(r), ...this.itemStages(r)].some(s => Data.stageConfig(this.stages, s).stage_type === 'glazing');
      if (glazing) items.push({ label: 'Add Glaze', onSelect: () => kind === 'project' ? StageSheets.addGlaze(r, done) : StageSheets.addCollectionGlaze(r, {}, done) });
      items.push({ label: 'Next Step', onSelect: () => kind === 'project' ? StageSheets.advanceProject(r, done) : StageSheets.advanceCollection(r, done) });
    }
    items.push({ label: 'Delete', destructive: true, onSelect: () => ProjectActions.confirmDelete(kind, r, ctx, done) });
    UI.menu(anchor, [{ items }]);
  },

  bind() {
    const el = this.el();
    const S = this.S;
    const q = el.querySelector('#pj-q');
    const clear = el.querySelector('#pj-q-clear');
    q.oninput = () => { S.search = q.value; clear.hidden = !q.value; this.drawList(); };
    clear.onclick = () => { S.search = ''; q.value = ''; clear.hidden = true; this.drawList(); q.focus(); };
    el.querySelectorAll('[data-chip]').forEach(b => {
      b.onclick = () => { S.chip = S.chip === b.dataset.chip ? 'all' : b.dataset.chip; this.draw(); };
    });
    const add = el.querySelector('#pj-add');
    add.onclick = () => UI.menu(add, [{ items: [
      { label: 'New Piece', onSelect: async () => { if (await ProGates.canCreatePiece()) Router.navigate('#new-project'); } },
      { label: 'New Collection', onSelect: () => { if (ProGates.canCreateCollection()) Router.navigate('#new-collection'); } },
    ] }, { items: [
      { label: 'Combine into Collection', onSelect: () => {
        if (!App.requirePro('Combining projects into a collection is a Pro feature.', 'combine')) return;
        S.combine = true;
        S.selected = new Set();
        this.draw();
      } },
    ] }]);
    this.drawCombineBar();
    el.querySelector('#pj-filter').onclick = () => this.filterSheet();
    el.querySelectorAll('[data-rmf]').forEach(b => { b.onclick = () => { delete S.filters[b.dataset.rmf]; this.draw(); }; });
    const cf = el.querySelector('[data-clearf]');
    if (cf) cf.onclick = () => { S.filters = {}; this.draw(); };
  },

  drawCombineBar() {
    let bar = document.getElementById('pj-combine-bar');
    if (!this.S.combine) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'pj-combine-bar';
      bar.className = 'pj-combine-bar';
      document.body.appendChild(bar);
    }
    const n = this.S.selected.size;
    bar.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" id="pj-cb-cancel">Cancel</button>
      <span>${n} selected</span>
      <button type="button" class="btn btn-primary btn-sm" id="pj-cb-go" ${n ? '' : 'disabled'}>Combine</button>`;
    bar.querySelector('#pj-cb-cancel').onclick = () => { this.S.combine = false; this.S.selected = new Set(); this.draw(); };
    bar.querySelector('#pj-cb-go').onclick = () => {
      const projects = [...this.S.selected].map(id => this.ctx.projectsById[id]).filter(Boolean);
      CombineSheet.open(projects, this.ctx, this.stages, () => { this.S.combine = false; this.S.selected = new Set(); this.render(); });
    };
  },

  filterSheet() {
    const ctx = this.ctx;
    const all = [...ctx.projects, ...ctx.collections];
    const uniq = (k) => [...new Set(all.map(r => r[k]).filter(Boolean))].sort();
    const f = { ...this.S.filters, glazes: [...(this.S.filters.glazes || [])] };
    const glazeNames = [...new Set(ctx.glazes.map(g => g.name).filter(Boolean))].sort();
    const sel = (key, label, opts) => `<div class="ios-row"><label class="ios-row-label" for="pf-${key}">${label}</label><span class="ios-row-value">
      <select class="ios-select" id="pf-${key}" data-key="${key}"><option value="">Any</option>${opts.map(o => `<option ${f[key] === o ? 'selected' : ''}>${UI.escape(o)}</option>`).join('')}</select></span></div>`;
    UI.sheet({
      title: 'Filter Pieces', confirmLabel: 'Apply', size: 'large',
      body: `<div class="ios-card">
          ${sel('clay', 'Clay Body', uniq('clay_body'))}
          ${sel('form', 'Form', uniq('form'))}
          ${sel('cone', 'Cone', PP.CONES)}
          ${sel('method', 'Method', PP.FORMING_METHODS)}
          ${sel('studio', 'Studio', uniq('studio_name'))}
        </div>
        <div class="sheet-section" style="margin-top:16px"><div class="sheet-section-title">Glazes</div>
          <div class="ios-card ios-card-pad"><div class="chip-row wrap">${glazeNames.map(n => `<button type="button" class="chip ${f.glazes.includes(n) ? 'active' : ''}" style="${f.glazes.includes(n) ? 'background:var(--cobalt)' : ''}" data-glaze="${UI.escape(n)}">${UI.escape(n)}</button>`).join('') || '<span class="ios-caption">No glazes in your library yet.</span>'}</div></div></div>
        <button type="button" class="ios-link-btn st-danger" id="pf-reset">Reset All</button>`,
      onMount: (el) => {
        el.querySelectorAll('select[data-key]').forEach(s => { s.onchange = () => { f[s.dataset.key] = s.value || undefined; }; });
        el.querySelectorAll('[data-glaze]').forEach(b => {
          b.onclick = () => {
            const n = b.dataset.glaze;
            const on = f.glazes.includes(n);
            f.glazes = on ? f.glazes.filter(x => x !== n) : [...f.glazes, n];
            b.classList.toggle('active', !on);
            b.style.background = on ? '' : 'var(--cobalt)';
          };
        });
        el.querySelector('#pf-reset').onclick = () => {
          Object.keys(f).forEach(k => delete f[k]);
          f.glazes = [];
          el.querySelectorAll('select').forEach(s => { s.value = ''; });
          el.querySelectorAll('[data-glaze]').forEach(b => { b.classList.remove('active'); b.style.background = ''; });
        };
      },
      onConfirm: () => {
        Object.keys(f).forEach(k => { if (!f[k] || (Array.isArray(f[k]) && !f[k].length)) delete f[k]; });
        this.S.filters = f;
        this.draw();
      },
    });
  },
};

// Delete with cascade, shared by the list and detail pages.
const ProjectActions = {
  glazesUsingPhoto(project, ctx) {
    const ph = Data.displayPhoto(project, ctx.photosByProject[project.id]);
    if (!ph) return [];
    return ctx.glazes.filter(g => !g.display_image_path && !g.display_thumbnail_path
      && Data.glazeImage(g, ctx).id === ph.id).map(g => g.name);
  },

  confirmDelete(kind, r, ctx, done, { title = 'Delete this item?', projectMessage } = {}) {
    let message;
    if (kind === 'project') {
      const names = this.glazesUsingPhoto(r, ctx);
      message = names.length
        ? `This project's photo is currently displayed on ${names.join(', ')}. Deleting it will remove the display photo from ${names.length === 1 ? 'that glaze' : 'those glazes'}. This action cannot be undone.`
        : (projectMessage || 'This project and all its photos, glazes, and stage history will be permanently deleted.');
    } else {
      message = 'This collection and all its items, photos, and glazes will be permanently deleted.';
    }
    UI.alert({
      title, message,
      buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
        await this.cascadeDelete(kind, r, ctx);
        done && done();
      } }],
    });
  },

  async cascadeDelete(kind, r, ctx) {
    const del = (t, id) => App.deleteData(t, id).catch(() => {});
    if (kind === 'project') {
      const apps = ctx.appsByProject[r.id] || [];
      for (const a of apps) for (const p of ctx.photosByApp[a.id] || []) await del('photos', p.id);
      for (const p of ctx.photosByProject[r.id] || []) await del('photos', p.id);
      for (const e of ctx.stagesByProject[r.id] || []) await del('stage_entries', e.id);
      for (const a of apps) await del('glaze_applications', a.id);
      await del('projects', r.id);
    } else {
      const items = ctx.itemsByCollection[r.id] || [];
      const apps = [...(ctx.appsByCollection[r.id] || []), ...items.flatMap(i => ctx.appsByItem[i.id] || [])];
      for (const a of apps) for (const p of ctx.photosByApp[a.id] || []) await del('photos', p.id);
      for (const p of ctx.photosByCollection[r.id] || []) await del('photos', p.id);
      for (const e of ctx.stagesByCollection[r.id] || []) await del('stage_entries', e.id);
      for (const a of apps) await del('glaze_applications', a.id);
      for (const i of ctx.itemsByCollection[r.id] || []) await del('collection_items', i.id);
      await del('collections', r.id);
    }
  },
};

// Combine into Collection (CombineProjectsSheet.swift).
const CombineSheet = {
  open(projects, ctx, stages, onDone) {
    const same = (k) => new Set(projects.map(p => p[k] || '')).size <= 1;
    const first = projects[0] || {};
    const st = { mode: 'new', name: projects.length === 1 ? (first.name || '') : '', target: null, removeOriginals: true };
    const collections = ctx.collections.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    let handle;
    const draw = () => {
      const r = handle.el.querySelector('#cb-root');
      const shared = (label, k) => `<div class="ios-row"><span class="ios-row-label">${label}</span><span class="ios-row-value">${same(k) ? UI.escape(first[k] || '—') : '<span class="muted">Varies — stored per item</span>'}</span></div>`;
      r.innerHTML = `
        <div class="sheet-section">${UI.segmented('cb-mode', [{ value: 'new', label: 'New Collection' }, { value: 'existing', label: 'Existing Collection' }], st.mode, 'full')}</div>
        ${st.mode === 'new'
          ? `<div class="sheet-section"><div class="sheet-section-title">Name</div><div class="ios-card"><div class="ios-row"><input class="ios-input left" id="cb-name" placeholder="Collection Name" value="${UI.escape(st.name)}"></div></div></div>`
          : `<div class="sheet-section"><div class="sheet-section-title">Select Collection</div><div class="ios-card">${collections.length ? collections.map(c => `
              <button type="button" class="ios-row cb-col" data-col="${c.id}"><span style="flex:1;text-align:left"><strong>${UI.escape(c.name || 'Untitled Collection')}</strong><br><span class="ios-caption">${c.quantity} items${c.form ? ' · ' + UI.escape(c.form) : ''}</span></span>${st.target === c.id ? UI.icon('check', 16) : ''}</button>`).join('') : '<div class="ios-row"><span class="ios-caption">No collections yet</span></div>'}</div></div>`}
        <div class="sheet-section"><div class="sheet-section-title">${projects.length} Project${projects.length === 1 ? '' : 's'}</div><div class="ios-card">${projects.map(p => {
          const ph = Data.displayPhoto(p, ctx.photosByProject[p.id]);
          return `<div class="ios-row"><span class="gz-thumb" style="width:40px;height:40px">${UI.icon('cup', 14)}${ph ? Images.tag('photo', ph.id, ph.thumbnail_path) : ''}</span>
            <span style="flex:1;min-width:0"><strong>${UI.escape(p.name || 'Untitled')}</strong><br><span class="ios-caption">${UI.escape([p.form, p.clay_body].filter(Boolean).join(' · '))}</span></span>
            ${Data.stageChip(stages, Data.projectStage(ctx.stagesByProject[p.id]))}</div>`;
        }).join('')}</div></div>
        <div class="sheet-section"><div class="sheet-section-title">Shared Properties</div><div class="ios-card">
          ${shared('Form', 'form')}${shared('Clay Body', 'clay_body')}${shared('Method', 'forming_method')}</div>
          <div class="sheet-section-footer">When all items share the same value, it's shown at the collection level. Otherwise each item keeps its own.</div></div>
        <div class="sheet-section"><div class="ios-card"><div class="ios-row"><span style="flex:1">Remove original projects</span>${UI.toggle('cb-remove', st.removeOriginals)}</div></div>
          <div class="sheet-section-footer">${st.removeOriginals ? 'The original projects will be deleted after combining. All photos, glazes, and stage history are preserved.' : 'The original projects will be kept alongside the collection.'}</div></div>`;
      Images.hydrate(r);
      UI.bindSegmented(r, 'cb-mode', (m) => { st.mode = m; draw(); });
      const n = r.querySelector('#cb-name');
      if (n) n.oninput = () => { st.name = n.value; sync(); };
      r.querySelectorAll('[data-col]').forEach(b => { b.onclick = () => { st.target = b.dataset.col; draw(); }; });
      r.querySelector('#cb-remove').onchange = (e) => { st.removeOriginals = e.target.checked; draw(); };
      sync();
    };
    const sync = () => {
      handle.setConfirmLabel(st.mode === 'new' ? 'Create' : 'Add');
      handle.setConfirmEnabled(st.mode === 'new' ? !!st.name.trim() : !!st.target);
    };
    handle = UI.sheet({
      title: 'Combine', confirmLabel: 'Create', size: 'large', body: '<div id="cb-root"></div>',
      onConfirm: async (h) => {
        h.setBusy(true);
        try {
          const id = await this.save(projects, ctx, st);
          App.showToast('Combined into collection');
          onDone && onDone();
          Router.navigate('#collection/' + id);
          return true;
        } catch (e) { App.showToast('Could not combine: ' + e.message, 5000); h.setBusy(false); return false; }
      },
    });
    draw();
  },

  async copyPhotoFiles(ph, newId, kind) {
    if (ph.image_path || ph.thumbnail_path) return { image_path: ph.image_path || null, thumbnail_path: ph.thumbnail_path || null };
    const full = await DB.getBlob('photo:' + ph.id + ':full');
    const thumb = await DB.getBlob('photo:' + ph.id + ':thumb');
    if (full) await DB.putBlob(`${kind}:${newId}:full`, full);
    if (thumb) await DB.putBlob(`${kind}:${newId}:thumb`, thumb);
    return { image_path: null, thumbnail_path: null };
  },

  async save(projects, ctx, st) {
    const same = (k) => new Set(projects.map(p => p[k] || '')).size <= 1;
    const first = projects[0];
    let col;
    let startIndex = 0;
    if (st.mode === 'new') {
      col = Records.collection({
        name: st.name.trim(), form: same('form') ? first.form : '', clay_body: same('clay_body') ? first.clay_body : '',
        forming_method: same('forming_method') ? first.forming_method : 'Wheel Thrown', quantity: projects.length,
        location: first.location || '', studio_name: same('studio_name') ? first.studio_name : '', cone_temp: same('cone_temp') ? first.cone_temp : '',
        weight_unit: first.weight_unit, dim_unit: first.dim_unit, all_weights_same: false, all_dimensions_same: false,
      });
      await App.saveData('collections', col);
      const firstStage = Data.projectStage(ctx.stagesByProject[first.id]);
      if (firstStage) await App.saveData('stage_entries', Records.stageEntry({ collection_id: col.id, stage: firstStage }));
    } else {
      col = { ...Data.editable(ctx.collectionsById[st.target]) };
      const existing = ctx.itemsByCollection[col.id] || [];
      startIndex = existing.reduce((m, i) => Math.max(m, i.item_index + 1), 0);
      for (const [field, key] of [['form', 'form'], ['clay_body', 'clay_body'], ['forming_method', 'forming_method']]) {
        if (!projects.some(p => (p[key] || '') !== (col[field] || ''))) continue;
        for (const it of existing) {
          if (!it[field]) await App.saveData('collection_items', { ...Data.editable(it), [field]: col[field] });
        }
      }
      col.quantity = startIndex + projects.length;
      col.all_weights_same = false;
      col.all_dimensions_same = false;
      await App.saveData('collections', col);
    }

    for (let n = 0; n < projects.length; n++) {
      const p = projects[n];
      const itemId = Records.uuid();
      const photos = ctx.photosByProject[p.id] || [];
      const display = Data.displayPhoto(p, photos) || photos[0];
      const files = display ? await this.copyPhotoFiles(display, itemId, 'item') : { image_path: null, thumbnail_path: null };
      const pos = (v) => (v > 0 ? v : null);
      await App.saveData('collection_items', Records.collectionItem({
        id: itemId, collection_id: col.id, item_index: startIndex + n, notes: p.notes,
        stage: Data.projectStage(ctx.stagesByProject[p.id]),
        clay_body: p.clay_body !== col.clay_body ? p.clay_body : null,
        forming_method: p.forming_method !== col.forming_method ? p.forming_method : null,
        form: p.form !== col.form ? p.form : null,
        cone_temp: p.cone_temp !== col.cone_temp ? p.cone_temp : null,
        weight_pounds: pos(p.weight_pounds), weight_ounces: pos(p.weight_ounces), weight_kg: pos(p.weight_kg),
        dim_length: pos(p.dim_length), dim_width: pos(p.dim_width), dim_height: pos(p.dim_height),
        sale_price: p.sale_price ?? null, ...files,
      }));
      for (const a of ctx.appsByProject[p.id] || []) {
        const copy = Records.glazeApplication({
          collection_item_id: itemId, glaze_id: a.glaze_id, sequence: a.sequence, glaze_location: a.glaze_location,
          method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats, notes: a.notes,
        });
        copy.result = a.result || '';
        await App.saveData('glaze_applications', copy);
      }
      for (const ph of photos) {
        const newId = Records.uuid();
        const f = await this.copyPhotoFiles(ph, newId, 'photo');
        await App.saveData('photos', Records.photo({ id: newId, collection_id: col.id, category: ph.category || 'Process', ...f }));
      }
    }
    if (st.removeOriginals) for (const p of projects) await ProjectActions.cascadeDelete('project', p, ctx);
    return col.id;
  },
};

window.ProjectsView = ProjectsView;
window.CombineSheet = CombineSheet;
window.ProjectActions = ProjectActions;
