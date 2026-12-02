// Glaze detail — web port of GlazeDetailView.swift.
const GlazeDetailView = {
  el: () => document.getElementById('view-glaze-detail'),
  ctx: null,
  g: null,
  S: null,

  async render(id) {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    this.ctx = await Data.glazeContext();
    this.g = this.ctx.glazesById[id];
    if (!this.g) {
      el.innerHTML = '<div class="empty-state"><div class="empty-state-title">Glaze not found</div></div>';
      return;
    }
    this.S = this.S && this.S.id === id ? this.S : { id, editing: false, showRecipe: false, showResults: true, showAnalytics: false, viewAll: false, unit: 'g', expanded: null, adding: false, addResult: null };
    this.draw();
  },

  cleanup() { UI.closeMenu(); },

  async saveGlaze(patch) {
    Object.assign(this.g, patch);
    await App.saveData('glazes', Data.editable(this.g));
  },

  // GlazeRecipeComponent.toGrams / displayAmount
  toGrams(c) {
    const f = { g: 1, kg: 1000, lb: 453.592, oz: 28.3495, 'wt%': 1 }[c.unit] || 1;
    return (Number(c.amount) || 0) * f;
  },
  displayAmount(c, unit, total) {
    let v;
    if (unit === c.unit) v = Number(c.amount) || 0;
    else if (unit === 'wt%') v = total > 0 ? this.toGrams(c) / total * 100 : 0;
    else v = this.toGrams(c) / ({ g: 1, kg: 1000, lb: 453.592, oz: 28.3495 }[unit] || 1);
    if (v === 0) return '0';
    if (Number.isInteger(v)) return String(v);
    return v < 10 ? v.toFixed(2) : v.toFixed(1);
  },

  resultEntries() {
    const ctx = this.ctx;
    const g = this.g;
    const own = (ctx.photosByGlazeResult[g.id] || []).slice().sort((a, b) => Data.time(b) - Data.time(a))
      .map(p => ({ photo: p, title: p.notes || 'Test Result', standalone: true }));
    const apps = (ctx.appsByGlaze[g.id] || []).slice().sort((a, b) => Data.time(b, 'created_at') - Data.time(a, 'created_at'));
    const fromApps = apps.flatMap(a => (ctx.photosByApp[a.id] || []).map(p => ({ photo: p, title: (ctx.projectsById[a.project_id] || {}).name || 'Untitled', standalone: false })));
    return [...own, ...fromApps];
  },

  featured() {
    return new Set((this.g.featured_result_photo_ids_raw || '').split(',').map(s => s.trim()).filter(Boolean));
  },

  draw() {
    const el = this.el();
    const g = this.g;
    const S = this.S;
    const ctx = this.ctx;
    const img = Data.glazeImage(g, ctx, 'full');
    const tags = Data.tags(g);
    const matching = ctx.studios.filter(k => k.firing_cone_temp === g.cone_temp);
    const apps = (ctx.appsByGlaze[g.id] || []).slice().sort((a, b) => Data.time(b, 'created_at') - Data.time(a, 'created_at'));
    const e = S.editing;

    el.innerHTML = `
      <div class="detail-header">
        <button class="btn-back" id="gd-back">&larr; Glazes</button>
        <button class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="gd-edit">${e ? 'Done' : 'Edit'}</button>
      </div>
      <div class="gd">
        <div class="gd-head">
          <button type="button" class="gd-img ${e ? 'is-edit' : ''}" id="gd-img" aria-label="${e ? 'Change glaze photo' : 'View photo'}">
            ${UI.icon('photo', 22)}${Images.tag(img.kind, img.id, img.path)}${e ? `<span class="gd-img-edit">${UI.icon('camera', 16)}</span>` : ''}
          </button>
          <div class="gd-head-main">
            ${e ? `
              <input class="field-input" id="gd-name" placeholder="Glaze Name" value="${UI.escape(g.name)}">
              <div class="field-row"><input class="field-input" id="gd-brand" placeholder="Brand" value="${UI.escape(g.brand)}"><input class="field-input" id="gd-code" placeholder="Glaze Code" value="${UI.escape(g.code || '')}"></div>
              <div class="field-row"><select class="field-input" id="gd-cone">${PP.CONES.map(c => `<option ${c === g.cone_temp ? 'selected' : ''}>${c}</option>`).join('')}</select><input class="field-input" id="gd-range" placeholder="Range (e.g. Cone 06–6)" value="${UI.escape(g.firing_range)}"></div>`
            : `
              <h1 class="gd-title">${UI.escape(g.name || 'Unnamed Glaze')}</h1>
              ${[g.brand, g.code].filter(Boolean).length ? `<div class="gd-sub">${UI.escape([g.brand, g.code].filter(Boolean).join(' · '))}</div>` : ''}
              <div class="gd-fire">${UI.escape(g.firing_range || g.cone_temp || '')}</div>`}
          </div>
        </div>

        <div class="gd-chips">
          <span class="gz-badge muted">${UI.icon('flame', 11)}${UI.escape(g.firing_range || g.cone_temp)}</span>
          <button type="button" class="gz-badge ${g.is_food_safe ? 'sage' : 'muted'}" id="gd-food" ${e ? '' : 'disabled'}>${UI.icon(g.is_food_safe ? 'check' : 'close', 11)}${g.is_food_safe ? 'Food Safe' : 'Not Food Safe'}</button>
          ${matching.map(k => `<span class="gz-badge sage">${UI.icon('house', 11)}${UI.escape(k.name)}</span>`).join('')}
          ${ctx.studios.length && !matching.length ? `<span class="gz-badge danger">${UI.icon('info', 11)}No matching studio cone</span>` : ''}
        </div>
        ${tags.length || e ? `<div class="gz-tags gd-tags">${tags.map(t => `<span class="gz-tag">${UI.escape(t)}${e ? `<button type="button" data-untag="${UI.escape(t)}" aria-label="Remove ${UI.escape(t)}">${UI.icon('close', 9)}</button>` : ''}</span>`).join('')}
          ${e ? `<span class="gd-tag-add"><input class="field-input" id="gd-tag" placeholder="Add tag…"><button type="button" class="ios-icon-btn" id="gd-tag-btn" aria-label="Add tag">${UI.icon('plusCircle', 20)}</button></span>` : ''}</div>` : ''}

        ${this.recipeHtml()}
        ${this.resultsHtml()}
        ${TestTiles.stripHtml(Data.tilesForGlaze(g, ctx), ctx, { empty: 'No test tiles use this glaze yet. Add one from Glazes › Test Tiles.' })}

        <section class="gd-sec">
          <div class="gd-sec-head"><span class="gd-label">NOTES</span>${!e && g.notes ? `<button type="button" class="ios-icon-btn" id="gd-notes-edit" aria-label="Edit notes">${UI.icon('chevronRight', 14)}</button>` : ''}</div>
          ${e ? `<textarea class="ios-textarea" id="gd-notes">${UI.escape(g.notes)}</textarea>` : `<p class="gd-notes ${g.notes ? '' : 'muted'}">${UI.escape(g.notes || 'Tap Edit to add notes…')}</p>`}
        </section>

        ${apps.length ? this.analyticsHtml(apps) : ''}
        ${this.usageHtml(apps)}
      </div>`;
    Images.hydrate(el);
    this.bind();
  },

  recipeHtml() {
    const S = this.S;
    const comps = (this.ctx.componentsByGlaze[this.g.id] || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
    const total = comps.reduce((s, c) => s + this.toGrams(c), 0);
    return `<section class="gd-sec">
      <button type="button" class="lib-disclosure" id="gd-recipe-toggle" aria-expanded="${S.showRecipe}">
        <span class="gd-label">RECIPE</span>${comps.length ? `<span class="lib-count">${comps.length}</span>` : ''}<span class="cm-spacer"></span>${UI.icon(S.showRecipe ? 'chevronDown' : 'chevronRight', 14)}
      </button>
      ${S.showRecipe ? `
        <div class="gd-recipe">
          ${comps.length ? `<div class="gd-unit-row"><span class="ios-caption">Display as</span>${UI.segmented('gd-unit', ['g', 'kg', 'lb', 'oz', 'wt%'], S.unit)}</div>
          <div class="ios-card">${comps.map(c => `<div class="lib-recipe-row"><span>${UI.escape(c.material_name || 'Unnamed')}</span><span class="cm-spacer"></span>
            ${S.editing
              ? `<input class="ios-input num" data-amt="${c.id}" inputmode="decimal" value="${c.amount}"><span class="ios-unit">${UI.escape(c.unit)}</span><button type="button" class="ios-icon-btn st-danger" data-rmc="${c.id}" aria-label="Remove ${UI.escape(c.material_name)}">${UI.icon('minusCircle', 20)}</button>`
              : `<span class="gd-amt">${this.displayAmount(c, S.unit, total)}</span><span class="ios-unit">${UI.escape(S.unit)}</span>`}
          </div>`).join('')}</div>
          ${S.editing ? '<button type="button" class="ios-link-btn st-danger" id="gd-clear-recipe">Clear All Components</button>' : ''}`
          : '<div class="ios-caption">No recipe components yet. Tap below to add.</div>'}
          <button type="button" class="ios-link-btn medium" id="gd-add-ing">${UI.icon('plusCircle', 16)}<span>Add Ingredient</span></button>
        </div>` : ''}
    </section>`;
  },

  resultsHtml() {
    const S = this.S;
    const entries = this.resultEntries();
    const feat = this.featured();
    let shown;
    if (S.viewAll) shown = entries;
    else if (!feat.size) shown = entries.slice(0, 3);
    else {
      const f = entries.filter(x => feat.has(x.photo.id));
      shown = f.concat(entries.filter(x => !feat.has(x.photo.id))).slice(0, 3);
    }
    const tile = (x) => `<div class="gd-result ${feat.has(x.photo.id) ? 'is-featured' : ''}">
      <button type="button" class="gd-result-img" data-view="${x.photo.id}" aria-label="View ${UI.escape(x.title)}">${UI.icon('photo', 18)}${Images.tag('photo', x.photo.id, x.photo.thumbnail_path)}</button>
      <span class="gd-result-title">${UI.escape(x.title)}</span>
      ${S.viewAll ? `<button type="button" class="gd-star ${feat.has(x.photo.id) ? 'is-on' : ''}" data-feature="${x.photo.id}" aria-label="Feature">&#9733;</button>` : ''}
      ${S.editing && x.standalone ? `<button type="button" class="gd-result-x" data-rmphoto="${x.photo.id}" aria-label="Delete result photo">${UI.icon('xCircle', 18)}</button>` : ''}
    </div>`;
    const add = S.addResult;
    return `<section class="gd-sec">
      <button type="button" class="lib-disclosure" id="gd-results-toggle" aria-expanded="${S.showResults}">
        <span class="gd-label">RESULTS</span>${entries.length ? `<span class="lib-count">${entries.length}</span>` : ''}<span class="cm-spacer"></span>${UI.icon(S.showResults ? 'chevronDown' : 'chevronRight', 14)}
      </button>
      ${S.showResults ? `
        ${entries.length ? `<div class="gd-results">${shown.map(tile).join('')}</div>` : '<div class="ios-caption">No result photos yet. Tap below to add one.</div>'}
        ${entries.length > 3 ? `<button type="button" class="ios-link-btn" id="gd-viewall">${S.viewAll ? 'Show Less' : `View All (${entries.length})`}</button>` : ''}
        ${add ? `<div class="gd-add-result">
            ${add.image ? `<img src="${add.image.preview}" alt="" class="gd-add-preview"><input class="field-input" id="gd-result-title" placeholder="Title (e.g. Cone 6 Test)"><button type="button" class="btn btn-primary btn-sm" id="gd-result-save">Add</button>`
              : `<button type="button" class="lib-photo-btn" id="gd-result-lib">${UI.icon('photo', 16)}Library</button><button type="button" class="lib-photo-btn" id="gd-result-cam">${UI.icon('camera', 16)}Camera</button>`}
            <button type="button" class="ios-link-btn" id="gd-result-cancel">Cancel</button>
          </div>`
          : `<button type="button" class="ios-link-btn medium" id="gd-add-result">${UI.icon('plusCircle', 16)}<span>Add Result Photo</span></button>`}` : ''}
    </section>`;
  },

  analyticsHtml(apps) {
    const S = this.S;
    const bars = (counts, color) => {
      const max = Math.max(1, ...Object.values(counts));
      return Object.entries(counts).map(([k, v]) => `<div class="gd-bar-row"><span class="gd-bar-label">${UI.escape(k)}</span>
        <span class="gd-bar-track"><span class="gd-bar" style="width:${(v / max) * 100}%;background:${color}"></span></span><span class="gd-bar-val">${v}</span></div>`).join('');
    };
    const dips = {};
    apps.filter(a => a.dip_time_seconds > 0).sort((a, b) => a.dip_time_seconds - b.dip_time_seconds)
      .forEach(a => { const k = a.dip_time_seconds + 's'; dips[k] = (dips[k] || 0) + 1; });
    const methods = {};
    PP.GLAZE_METHODS.forEach(m => { const n = apps.filter(a => a.method === m).length; if (n) methods[m] = n; });
    return `<section class="gd-sec">
      <button type="button" class="lib-disclosure" id="gd-analytics-toggle" aria-expanded="${S.showAnalytics}">
        <span class="gd-label">ANALYTICS</span><span class="cm-spacer"></span>${UI.icon(S.showAnalytics ? 'chevronDown' : 'chevronRight', 14)}
      </button>
      ${S.showAnalytics ? `
        ${Object.keys(dips).length ? `<div class="gd-chart"><div class="ios-caption">Dip Time Distribution</div>${bars(dips, 'var(--cobalt)')}</div>` : ''}
        <div class="gd-chart"><div class="ios-caption">Method Distribution</div>${bars(methods, 'var(--terracotta)')}</div>` : ''}
    </section>`;
  },

  usageHtml(apps) {
    const ctx = this.ctx;
    const S = this.S;
    return `<section class="gd-sec">
      <div class="gd-sec-head"><span class="gd-label">USAGE HISTORY</span>${apps.length ? `<span class="lib-count">${apps.length}</span>` : ''}</div>
      ${apps.length ? `<div class="gd-usage">${apps.map(a => {
        const colId = a.collection_id || (ctx.itemsById[a.collection_item_id] || {}).collection_id;
        const p = ctx.projectsById[a.project_id] || ctx.collectionsById[colId];
        const latest = p ? Data.latestPhoto(ctx.photosByProject[p.id] || ctx.photosByCollection[p.id]) : null;
        const open = S.expanded === a.id;
        const rp = ctx.photosByApp[a.id] || [];
        return `<div class="gd-use">
          <button type="button" class="gd-use-head" data-expand="${a.id}" aria-expanded="${open}">
            <span class="gz-thumb gz-thumb-44">${UI.icon('cup', 16)}${latest ? Images.tag('photo', latest.id, latest.thumbnail_path) : ''}</span>
            <span class="gz-card-main"><span class="gz-card-name">${UI.escape((p && p.name) || 'Untitled')}</span>
              <span class="gz-card-sub">${UI.escape(Data.appSummary(a))}</span>
              ${a.result ? `<span class="gd-use-result">&#9733; ${UI.escape(a.result)}</span>` : ''}</span>
            <span class="gz-card-sub">${new Date(a.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          </button>
          ${open ? `<div class="gd-use-body">
            ${a.notes ? `<div class="ios-subfill" style="padding:8px 10px">${UI.escape(a.notes)}</div>` : ''}
            ${rp.length ? `<div class="gd-results">${rp.map(ph => `<button type="button" class="gd-result-img sm" data-view="${ph.id}">${Images.tag('photo', ph.id, ph.thumbnail_path)}</button>`).join('')}</div>` : ''}
            ${p ? `<button type="button" class="ios-link-btn" data-goto="${a.project_id ? '#project/' : '#collection/'}${p.id}">Go to ${a.project_id ? 'Project' : 'Collection'} &rarr;</button>` : ''}
          </div>` : ''}
        </div>`;
      }).join('')}</div>` : '<div class="ios-caption">This glaze hasn\'t been used on any pieces yet.</div>'}
    </section>`;
  },

  photoUrl(photo, full = true) {
    const path = full ? (photo.image_path || photo.thumbnail_path) : photo.thumbnail_path;
    return path ? Images.publicUrl(path) : null;
  },

  bind() {
    const el = this.el();
    const S = this.S;
    const g = this.g;
    const $ = (id) => el.querySelector('#' + id);
    $('gd-back').onclick = () => Router.navigate('#glazes');
    $('gd-edit').onclick = async () => {
      if (S.editing) {
        const v = (id) => ($(id) ? $(id).value.trim() : undefined);
        await this.saveGlaze({
          name: v('gd-name') || g.name, brand: v('gd-brand') ?? g.brand, code: v('gd-code') || null,
          cone_temp: v('gd-cone') || g.cone_temp, firing_range: v('gd-range') ?? g.firing_range,
          notes: $('gd-notes') ? $('gd-notes').value : g.notes,
        });
        for (const inp of el.querySelectorAll('[data-amt]')) {
          const c = (this.ctx.componentsByGlaze[g.id] || []).find(x => x.id === inp.dataset.amt);
          const n = parseFloat(inp.value);
          if (c && Number.isFinite(n) && n !== c.amount) { c.amount = n; await App.saveData('glaze_recipe_components', Data.editable(c)); }
        }
      }
      S.editing = !S.editing;
      this.draw();
    };
    const food = $('gd-food');
    if (food && S.editing) food.onclick = async () => { await this.saveGlaze({ is_food_safe: !g.is_food_safe }); this.draw(); };

    const addTag = async () => {
      const t = ($('gd-tag').value || '').trim().toLowerCase();
      const tags = Data.tags(g);
      if (!t || tags.includes(t)) return;
      await this.saveGlaze({ tags_raw: [...tags, t].join(',') });
      this.draw();
      $('gd-tag').focus();
    };
    if ($('gd-tag-btn')) { $('gd-tag-btn').onclick = addTag; $('gd-tag').onkeydown = (e) => { if (e.key === 'Enter') addTag(); }; }
    el.querySelectorAll('[data-untag]').forEach(b => {
      b.onclick = async () => {
        const tags = Data.tags(g).filter(t => t !== b.dataset.untag);
        await this.saveGlaze({ tags_raw: tags.length ? tags.join(',') : null });
        this.draw();
      };
    });

    $('gd-img').onclick = () => {
      if (S.editing) { this.photoSheet(); return; }
      const img = Data.glazeImage(g, this.ctx, 'full');
      if (img.path) CommunityViewer.open([Images.publicUrl(img.path)], 0);
    };

    $('gd-recipe-toggle').onclick = () => { S.showRecipe = !S.showRecipe; this.draw(); };
    UI.bindSegmented(el, 'gd-unit', (u) => { S.unit = u; this.draw(); });
    if ($('gd-add-ing')) $('gd-add-ing').onclick = () => this.addIngredient();
    el.querySelectorAll('[data-rmc]').forEach(b => { b.onclick = async () => { await App.deleteData('glaze_recipe_components', b.dataset.rmc); await this.reload(); }; });
    if ($('gd-clear-recipe')) $('gd-clear-recipe').onclick = async () => {
      if (!(await UI.confirm('Clear All Components?', 'This removes every recipe component from this glaze.', 'Clear', true))) return;
      for (const c of this.ctx.componentsByGlaze[g.id] || []) await App.deleteData('glaze_recipe_components', c.id);
      await this.reload();
    };

    $('gd-results-toggle').onclick = () => { S.showResults = !S.showResults; this.draw(); };
    if ($('gd-viewall')) $('gd-viewall').onclick = () => { S.viewAll = !S.viewAll; this.draw(); };
    el.querySelectorAll('[data-feature]').forEach(b => {
      b.onclick = async () => {
        const f = [...this.featured()];
        const id = b.dataset.feature;
        let next = f.includes(id) ? f.filter(x => x !== id) : [...f, id];
        if (next.length > 3) next = next.slice(next.length - 3);
        await this.saveGlaze({ featured_result_photo_ids_raw: next.length ? next.join(',') : null });
        this.draw();
      };
    });
    el.querySelectorAll('[data-view]').forEach(b => {
      b.onclick = () => {
        const photos = this.resultEntries().map(x => x.photo).concat(this.ctx.photos.filter(p => p.id === b.dataset.view));
        const uniq = [...new Map(photos.map(p => [p.id, p])).values()].filter(p => this.photoUrl(p));
        const idx = Math.max(0, uniq.findIndex(p => p.id === b.dataset.view));
        if (uniq.length) CommunityViewer.open(uniq.map(p => this.photoUrl(p)), idx);
      };
    });
    el.querySelectorAll('[data-rmphoto]').forEach(b => {
      b.onclick = async () => {
        await App.deleteData('photos', b.dataset.rmphoto);
        const f = [...this.featured()].filter(x => x !== b.dataset.rmphoto);
        await this.saveGlaze({ featured_result_photo_ids_raw: f.length ? f.join(',') : null });
        await this.reload();
      };
    });
    if ($('gd-add-result')) $('gd-add-result').onclick = () => { S.addResult = { image: null }; this.draw(); };
    if ($('gd-result-cancel')) $('gd-result-cancel').onclick = () => { S.addResult = null; this.draw(); };
    const pickResult = async (capture) => {
      const f = await Images.pick({ capture });
      if (!f) return;
      try { S.addResult.image = await Images.fromFile(f, 200); this.draw(); } catch (e) { App.showToast(e.message); }
    };
    if ($('gd-result-lib')) $('gd-result-lib').onclick = () => pickResult(false);
    if ($('gd-result-cam')) $('gd-result-cam').onclick = () => pickResult(true);
    if ($('gd-result-save')) $('gd-result-save').onclick = async () => {
      const id = Records.uuid();
      const paths = await Images.save('photo', id, S.addResult.image);
      const rec = Records.photo({ id, category: 'Finished', image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath });
      rec.glaze_result_id = g.id;
      rec.notes = $('gd-result-title').value.trim();
      await App.saveData('photos', rec);
      S.addResult = null;
      await this.reload();
    };

    if ($('gd-analytics-toggle')) $('gd-analytics-toggle').onclick = () => { S.showAnalytics = !S.showAnalytics; this.draw(); };
    el.querySelectorAll('[data-expand]').forEach(b => { b.onclick = () => { S.expanded = S.expanded === b.dataset.expand ? null : b.dataset.expand; this.draw(); }; });
    el.querySelectorAll('[data-goto]').forEach(b => { b.onclick = () => Router.navigate(b.dataset.goto); });
    if ($('gd-notes-edit')) $('gd-notes-edit').onclick = () => { S.editing = true; this.draw(); $('gd-notes').focus(); };
    TestTiles.bindStrip(el, this.ctx, 'glaze_detail', () => this.reload());
  },

  async reload() {
    this.ctx = await Data.glazeContext();
    this.g = this.ctx.glazesById[this.S.id];
    this.draw();
  },

  async addIngredient() {
    const g = this.g;
    const materials = await Library.materials();
    const st = { custom: false, material: null, unit: 'g', added: 0 };
    let handle;
    const draw = () => {
      const r = handle.el.querySelector('#ai-root');
      r.innerHTML = `<div class="field-group">
        <div><span class="field-label">MATERIAL</span>
          <div class="lib-recipe-line">
            ${st.custom
              ? '<input class="field-input" id="ai-custom" placeholder="Material name…">'
              : `<button type="button" class="field-input lib-menu-btn" id="ai-mat">${UI.escape(st.material || 'Select material…')} ${UI.icon('chevronDown', 12)}</button>`}
            <button type="button" class="ios-link-btn" id="ai-mode">${st.custom ? 'List' : 'Custom'}</button>
          </div></div>
        <div class="field-row">
          <div><label class="field-label" for="ai-amt">AMOUNT</label><input class="field-input" id="ai-amt" inputmode="decimal" placeholder="0"></div>
          <div><label class="field-label" for="ai-unit">UNIT</label><select class="field-input" id="ai-unit">${PP.RECIPE_UNITS.map(u => `<option ${u === st.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        </div>
        <button type="button" class="btn btn-primary" id="ai-add" disabled>Add Ingredient</button>
        ${st.added ? `<div class="ios-caption">${st.added} ingredient${st.added === 1 ? '' : 's'} added.</div>` : ''}
      </div>`;
      const name = () => st.custom ? (r.querySelector('#ai-custom').value || '').trim() : (st.material || '');
      const amt = r.querySelector('#ai-amt');
      const add = r.querySelector('#ai-add');
      const sync = () => { add.disabled = !name() || !(parseFloat(amt.value) > 0); };
      amt.oninput = sync;
      const custom = r.querySelector('#ai-custom');
      if (custom) custom.oninput = sync;
      r.querySelector('#ai-unit').onchange = (e) => { st.unit = e.target.value; };
      r.querySelector('#ai-mode').onclick = () => { st.custom = !st.custom; st.material = null; draw(); };
      const mat = r.querySelector('#ai-mat');
      if (mat) mat.onclick = () => Library.materialMenu(mat, materials, st.material, (n) => { st.material = n; draw(); });
      add.onclick = async () => {
        const n = name();
        const a = parseFloat(amt.value);
        if (!n || !(a > 0)) return;
        add.disabled = true;
        const comps = (await App.getData('glaze_recipe_components')).filter(c => c.glaze_id === g.id);
        const seq = comps.reduce((m, c) => Math.max(m, c.sequence || 0), -1) + 1;
        await App.saveData('glaze_recipe_components', Records.recipeComponent({ glaze_id: g.id, material_name: n, amount: a, unit: st.unit, sequence: seq }));
        if (!materials.some(m => (m.name || '').toLowerCase() === n.toLowerCase())) {
          const created = Records.componentMaterial({ name: n, category: 'Other', sort_order: materials.filter(m => !m.virtual).reduce((m, x) => Math.max(m, x.sort_order || 0), PP.DEFAULT_MATERIALS.length) + 1 });
          await App.saveData('glaze_component_materials', created);
          materials.push(created);
        }
        st.added++;
        st.material = null;
        draw();
      };
      sync();
    };
    handle = UI.sheet({
      title: 'Add Ingredient', confirmLabel: 'Done', body: '<div id="ai-root"></div>',
      onCancel: () => { if (st.added) this.reload(); },
      onConfirm: async () => { this.S.showRecipe = true; await this.reload(); },
    });
    draw();
  },

  // "Glaze Photo" sheet: upload, pick a result photo, or point at a project.
  photoSheet() {
    const g = this.g;
    const ctx = this.ctx;
    const results = this.resultEntries();
    const seen = new Set();
    const projects = (ctx.appsByGlaze[g.id] || []).map(a => ctx.projectsById[a.project_id]).filter(p => p && !seen.has(p.id) && seen.add(p.id))
      .sort((a, b) => Data.time(b, 'created_at') - Data.time(a, 'created_at'))
      .map(p => ({ p, ph: Data.displayPhoto(p, ctx.photosByProject[p.id]) })).filter(x => x.ph);
    const hasCustom = g.display_image_path || g.display_thumbnail_path || g.display_photo_project_id;
    UI.sheet({
      title: 'Glaze Photo', size: 'large',
      body: `
        <div class="sheet-section"><div class="sheet-section-title">Add Photo</div>
          <div class="lib-photo-actions"><button type="button" class="lib-photo-btn" id="gp-lib">${UI.icon('photo', 16)}Library</button><button type="button" class="lib-photo-btn" id="gp-cam">${UI.icon('camera', 16)}Camera</button></div></div>
        ${results.length ? `<div class="sheet-section"><div class="sheet-section-title">Select from Results</div><div class="gp-grid">${results.map(x => `<button type="button" class="gp-tile" data-result="${x.photo.id}">${Images.tag('photo', x.photo.id, x.photo.thumbnail_path)}</button>`).join('')}</div></div>` : ''}
        ${projects.length ? `<div class="sheet-section"><div class="sheet-section-title">Or Select from Projects</div><div class="gp-grid">${projects.map(x => `<button type="button" class="gp-tile ${g.display_photo_project_id === x.p.id ? 'is-on' : ''}" data-project="${x.p.id}" title="${UI.escape(x.p.name)}">${Images.tag('photo', x.ph.id, x.ph.thumbnail_path)}</button>`).join('')}</div></div>` : ''}
        ${hasCustom ? '<button type="button" class="ios-link-btn st-danger" id="gp-remove">Remove Photo</button>' : ''}`,
      onMount: (el, h) => {
        Images.hydrate(el);
        const upload = async (capture) => {
          const f = await Images.pick({ capture });
          if (!f) return;
          try {
            const image = await Images.fromFile(f, 300);
            const paths = await Images.save('glaze', g.id, image);
            await this.saveGlaze({ display_image_path: paths.imagePath, display_thumbnail_path: paths.thumbnailPath, display_photo_project_id: null });
            h.close();
            await this.reload();
          } catch (e) { App.showToast(e.message); }
        };
        el.querySelector('#gp-lib').onclick = () => upload(false);
        el.querySelector('#gp-cam').onclick = () => upload(true);
        el.querySelectorAll('[data-result]').forEach(b => {
          b.onclick = async () => {
            const ph = ctx.photos.find(p => p.id === b.dataset.result);
            const url = ph && this.photoUrl(ph);
            try {
              let full;
              if (url) full = await Images.fromUrl(url, 2400, 0.85);
              else full = await DB.getBlob('photo:' + ph.id + ':full') || await DB.getBlob('photo:' + ph.id + ':thumb');
              const img = await Images.loadImage(URL.createObjectURL(full));
              const thumb = await Images.toJpeg(img, 300, 0.7);
              const paths = await Images.save('glaze', g.id, { full, thumb });
              await this.saveGlaze({ display_image_path: paths.imagePath, display_thumbnail_path: paths.thumbnailPath, display_photo_project_id: null });
              h.close();
              await this.reload();
            } catch (e) { App.showToast('Could not use that photo: ' + e.message); }
          };
        });
        el.querySelectorAll('[data-project]').forEach(b => {
          b.onclick = async () => {
            await this.saveGlaze({ display_image_path: null, display_thumbnail_path: null, display_photo_project_id: b.dataset.project });
            h.close();
            await this.reload();
          };
        });
        const rm = el.querySelector('#gp-remove');
        if (rm) rm.onclick = async () => {
          await this.saveGlaze({ display_image_path: null, display_thumbnail_path: null, display_photo_project_id: null });
          h.close();
          await this.reload();
        };
      },
    });
  },
};

window.GlazeDetailView = GlazeDetailView;
