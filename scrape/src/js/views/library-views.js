// Clay Library (ClayLibraryView / EditClayView), Glaze Components (GlazeComponentLibraryView),
// Clay Costs (CostSettingsView) and Edit Stages (EditStagesView).
(function () {
  const esc = (s) => UI.escape(s);
  const back = (label = 'Settings', hash = '#settings') => `
    <div class="detail-header cm-page-header">
      <button type="button" class="btn-back" data-back="${hash}">&larr; ${esc(label)}</button>
      <div class="cm-page-title"></div><div class="cm-page-actions"></div>
    </div>`;
  const bindBack = (el) => { const b = el.querySelector('[data-back]'); if (b) b.onclick = () => Router.navigate(b.dataset.back); };

  // ---------------------------------------------------------------------
  // Clay Library
  // ---------------------------------------------------------------------
  const BANNER_KEY = 'pp_dismissed_studio_clay_banner';
  const ClaysView = {
    el: () => document.getElementById('view-clays'),
    search: '',

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
      const [clays, costs] = await Promise.all([Library.clays().catch(() => []), App.getData('material_costs').catch(() => [])]);
      this.clays = clays;
      this.costs = costs;
      this.draw();
    },

    cleanup() {},

    bannerDismissed() { try { return localStorage.getItem(BANNER_KEY) === '1'; } catch { return false; } },

    cardHtml(c) {
      const cost = this.costs.find(m => m.category === 'Clay' && m.material_name === c.name);
      const sub = [c.brand, c.clay_type].filter(Boolean).join(' · ');
      return `<div class="gz-card cl-card" data-id="${esc(c.id)}" role="button" tabindex="0">
        <span class="gz-thumb cl-thumb">${UI.icon('stack', 20)}${Images.tag('clay', c.id, c.thumbnail_path || c.image_path)}</span>
        <span class="gz-card-main">
          <span class="gz-card-name">${esc(c.name || 'Unnamed Clay')}</span>
          ${sub ? `<span class="gz-card-sub">${esc(sub)}</span>` : ''}
          <span class="gz-badges">
            <span class="gz-badge terracotta">${esc(c.cone_temp)}</span>
            ${c.color_fired ? `<span class="gz-badge muted">${esc(c.color_fired)}</span>` : ''}
            ${cost ? `<span class="gz-badge cobalt">$${Number(cost.cost_per_unit).toFixed(2)}/${esc(cost.unit)}</span>` : ''}
          </span>
        </span>
        ${UI.icon('chevronRight', 14)}
      </div>`;
    },

    draw() {
      const el = this.el();
      const q = this.search.trim().toLowerCase();
      const list = this.clays.filter(c => !q || [c.name, c.brand, c.clay_type].some(v => (v || '').toLowerCase().includes(q)));
      const banner = Identity.isJoined && !this.bannerDismissed();
      el.innerHTML = `
        <div class="page-header"><h1 class="page-title">Clay Library</h1>
          <button type="button" class="btn btn-primary btn-sm cl-new" id="cl-new">${UI.icon('plus', 14)} Clay</button></div>
        <div class="cm-search-row"><div class="cm-search">${UI.icon('search', 16)}
          <input type="text" id="cl-q" placeholder="Search clays…" value="${esc(this.search)}" aria-label="Search clays">
          <button type="button" class="cm-search-clear" id="cl-q-clear" aria-label="Clear search" ${this.search ? '' : 'hidden'}>${UI.icon('xCircle', 16)}</button></div></div>
        ${banner ? `<div class="gz-banner cl-banner" style="margin-top:14px">
          <button type="button" class="gz-banner-main" id="cl-banner-go">${UI.icon('stack', 22)}<span><strong>Download Studio Clays</strong><span>Import your studio's clay library</span></span>${UI.icon('chevronRight', 14)}</button>
          <button type="button" class="gz-banner-x" id="cl-banner-x" aria-label="Dismiss">${UI.icon('close', 12)}</button></div>` : ''}
        <div id="cl-list" style="margin-top:16px">${list.length ? `<div class="gz-grid">${list.map(c => this.cardHtml(c)).join('')}</div>`
          : `<div class="empty-state">${UI.icon('stack', 40)}<div class="empty-state-title">No clays yet</div><div class="empty-state-text">Tap + to add your first clay body</div></div>`}</div>`;
      Images.hydrate(el);
      const q2 = el.querySelector('#cl-q');
      const clear = el.querySelector('#cl-q-clear');
      q2.oninput = () => { this.search = q2.value; const pos = q2.selectionStart; this.draw(); const n = this.el().querySelector('#cl-q'); n.focus(); n.setSelectionRange(pos, pos); };
      clear.onclick = () => { this.search = ''; this.draw(); };
      el.querySelector('#cl-new').onclick = async () => { if (await LibrarySheets.newClay()) this.render(); };
      el.querySelectorAll('.cl-card').forEach(card => {
        const open = async () => { if (await EditClay.open(this.clays.find(c => c.id === card.dataset.id))) this.render(); };
        card.onclick = open;
        card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
      });
      const bx = el.querySelector('#cl-banner-x');
      if (bx) bx.onclick = () => { try { localStorage.setItem(BANNER_KEY, '1'); } catch { /* ignore */ } this.draw(); };
      const bg = el.querySelector('#cl-banner-go');
      if (bg) bg.onclick = async () => { await StudioLibrary.download('clays', Identity.primaryStudio); this.render(); };
    },
  };

  // EditClayView: staged edits applied on Save.
  const EditClay = {
    open(clay) {
      return new Promise((resolve) => {
        const st = { image: null, removePhoto: false, foodSafe: clay.is_food_safe !== false };
        const hasPhoto = () => !st.removePhoto && (st.image || clay.thumbnail_path || clay.image_path);
        const sel = (id, opts, v) => `<select class="field-input" id="${id}">${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        UI.sheet({
          title: 'Edit Clay', confirmLabel: 'Save', size: 'large',
          body: `<div class="field-group">
            <div><label class="field-label" for="ec-name">NAME</label><input class="field-input" id="ec-name" placeholder="e.g. Standard 266" value="${esc(clay.name)}"></div>
            <div class="field-row">
              <div><label class="field-label" for="ec-brand">BRAND</label><input class="field-input" id="ec-brand" placeholder="Standard, Laguna…" value="${esc(clay.brand)}"></div>
              <div><label class="field-label" for="ec-range">FIRING RANGE</label><input class="field-input" id="ec-range" placeholder="Cone 4–6" value="${esc(clay.firing_range)}"></div>
            </div>
            <div><label class="field-label" for="ec-type">CLAY TYPE</label>${sel('ec-type', PP.CLAY_TYPES, clay.clay_type)}</div>
            <div><label class="field-label" for="ec-cone">PRIMARY CONE</label>${sel('ec-cone', PP.CONES, clay.cone_temp)}</div>
            <div class="field-row">
              <div><label class="field-label" for="ec-wet">COLOR (WET)</label><input class="field-input" id="ec-wet" placeholder="Dark Brown" value="${esc(clay.color_wet)}"></div>
              <div><label class="field-label" for="ec-fired">COLOR (FIRED)</label><input class="field-input" id="ec-fired" placeholder="Speckled Tan" value="${esc(clay.color_fired)}"></div>
            </div>
            <div><label class="field-label" for="ec-shrink">SHRINKAGE</label><input class="field-input" id="ec-shrink" placeholder="12%" value="${esc(clay.shrinkage)}"></div>
            <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="ec-food-label">${st.foodSafe ? 'Food Safe' : 'Not Food Safe'}</span>${UI.toggle('ec-food', st.foodSafe)}</div></div>
            <div><span class="field-label">PHOTO</span><div id="ec-photo"></div>
              <div class="lib-photo-actions"><button type="button" class="lib-photo-btn" id="ec-lib">${UI.icon('photo', 16)}<span>Library</span></button><button type="button" class="lib-photo-btn" id="ec-cam">${UI.icon('camera', 16)}<span>Camera</span></button></div></div>
            <div><label class="field-label" for="ec-notes">NOTES</label><textarea class="ios-textarea" id="ec-notes">${esc(clay.notes)}</textarea></div>
            <button type="button" class="ios-link-btn st-danger" id="ec-delete">Delete Clay</button>
          </div>`,
          onMount: (el, h) => {
            const name = el.querySelector('#ec-name');
            name.oninput = () => h.setConfirmEnabled(!!name.value.trim());
            el.querySelector('#ec-food').onchange = (e) => { st.foodSafe = e.target.checked; el.querySelector('#ec-food-label').textContent = st.foodSafe ? 'Food Safe' : 'Not Food Safe'; };
            const photo = () => {
              const host = el.querySelector('#ec-photo');
              if (!hasPhoto()) { host.innerHTML = ''; return; }
              host.innerHTML = `<div class="lib-photo">${st.image ? `<img src="${st.image.preview}" alt="">` : Images.tag('clay', clay.id, clay.image_path || clay.thumbnail_path, { size: clay.image_path ? 'full' : 'thumb' })}
                <button type="button" class="lib-photo-remove" aria-label="Remove photo">${UI.icon('xCircle', 22)}</button></div>`;
              Images.hydrate(host);
              host.querySelector('.lib-photo-remove').onclick = () => { st.image = null; st.removePhoto = true; photo(); };
            };
            const pick = async (capture) => {
              const f = await Images.pick({ capture });
              if (!f) return;
              try { st.image = await Images.fromFile(f, 300); st.removePhoto = false; photo(); } catch (e) { App.showToast(e.message); }
            };
            el.querySelector('#ec-lib').onclick = () => pick(false);
            el.querySelector('#ec-cam').onclick = () => pick(true);
            el.querySelector('#ec-delete').onclick = async () => {
              if (!(await UI.confirm(`Delete "${clay.name}"?`, 'This removes the clay from your library. Pieces that use it keep their clay body name.', 'Delete', true))) return;
              await App.deleteData('clays', clay.id);
              h.close();
              resolve(true);
            };
            photo();
          },
          onCancel: () => resolve(false),
          onConfirm: async (h) => {
            const v = (id) => h.el.querySelector('#' + id).value.trim();
            h.setBusy(true);
            try {
              const rec = { ...Data.editable(clay), name: v('ec-name'), brand: v('ec-brand'), firing_range: v('ec-range'), clay_type: v('ec-type'),
                cone_temp: v('ec-cone'), color_wet: v('ec-wet'), color_fired: v('ec-fired'), shrinkage: v('ec-shrink'),
                is_food_safe: st.foodSafe, notes: h.el.querySelector('#ec-notes').value };
              if (st.image) {
                const paths = await Images.save('clay', clay.id, st.image);
                rec.image_path = paths.imagePath;
                rec.thumbnail_path = paths.thumbnailPath;
                Images._objectUrls.delete(`clay:${clay.id}:thumb`);
              } else if (st.removePhoto) {
                rec.image_path = null;
                rec.thumbnail_path = null;
              }
              await App.saveData('clays', rec);
              resolve(true);
              return true;
            } catch (e) { App.showToast('Could not save clay: ' + e.message); h.setBusy(false); return false; }
          },
        });
      });
    },
  };

  // ---------------------------------------------------------------------
  // Glaze Components
  // ---------------------------------------------------------------------
  const GlazeComponentsView = {
    el: () => document.getElementById('view-glaze-components'),
    search: '',

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      this.materials = await Library.materials();
      this.draw();
    },

    cleanup() {},

    draw() {
      const el = this.el();
      const q = this.search.trim().toLowerCase();
      const list = this.materials.filter(m => !q || (m.name || '').toLowerCase().includes(q));
      const groups = PP.MATERIAL_CATEGORIES.map(cat => [cat, list.filter(m => (m.category || 'Other') === cat)]).filter(([, l]) => l.length);
      el.innerHTML = `${back()}
        <div class="page-header"><h1 class="page-title">Glaze Components</h1>
          <button type="button" class="btn btn-primary btn-sm" id="gc-add">${UI.icon('plus', 14)} Component</button></div>
        <div class="cm-search-row"><div class="cm-search">${UI.icon('search', 16)}<input type="text" id="gc-q" placeholder="Search materials…" value="${esc(this.search)}" aria-label="Search materials"></div></div>
        <p class="ios-caption" style="margin:10px 2px 16px">Only enabled materials appear when you add ingredients to a glaze recipe. Turn off built-in materials you don't use; custom materials can be deleted. Synced with the iPhone app.</p>
        ${groups.length ? groups.map(([cat, items]) => `
          <div class="sheet-section"><div class="sheet-section-title">${esc(cat)}</div><div class="ios-card">${items.map(m => `
            <div class="ios-row">
              <span style="flex:1;min-width:0">${esc(m.name)} <span class="gc-kind ${m.is_default ? '' : 'custom'}">${m.is_default ? 'Default' : 'Custom'}</span></span>
              <label class="pp-switch" title="Enabled"><input type="checkbox" data-toggle="${esc(m.id)}" ${m.is_enabled !== false ? 'checked' : ''} aria-label="Enable ${esc(m.name)}"><span class="pp-switch-track"></span></label>
              ${m.is_default ? '<span class="gc-del-spacer"></span>' : `<button type="button" class="ios-icon-btn st-danger" data-del="${esc(m.id)}" aria-label="Delete ${esc(m.name)}">${UI.icon('trash', 16)}</button>`}
            </div>`).join('')}</div></div>`).join('')
          : `<div class="empty-state"><div class="empty-state-title">No Components</div><div class="empty-state-text">Tap + to add glaze materials, or they'll be seeded automatically.</div></div>`}`;
      bindBack(el);
      const q2 = el.querySelector('#gc-q');
      q2.oninput = () => { this.search = q2.value; const pos = q2.selectionStart; this.draw(); const n = this.el().querySelector('#gc-q'); n.focus(); n.setSelectionRange(pos, pos); };
      el.querySelectorAll('[data-toggle]').forEach(cb => {
        cb.onchange = async () => {
          const m = this.materials.find(x => x.id === cb.dataset.toggle);
          const saved = await Library.saveMaterial(m, { is_enabled: cb.checked });
          Object.assign(m, saved, { virtual: false });
        };
      });
      el.querySelectorAll('[data-del]').forEach(b => {
        b.onclick = async () => {
          const m = this.materials.find(x => x.id === b.dataset.del);
          if (!(await UI.confirm(`Delete "${m.name}"?`, 'It will no longer appear in the ingredient list. Existing recipes keep it.', 'Delete', true))) return;
          await App.deleteData('glaze_component_materials', m.id);
          this.render();
        };
      });
      el.querySelector('#gc-add').onclick = () => this.addSheet();
    },

    addSheet() {
      UI.sheet({
        title: 'Add Component', confirmLabel: 'Save',
        body: `<div class="field-group">
          <div><label class="field-label" for="gca-name">NAME</label><input class="field-input" id="gca-name" placeholder="Material name…"></div>
          <div><label class="field-label" for="gca-cat">CATEGORY</label><select class="field-input" id="gca-cat">${PP.MATERIAL_CATEGORIES.map(c => `<option ${c === 'Other' ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>`,
        onMount: (el, h) => { h.setConfirmEnabled(false); const n = el.querySelector('#gca-name'); n.oninput = () => h.setConfirmEnabled(!!n.value.trim()); },
        onConfirm: async (h) => {
          const name = h.el.querySelector('#gca-name').value.trim();
          if (this.materials.some(m => (m.name || '').toLowerCase() === name.toLowerCase())) { App.showToast('That material is already in your list.'); return false; }
          const order = this.materials.reduce((m, x) => Math.max(m, x.sort_order || 0), PP.DEFAULT_MATERIALS.length) + 1;
          await App.saveData('glaze_component_materials', Records.componentMaterial({ name, category: h.el.querySelector('#gca-cat').value, sort_order: order }));
          this.render();
        },
      });
    },
  };

  // ---------------------------------------------------------------------
  // Clay Costs
  // ---------------------------------------------------------------------
  const ClayCostsView = {
    el: () => document.getElementById('view-clay-costs'),

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      const [costs, clays] = await Promise.all([App.getData('material_costs').catch(() => []), Library.clays().catch(() => [])]);
      this.costs = costs.filter(c => (c.category || 'Clay') === 'Clay').sort((a, b) => (a.material_name || '').localeCompare(b.material_name || ''));
      this.clays = clays;
      el.innerHTML = `${back()}
        <div class="page-header"><h1 class="page-title">Clay Costs</h1>
          <button type="button" class="btn btn-primary btn-sm" id="cc-add">${UI.icon('plus', 14)} Cost</button></div>
        ${this.costs.length ? `<div class="ios-card">${this.costs.map(c => {
          const linked = this.clays.some(x => x.name === c.material_name);
          return `<button type="button" class="ios-row cc-row" data-id="${esc(c.id)}">
            <span style="flex:1;text-align:left"><strong>${esc(c.material_name)}</strong><br><span class="ios-caption">Clay${linked ? ' · Linked to Clay Library' : ''}</span></span>
            <span class="gd-amt">$${Number(c.cost_per_unit).toFixed(2)}/${esc(c.unit)}</span>${UI.icon('chevronRight', 14)}</button>`;
        }).join('')}</div>`
          : `<div class="empty-state"><div class="empty-state-title">No Clay Costs</div><div class="empty-state-text">Add your clay costs to track cost per piece.</div></div>`}`;
      bindBack(el);
      el.querySelector('#cc-add').onclick = () => this.sheet(null);
      el.querySelectorAll('.cc-row').forEach(b => { b.onclick = () => this.sheet(this.costs.find(c => c.id === b.dataset.id)); });
    },

    cleanup() {},

    sheet(cost) {
      const st = { unit: cost ? cost.unit : 'lb', clayId: cost ? ((this.clays.find(c => c.name === cost.material_name) || {}).id || '') : '' };
      UI.sheet({
        title: cost ? 'Edit Clay Cost' : 'Add Clay Cost', confirmLabel: 'Save',
        body: `<div class="sheet-section"><div class="sheet-section-title">Clay</div><div class="ios-card">
            ${this.clays.length ? `<div class="ios-row"><span class="ios-row-label">${cost ? 'Link to Clay' : 'Select Clay'}</span><span class="ios-row-value">
              <select class="ios-select" id="cc-clay"><option value="">${cost ? 'Custom name' : 'Choose from library…'}</option>${this.clays.map(c => `<option value="${esc(c.id)}" ${c.id === st.clayId ? 'selected' : ''}>${esc(c.name)}${c.brand ? ' · ' + esc(c.brand) : ''}</option>`).join('')}</select></span></div>`
              : '<div class="ios-row"><span class="ios-caption">No clays in library yet</span></div>'}
            <div class="ios-row"><input class="ios-input left" id="cc-name" placeholder="Clay name…" value="${esc(cost ? cost.material_name : '')}"></div>
          </div><div class="sheet-section-footer">Select from your library to link the cost, or enter a name manually.</div></div>
          <div class="sheet-section"><div class="sheet-section-title">Cost</div><div class="ios-card"><div class="ios-row">
            <span class="ios-unit">$</span><input class="ios-input left" id="cc-cost" inputmode="decimal" placeholder="0.00" value="${cost ? cost.cost_per_unit : ''}">
            <span class="ios-unit">per</span>${UI.segmented('cc-unit', ['lb', 'kg'], st.unit)}</div></div></div>
          ${cost ? '<button type="button" class="ios-link-btn st-danger" id="cc-del">Delete Cost</button>' : ''}`,
        onMount: (el, h) => {
          UI.bindSegmented(el, 'cc-unit', (u) => { st.unit = u; });
          const sel = el.querySelector('#cc-clay');
          if (sel) sel.onchange = () => { const c = this.clays.find(x => x.id === sel.value); if (c) el.querySelector('#cc-name').value = c.name; };
          const del = el.querySelector('#cc-del');
          if (del) del.onclick = async () => { await App.deleteData('material_costs', cost.id); h.close(); this.render(); };
        },
        onConfirm: async (h) => {
          const name = h.el.querySelector('#cc-name').value.trim();
          const val = parseFloat(h.el.querySelector('#cc-cost').value);
          if (!name || !(val > 0)) { App.showToast('Enter a clay name and a cost above 0.'); return false; }
          const rec = cost ? { ...Data.editable(cost), material_name: name, cost_per_unit: val, unit: st.unit }
            : Records.materialCost({ material_name: name, cost_per_unit: val, unit: st.unit, category: 'Clay' });
          await App.saveData('material_costs', rec);
          this.render();
        },
      });
    },
  };

  // ---------------------------------------------------------------------
  // Edit Stages
  // ---------------------------------------------------------------------
  const ICONS = {
    'circle.fill': '●', 'square.fill': '■', 'triangle.fill': '▲', 'diamond.fill': '◆', 'star.fill': '★', 'heart.fill': '♥',
    'leaf.fill': '❦', 'drop.fill': '◉', 'flame': '♨︎', 'flame.fill': '♨︎', 'paintbrush': '✎', 'paintbrush.fill': '✐',
    'hands.sparkles': '✋︎', 'hammer.fill': '⚒︎', 'wrench.fill': '⚙︎', 'scissors': '✂︎', 'eye': '◎', 'lightbulb': '☀︎',
    'bolt.fill': 'ϟ', 'sparkles': '✦', 'sun.max.fill': '☼', 'moon.fill': '☾', 'wind': '≋', 'snowflake': '❄︎',
    'cube.fill': '❒', 'cylinder.fill': '▮', 'cone.fill': '▼', 'pyramid.fill': '△',
    'checkmark.circle': '✓', 'dollarsign.circle': '$', 'archivebox': '▤',
  };
  const ICON_OPTIONS = Object.keys(ICONS).slice(0, 28);
  const glyph = (icon) => ICONS[icon] || '●';
  const CATS = [['planning', 'Planning'], ['active', 'Active'], ['firing', 'Firing'], ['complete', 'Complete']];

  const EditStagesView = {
    el: () => document.getElementById('view-edit-stages'),

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      this.stages = (await Library.stages()).slice();
      this.draw();
    },

    cleanup() {},

    // Seeded defaults live only in memory until the first edit; write them all then so order/ids are stable.
    async materialize() {
      if (!this.stages.some(s => String(s.id).startsWith('default-'))) return;
      const t = new Date().toISOString();
      for (const s of this.stages) {
        if (!String(s.id).startsWith('default-')) continue;
        const rec = { id: Records.uuid(), base_name: s.base_name, display_name: s.display_name, icon: s.icon || 'circle.fill',
          color_category: s.color_category, sort_order: s.sort_order, is_visible: s.is_visible !== false, stage_type: s.stage_type,
          is_built_in: true, created_at: t, updated_at: t, deleted_at: null };
        await App.saveData('stage_configurations', rec);
        s.id = rec.id;
      }
    },

    async save(s) {
      const rec = { ...Data.editable(s) };
      await App.saveData('stage_configurations', rec);
    },

    draw() {
      const el = this.el();
      const visible = this.stages.filter(s => s.is_visible !== false).length;
      el.innerHTML = `${back()}
        <div class="page-header"><h1 class="page-title">Edit Stages</h1></div>
        <div class="sheet-section"><div class="sheet-section-title">Workflow Stages · ${visible} of ${this.stages.length} visible</div>
          <div class="ios-card">${this.stages.map((s, i) => {
            const color = PP.STAGE_COLOR_VAR[s.color_category] || 'var(--cobalt)';
            return `<div class="ios-row es-row ${s.is_visible === false ? 'is-dim' : ''}">
              <span class="es-icon" style="color:${color}">${glyph(s.icon)}</span>
              <button type="button" class="es-main" data-edit="${i}"><span>${esc(s.display_name)}${!s.is_built_in && !String(s.id).startsWith('default-') ? ' <span class="gc-kind custom">Custom</span>' : ''}</span>
                ${s.is_built_in && s.display_name !== s.base_name ? `<span class="ios-caption">${esc(s.base_name)}</span>` : ''}</button>
              <button type="button" class="ios-icon-btn muted" data-up="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>&uarr;</button>
              <button type="button" class="ios-icon-btn muted" data-down="${i}" aria-label="Move down" ${i === this.stages.length - 1 ? 'disabled' : ''}>&darr;</button>
              <label class="pp-switch" title="Visible"><input type="checkbox" data-vis="${i}" ${s.is_visible !== false ? 'checked' : ''} aria-label="Show ${esc(s.display_name)}"><span class="pp-switch-track"></span></label>
            </div>`;
          }).join('')}</div>
          <div class="sheet-section-footer">Use the arrows to reorder. Click a stage to edit it. Hidden stages are skipped when advancing.</div></div>
        <button type="button" class="ios-link-btn medium" id="es-add">${UI.icon('plusCircle', 16)}<span>Add Custom Stage</span></button>`;
      bindBack(el);
      const move = async (i, d) => {
        await this.materialize();
        const arr = this.stages;
        [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
        for (let n = 0; n < arr.length; n++) {
          if (arr[n].sort_order !== n) { arr[n].sort_order = n; await this.save(arr[n]); }
        }
        this.draw();
      };
      el.querySelectorAll('[data-up]').forEach(b => { b.onclick = () => move(+b.dataset.up, -1); });
      el.querySelectorAll('[data-down]').forEach(b => { b.onclick = () => move(+b.dataset.down, 1); });
      el.querySelectorAll('[data-vis]').forEach(cb => {
        cb.onchange = async () => {
          await this.materialize();
          const s = this.stages[+cb.dataset.vis];
          s.is_visible = cb.checked;
          await this.save(s);
          this.draw();
        };
      });
      el.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => this.stageSheet(this.stages[+b.dataset.edit]); });
      el.querySelector('#es-add').onclick = () => this.stageSheet(null);
    },

    stageSheet(stage) {
      const st = { icon: stage ? (stage.icon || 'circle.fill') : 'circle.fill', cat: stage ? stage.color_category : 'active' };
      const custom = stage && !stage.is_built_in;
      UI.sheet({
        title: stage ? 'Edit Stage' : 'Add Stage', confirmLabel: 'Save',
        body: `<div class="field-group">
          <div><label class="field-label" for="es-name">NAME</label><input class="field-input" id="es-name" placeholder="${stage ? 'Stage name' : 'e.g. Drying, Trimming, Sanding'}" value="${esc(stage ? stage.display_name : '')}">
            ${stage && stage.is_built_in ? `<div class="ios-caption" style="margin-top:4px">Original name: ${esc(stage.base_name)}</div>` : ''}</div>
          <div><span class="field-label">ICON</span><div class="es-icons">${ICON_OPTIONS.map(ic => `<button type="button" class="es-icon-opt ${ic === st.icon ? 'is-on' : ''}" data-icon="${ic}" aria-label="${ic}">${glyph(ic)}</button>`).join('')}</div></div>
          <div><span class="field-label">CATEGORY</span>${UI.segmented('es-cat', CATS.map(([v, l]) => ({ value: v, label: l })), st.cat, 'full')}</div>
          ${custom ? '<button type="button" class="ios-link-btn st-danger" id="es-del">Delete Stage</button><div class="ios-caption">Projects currently at this stage will keep their stage history. The stage will no longer appear in pickers.</div>' : ''}
        </div>`,
        onMount: (el, h) => {
          const name = el.querySelector('#es-name');
          h.setConfirmEnabled(!!name.value.trim());
          name.oninput = () => h.setConfirmEnabled(!!name.value.trim());
          el.querySelectorAll('[data-icon]').forEach(b => { b.onclick = () => { st.icon = b.dataset.icon; el.querySelectorAll('[data-icon]').forEach(x => x.classList.toggle('is-on', x === b)); }; });
          UI.bindSegmented(el, 'es-cat', (v) => { st.cat = v; });
          const del = el.querySelector('#es-del');
          if (del) del.onclick = () => UI.alert({
            title: 'Delete Stage?', message: `This will remove "${stage.display_name}" from your workflow. Existing stage entries will be preserved.`,
            buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
              await App.deleteData('stage_configurations', stage.id);
              h.close();
              this.render();
            } }],
          });
        },
        onConfirm: async (h) => {
          const name = h.el.querySelector('#es-name').value.trim();
          if (!name) return false;
          await this.materialize();
          if (stage) {
            stage.display_name = name;
            stage.icon = st.icon;
            stage.color_category = st.cat;
            if (!stage.is_built_in) stage.base_name = name;
            await this.save(stage);
          } else {
            const t = new Date().toISOString();
            await App.saveData('stage_configurations', {
              id: Records.uuid(), base_name: name, display_name: name, icon: st.icon, color_category: st.cat,
              sort_order: this.stages.reduce((m, s) => Math.max(m, s.sort_order), -1) + 1, is_visible: true,
              stage_type: 'generic', is_built_in: false, created_at: t, updated_at: t, deleted_at: null,
            });
          }
          this.render();
        },
      });
    },
  };

  window.ClaysView = ClaysView;
  window.EditClay = EditClay;
  window.GlazeComponentsView = GlazeComponentsView;
  window.ClayCostsView = ClayCostsView;
  window.EditStagesView = EditStagesView;
})();
