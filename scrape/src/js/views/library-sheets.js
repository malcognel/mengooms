// Sheets opened from the create forms: New Clay, New/Edit Kiln, New Glaze, Add Glaze Layer.
// Mirrors NewClayView, AddStudioSheet/EditStudioView, NewGlazeView and InlineAddGlazeSheet.
const LibrarySheets = {
  _photoField(prefix) {
    return `
      <div>
        <span class="field-label">PHOTO</span>
        <div class="lib-photo" id="${prefix}-photo-preview" hidden></div>
        <div class="lib-photo-actions">
          <button type="button" class="lib-photo-btn" id="${prefix}-library">${UI.icon('photo', 16)}<span>Library</span></button>
          <button type="button" class="lib-photo-btn" id="${prefix}-camera">${UI.icon('camera', 16)}<span>Camera</span></button>
        </div>
      </div>`;
  },

  _bindPhoto(el, prefix, state, thumbMax) {
    const preview = el.querySelector(`#${prefix}-photo-preview`);
    const show = () => {
      if (!state.image) { preview.hidden = true; preview.innerHTML = ''; return; }
      preview.hidden = false;
      preview.innerHTML = `<img src="${state.image.preview}" alt=""><button type="button" class="lib-photo-remove" aria-label="Remove photo">${UI.icon('xCircle', 22)}</button>`;
      preview.querySelector('.lib-photo-remove').onclick = () => { state.image = null; show(); };
    };
    const choose = async (capture) => {
      const file = await Images.pick({ capture });
      if (!file) return;
      try { state.image = await Images.fromFile(file, thumbMax); show(); }
      catch (e) { App.showToast(e.message); }
    };
    el.querySelector(`#${prefix}-library`).onclick = () => choose(false);
    el.querySelector(`#${prefix}-camera`).onclick = () => choose(true);
  },

  _select(id, options, value) {
    return `<select class="field-input" id="${id}">${options.map(o => `<option ${o === value ? 'selected' : ''}>${UI.escape(o)}</option>`).join('')}</select>`;
  },

  // ---------- New Clay ----------
  newClay() {
    return new Promise((resolve) => {
      const state = { image: null, trackCost: false, foodSafe: true, costUnit: 'lb' };
      const body = `
        <div class="field-group">
          <div><label class="field-label" for="nc-name">NAME</label><input class="field-input" id="nc-name" placeholder="e.g. Standard 266"></div>
          <div class="field-row">
            <div><label class="field-label" for="nc-brand">BRAND</label><input class="field-input" id="nc-brand" placeholder="Standard, Laguna…"></div>
            <div><label class="field-label" for="nc-range">FIRING RANGE</label><input class="field-input" id="nc-range" placeholder="Cone 4–6"></div>
          </div>
          <div><label class="field-label" for="nc-type">CLAY TYPE</label>${this._select('nc-type', PP.CLAY_TYPES, 'Stoneware')}</div>
          <div><label class="field-label" for="nc-cone">PRIMARY CONE</label>${this._select('nc-cone', PP.CONES, 'Cone 6')}</div>
          <div class="field-row">
            <div><label class="field-label" for="nc-wet">COLOR (WET)</label><input class="field-input" id="nc-wet" placeholder="Dark Brown"></div>
            <div><label class="field-label" for="nc-fired">COLOR (FIRED)</label><input class="field-input" id="nc-fired" placeholder="Speckled Tan"></div>
          </div>
          <div><label class="field-label" for="nc-shrink">SHRINKAGE</label><input class="field-input" id="nc-shrink" placeholder="12%"></div>
          <div>
            <span class="field-label">MATERIAL COST</span>
            <div class="field-toggle"><span>Track cost for this clay</span>${UI.toggle('nc-track', false)}</div>
            <div class="lib-cost" id="nc-cost" hidden>
              <span class="ios-unit">$</span>
              <input class="field-input" id="nc-cost-val" inputmode="decimal" placeholder="0.00">
              <span class="ios-unit">per</span>
              ${UI.segmented('nc-cost-unit', ['lb', 'kg'], 'lb')}
            </div>
          </div>
          <div>
            <span class="field-label">FOOD SAFE</span>
            <div class="field-toggle"><span id="nc-food-label">Food Safe</span>${UI.toggle('nc-food', true)}</div>
          </div>
          ${this._photoField('nc')}
          <div><label class="field-label" for="nc-notes">NOTES</label><textarea class="ios-textarea" id="nc-notes"></textarea></div>
        </div>`;
      UI.sheet({
        title: 'New Clay', body, confirmLabel: 'Save', size: 'large',
        onMount: (el, h) => {
          h.setConfirmEnabled(false);
          const name = el.querySelector('#nc-name');
          name.oninput = () => h.setConfirmEnabled(!!name.value.trim());
          el.querySelector('#nc-track').onchange = (e) => { state.trackCost = e.target.checked; el.querySelector('#nc-cost').hidden = !state.trackCost; };
          el.querySelector('#nc-food').onchange = (e) => { state.foodSafe = e.target.checked; el.querySelector('#nc-food-label').textContent = state.foodSafe ? 'Food Safe' : 'Not Food Safe'; };
          UI.bindSegmented(el, 'nc-cost-unit', (v) => { state.costUnit = v; });
          this._bindPhoto(el, 'nc', state, 300);
        },
        onCancel: () => resolve(null),
        onConfirm: async (h) => {
          const el = h.el;
          const v = (id) => el.querySelector('#' + id).value.trim();
          h.setBusy(true);
          try {
            const clay = Records.clay({
              name: v('nc-name'), brand: v('nc-brand'), clay_type: v('nc-type'), cone_temp: v('nc-cone'),
              firing_range: v('nc-range'), color_wet: v('nc-wet'), color_fired: v('nc-fired'),
              shrinkage: v('nc-shrink'), is_food_safe: state.foodSafe, notes: v('nc-notes'),
            });
            if (state.image) {
              const paths = await Images.save('clay', clay.id, state.image);
              clay.image_path = paths.imagePath;
              clay.thumbnail_path = paths.thumbnailPath;
            }
            await App.saveData('clays', clay);
            const cost = parseFloat(v('nc-cost-val'));
            if (state.trackCost && cost > 0) {
              await App.saveData('material_costs', Records.materialCost({ material_name: clay.name, cost_per_unit: cost, unit: state.costUnit, category: 'Clay' }));
            }
            resolve(clay);
            return true;
          } catch (e) {
            App.showToast('Could not save clay: ' + e.message);
            h.setBusy(false);
            return false;
          }
        },
      });
    });
  },

  // ---------- New / Edit Kiln (AddStudioSheet, EditStudioView) ----------
  kiln(existing = null) {
    return new Promise((resolve) => {
      const k = existing || {};
      const body = `
        <div class="sheet-section">
          <div class="sheet-section-title">Kiln</div>
          <div class="ios-card"><div class="ios-row"><input class="ios-input left" id="nk-name" placeholder="Kiln Name" value="${UI.escape(existing ? k.name : '')}"></div></div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title">Cone Temps</div>
          <div class="ios-card">
            <div class="ios-row"><span class="ios-row-label">Bisque Cone</span><span class="ios-row-value">${this._select('nk-bisque', PP.CONES, k.bisque_cone_temp || 'Cone 06').replace('field-input', 'ios-select')}</span></div>
            <div class="ios-row"><span class="ios-row-label">Firing Cone</span><span class="ios-row-value">${this._select('nk-firing', PP.CONES, k.firing_cone_temp || 'Cone 6').replace('field-input', 'ios-select')}</span></div>
          </div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title">Firing</div>
          <div class="ios-card">
            <div class="ios-row"><span class="ios-row-label">Firing Type</span><span class="ios-row-value">${this._select('nk-type', PP.FIRING_TYPES, k.firing_type || 'Oxidation').replace('field-input', 'ios-select')}</span></div>
            <div class="ios-row"><span class="ios-row-label">Kiln Type</span><span class="ios-row-value"><input class="ios-input" id="nk-kiln-type" placeholder="Electric, Gas…" value="${UI.escape(existing ? (k.default_kiln_type || '') : 'Electric')}"></span></div>
          </div>
        </div>`;
      UI.sheet({
        title: existing ? (k.name || 'Kiln') : 'New Kiln', body, confirmLabel: 'Save',
        onCancel: () => resolve(null),
        onConfirm: async (h) => {
          const v = (id) => h.el.querySelector('#' + id).value.trim();
          h.setBusy(true);
          try {
            let rec;
            if (existing) {
              rec = { ...existing, name: v('nk-name') || existing.name, bisque_cone_temp: v('nk-bisque'), firing_cone_temp: v('nk-firing'),
                default_cone_temp: v('nk-firing'), firing_type: v('nk-type'), default_kiln_type: v('nk-kiln-type') };
              delete rec.user_id;
            } else {
              rec = Records.kiln({ name: v('nk-name') || 'My Kiln', bisque_cone_temp: v('nk-bisque'), firing_cone_temp: v('nk-firing'),
                firing_type: v('nk-type'), default_kiln_type: v('nk-kiln-type'), is_selected: true });
            }
            await App.saveData('studios', rec);
            resolve(rec);
            return true;
          } catch (e) {
            App.showToast('Could not save kiln: ' + e.message);
            h.setBusy(false);
            return false;
          }
        },
      });
    });
  },

  // ---------- New Glaze (NewGlazeView) ----------
  async newGlaze() {
    const materials = await Library.materials();
    return new Promise((resolve) => {
      const state = { image: null, foodSafe: false, tags: [], recipe: [], showRecipe: false, adding: false, custom: false, material: null, unit: 'g' };
      const body = `
        <div class="field-group">
          <div><label class="field-label" for="ng-name">NAME</label><input class="field-input" id="ng-name" placeholder="e.g. Malcolm Davis Shino"></div>
          <div class="field-row">
            <div><label class="field-label" for="ng-brand">BRAND</label><input class="field-input" id="ng-brand" placeholder="Amaco, Coyote…"></div>
            <div><label class="field-label" for="ng-code">GLAZE CODE</label><input class="field-input" id="ng-code" placeholder="Optional"></div>
          </div>
          <div><label class="field-label" for="ng-range">FIRING RANGE</label><input class="field-input" id="ng-range" placeholder="Cone 06–6"></div>
          <div><label class="field-label" for="ng-cone">PRIMARY CONE</label>${this._select('ng-cone', PP.CONES, 'Cone 6')}</div>
          <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="ng-food-label">Not Food Safe</span>${UI.toggle('ng-food', false)}</div></div>
          <div>
            <span class="field-label">TAGS</span>
            <div class="lib-tags" id="ng-tags"></div>
            <div class="lib-tag-input">
              <input class="field-input" id="ng-tag" placeholder="e.g. runny, matte, speckled">
              <button type="button" class="ios-icon-btn" id="ng-tag-add" aria-label="Add tag" disabled>${UI.icon('plusCircle', 24)}</button>
            </div>
          </div>
          <div id="ng-recipe"></div>
          ${this._photoField('ng')}
          <div><label class="field-label" for="ng-notes">NOTES</label><textarea class="ios-textarea" id="ng-notes"></textarea></div>
        </div>`;

      UI.sheet({
        title: 'New Glaze', body, confirmLabel: 'Save', size: 'large',
        onMount: (el, h) => {
          h.setConfirmEnabled(false);
          const name = el.querySelector('#ng-name');
          name.oninput = () => h.setConfirmEnabled(!!name.value.trim());
          el.querySelector('#ng-food').onchange = (e) => { state.foodSafe = e.target.checked; el.querySelector('#ng-food-label').textContent = state.foodSafe ? 'Food Safe' : 'Not Food Safe'; };
          this._bindPhoto(el, 'ng', state, 300);

          const tagInput = el.querySelector('#ng-tag');
          const tagAdd = el.querySelector('#ng-tag-add');
          const renderTags = () => {
            el.querySelector('#ng-tags').innerHTML = state.tags.map(t => `<span class="lib-tag">${UI.escape(t)}<button type="button" data-tag="${UI.escape(t)}" aria-label="Remove ${UI.escape(t)}">${UI.icon('close', 10)}</button></span>`).join('');
            el.querySelectorAll('[data-tag]').forEach(b => { b.onclick = () => { state.tags = state.tags.filter(x => x !== b.dataset.tag); renderTags(); }; });
          };
          const addTag = () => {
            const t = tagInput.value.trim().toLowerCase();
            if (!t || state.tags.includes(t)) return;
            state.tags.push(t);
            tagInput.value = '';
            tagAdd.disabled = true;
            renderTags();
          };
          tagInput.oninput = () => { tagAdd.disabled = !tagInput.value.trim(); };
          tagInput.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } };
          tagAdd.onclick = addTag;

          const recipeEl = el.querySelector('#ng-recipe');
          const renderRecipe = () => {
            const rows = state.recipe.map((c, i) => `
              <div class="lib-recipe-row"><span>${UI.escape(c.material_name)}</span><span class="cm-spacer"></span>
              <span class="ios-unit">${c.amount} ${UI.escape(c.unit)}</span>
              <button type="button" class="ios-icon-btn muted" data-rm="${i}" aria-label="Remove ${UI.escape(c.material_name)}">${UI.icon('minusCircle', 20)}</button></div>`).join('');
            const adder = state.adding ? `
              <div class="lib-recipe-add">
                <div class="lib-recipe-line">
                  ${state.custom
                    ? '<input class="field-input" id="ng-mat-custom" placeholder="Material name…">'
                    : `<button type="button" class="field-input lib-menu-btn" id="ng-mat">${UI.escape(state.material || 'Select material…')} ${UI.icon('chevronDown', 12)}</button>`}
                  <button type="button" class="ios-link-btn" id="ng-mat-mode">${state.custom ? 'List' : 'Custom'}</button>
                </div>
                <div class="lib-recipe-line">
                  <input class="field-input" id="ng-amt" inputmode="decimal" placeholder="0" style="max-width:100px">
                  <select class="field-input" id="ng-unit" style="max-width:90px">${['g', 'kg', 'lb', 'oz', 'wt%'].map(u => `<option ${u === state.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
                  <span class="cm-spacer"></span>
                  <button type="button" class="ios-icon-btn" id="ng-amt-add" aria-label="Add ingredient" disabled>${UI.icon('plusCircle', 26)}</button>
                </div>
                <button type="button" class="ios-link-btn" id="ng-add-cancel">Cancel</button>
              </div>` : `<button type="button" class="ios-link-btn medium" id="ng-add-open">${UI.icon('plusCircle', 16)}<span>Add Ingredient</span></button>`;
            recipeEl.innerHTML = `
              <button type="button" class="lib-disclosure" id="ng-recipe-toggle" aria-expanded="${state.showRecipe}">
                <span class="field-label" style="margin:0">RECIPE</span>
                ${state.recipe.length ? `<span class="lib-count">${state.recipe.length}</span>` : ''}
                <span class="cm-spacer"></span>${UI.icon(state.showRecipe ? 'chevronDown' : 'chevronRight', 14)}
              </button>
              ${state.showRecipe ? `<div class="lib-recipe">
                ${state.recipe.length ? `<div class="ios-card">${rows}</div>` : '<div class="ios-caption">No recipe components yet. Tap below to add.</div>'}
                ${adder}
              </div>` : ''}`;
            recipeEl.querySelector('#ng-recipe-toggle').onclick = () => { state.showRecipe = !state.showRecipe; renderRecipe(); };
            recipeEl.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { state.recipe.splice(+b.dataset.rm, 1); renderRecipe(); }; });
            const open = recipeEl.querySelector('#ng-add-open');
            if (open) open.onclick = () => { state.adding = true; renderRecipe(); };
            if (!state.adding) return;
            const amt = recipeEl.querySelector('#ng-amt');
            const add = recipeEl.querySelector('#ng-amt-add');
            const custom = recipeEl.querySelector('#ng-mat-custom');
            const pendingName = () => state.custom ? (custom ? custom.value.trim() : '') : (state.material || '');
            const sync = () => { add.disabled = !pendingName() || !(parseFloat(amt.value) > 0); };
            amt.oninput = sync;
            if (custom) custom.oninput = sync;
            recipeEl.querySelector('#ng-unit').onchange = (e) => { state.unit = e.target.value; };
            recipeEl.querySelector('#ng-mat-mode').onclick = () => { state.custom = !state.custom; state.material = null; renderRecipe(); };
            recipeEl.querySelector('#ng-add-cancel').onclick = () => { state.adding = false; renderRecipe(); };
            const matBtn = recipeEl.querySelector('#ng-mat');
            if (matBtn) matBtn.onclick = () => Library.materialMenu(matBtn, materials, state.material, (name) => { state.material = name; renderRecipe(); });
            add.onclick = () => {
              state.recipe.push({ material_name: pendingName(), amount: parseFloat(amt.value), unit: state.unit });
              state.material = null;
              renderRecipe();
            };
            sync();
          };
          renderRecipe();
        },
        onCancel: () => resolve(null),
        onConfirm: async (h) => {
          const v = (id) => h.el.querySelector('#' + id).value.trim();
          h.setBusy(true);
          try {
            const glaze = Records.glaze({
              name: v('ng-name'), brand: v('ng-brand'), code: v('ng-code') || null, firing_range: v('ng-range'),
              cone_temp: v('ng-cone'), is_food_safe: state.foodSafe, notes: v('ng-notes'),
              tags_raw: state.tags.length ? state.tags.join(',') : null,
            });
            if (state.image) {
              const paths = await Images.save('glaze', glaze.id, state.image);
              glaze.display_image_path = paths.imagePath;
              glaze.display_thumbnail_path = paths.thumbnailPath;
            }
            await App.saveData('glazes', glaze);
            const maxOrder = materials.filter(m => !m.virtual).reduce((m, x) => Math.max(m, x.sort_order || 0), PP.DEFAULT_MATERIALS.length);
            for (let i = 0; i < state.recipe.length; i++) {
              const c = state.recipe[i];
              await App.saveData('glaze_recipe_components', Records.recipeComponent({ glaze_id: glaze.id, material_name: c.material_name, amount: c.amount, unit: c.unit, sequence: i }));
              if (!materials.some(m => !m.virtual && (m.name || '').toLowerCase() === c.material_name.toLowerCase())
                && !PP.DEFAULT_MATERIALS.some(([n]) => n.toLowerCase() === c.material_name.toLowerCase())) {
                const mat = Records.componentMaterial({ name: c.material_name, category: 'Other', sort_order: maxOrder + 1 + i });
                materials.push(mat);
                await App.saveData('glaze_component_materials', mat);
              }
            }
            resolve(glaze);
            return true;
          } catch (e) {
            App.showToast('Could not save glaze: ' + e.message);
            h.setBusy(false);
            return false;
          }
        },
      });
    });
  },

  // ---------- Add Glaze Layer (InlineAddGlazeSheet) ----------
  // pending: array of { glaze, location, method, dipTimeSeconds, coats, notes } mutated in place.
  // forTile: test-tile layers (SYNC_CONTRACT §18.2). Same sheet, including Location and Notes (saved on the
  // layer since Nov 2026); only the Added Glazes summary uses the tile detail line.
  glazeLayers({ glazes, pending, isPremium, forTile = false }) {
    return new Promise((resolve) => {
      const st = { glaze: null, location: 'Outside', method: 'Dip', dip: 3, coats: 1, notes: '', added: false };
      const canAddMore = () => isPremium || pending.length < PP.FREE_GLAZE_LAYER_LIMIT;
      let handle;

      const render = () => {
        const el = handle.el.querySelector('#gl-root');
        const timed = PP.TIMED_METHODS.includes(st.method);
        const coated = PP.COATED_METHODS.includes(st.method);
        el.innerHTML = `
          ${pending.length ? `
            <div class="sheet-section">
              <div class="sheet-section-title">Added Glazes</div>
              <div class="ios-card">${pending.map((l, i) => `
                <div class="ios-row"><span class="gl-added"><strong>${UI.escape(l.glaze.name)}</strong><span>${UI.escape(forTile ? Data.layerDetail({ method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats, location: l.location }) : `${l.method} · ${l.location}`)}</span></span>
                <button type="button" class="ios-icon-btn muted" data-rm="${i}" aria-label="Remove ${UI.escape(l.glaze.name)}">${UI.icon('xCircle', 20)}</button></div>`).join('')}
              </div>
            </div>` : ''}
          <div class="sheet-section">
            <div class="sheet-section-title">${pending.length ? 'Add Another Layer' : 'Glaze'}</div>
            <div class="ios-card">
              ${glazes.length ? `
                <div class="ios-row"><span class="ios-row-label">Glaze</span><span class="ios-row-value">
                  <button type="button" class="ios-picker ${st.glaze ? '' : 'is-placeholder'}" id="gl-glaze"><span class="ios-picker-text">${UI.escape(st.glaze ? st.glaze.name : 'Select a glaze…')}</span>${UI.icon('chevrons', 12)}</button>
                </span></div>
                <div class="ios-row"><button type="button" class="ios-link-btn" id="gl-new">${UI.icon('plusCircle', 16)}<span>Add New Glaze</span></button></div>`
              : `<div class="ios-row"><button type="button" class="ios-link-btn" id="gl-new">${UI.icon('plusCircle', 16)}<span>Create Your First Glaze</span></button></div>`}
            </div>
          </div>
          <div class="sheet-section">
            <div class="sheet-section-title">Application</div>
            <div class="ios-card ios-card-pad">
              <span class="ios-caption">Location</span>
              <div class="chip-row">${PP.glazeLocationOptions(st.location).map(l => `<button type="button" class="chip ${l === st.location ? 'active' : ''}" style="${l === st.location ? 'background:var(--cobalt)' : ''}" data-loc="${UI.escape(l)}">${UI.escape(l)}</button>`).join('')}</div>
              <span class="ios-caption" style="margin-top:6px">Method</span>
              <div class="chip-row">${PP.GLAZE_METHODS.map(m => `<button type="button" class="chip ${m === st.method ? 'active' : ''}" style="${m === st.method ? 'background:var(--terracotta)' : ''}" data-method="${m}">${m}</button>`).join('')}</div>
            </div>
          </div>
          <div class="sheet-section">
            <div class="sheet-section-title">${timed ? 'Timing' : 'Coats'}</div>
            <div class="ios-card">
              ${timed ? `<div class="ios-row"><span>Hold Time</span><span class="ios-row-value"><span class="ios-unit">${st.dip} sec</span>${this._stepper('gl-dip', st.dip, 1, 60)}</span></div>` : ''}
              ${coated ? `<div class="ios-row"><span>Coats</span><span class="ios-row-value"><span class="ios-unit">${st.coats}</span>${this._stepper('gl-coats', st.coats, 1, 10)}</span></div>` : ''}
            </div>
          </div>
          <div class="sheet-section">
            <div class="sheet-section-title">Notes</div>
            <div class="ios-card ios-card-pad">
              <textarea class="ios-textarea" id="gl-notes" rows="2" placeholder="Application notes…">${UI.escape(st.notes)}</textarea>
              ${st.glaze && canAddMore() ? `<button type="button" class="ios-link-btn medium" id="gl-add-next-inline">${UI.icon('plusCircle', 16)}<span>Add &amp; Next Layer</span></button>` : ''}
              ${!isPremium && pending.length >= PP.FREE_GLAZE_LAYER_LIMIT ? '<div class="ios-warn">Free accounts can add up to 2 glaze layers. Upgrade to add more.</div>' : ''}
            </div>
          </div>`;

        handle.setConfirmEnabled(!!st.glaze);
        const next = handle.el.querySelector('#gl-add-next');
        if (next) next.disabled = !st.glaze;
        handle.setCancelLabel(st.added ? 'Skip' : 'Cancel');

        el.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { pending.splice(+b.dataset.rm, 1); render(); }; });
        el.querySelectorAll('[data-loc]').forEach(b => { b.onclick = () => { st.location = b.dataset.loc; render(); }; });
        el.querySelectorAll('[data-method]').forEach(b => { b.onclick = () => { st.method = b.dataset.method; render(); }; });
        const notesEl = el.querySelector('#gl-notes');
        if (notesEl) notesEl.oninput = (e) => { st.notes = e.target.value; };
        this._bindStepper(el, 'gl-dip', 1, 60, (v) => { st.dip = v; render(); });
        this._bindStepper(el, 'gl-coats', 1, 10, (v) => { st.coats = v; render(); });
        const pick = el.querySelector('#gl-glaze');
        if (pick) pick.onclick = () => UI.menu(pick, [{ items: glazes.map(g => ({
          label: g.name, sublabel: g.brand || '', selected: st.glaze && st.glaze.id === g.id,
          onSelect: () => { st.glaze = g; render(); },
        })) }]);
        el.querySelector('#gl-new').onclick = async () => {
          const g = await this.newGlaze();
          if (!g) return;
          glazes.push(g);
          glazes.sort((a, b) => a.name.localeCompare(b.name));
          st.glaze = g;
          render();
        };
        const inlineNext = el.querySelector('#gl-add-next-inline');
        if (inlineNext) inlineNext.onclick = () => addLayer(true);
      };

      const addLayer = (another) => {
        if (!st.glaze) return;
        pending.push({ glaze: st.glaze, location: st.location, method: st.method, dipTimeSeconds: st.dip, coats: st.coats, notes: st.notes });
        if (another && canAddMore()) {
          App.showToast(`Added ${st.glaze.name}`);
          Object.assign(st, { glaze: null, location: 'Outside', method: 'Dip', dip: 3, coats: 1, notes: '', added: true });
          render();
        } else {
          handle.close();
          resolve(pending);
        }
      };

      handle = UI.sheet({
        title: 'Add Glaze Layer',
        body: '<div id="gl-root"></div>',
        confirmLabel: 'Add',
        extraHeader: '<button type="button" class="sheet-btn" id="gl-add-next">Add &amp; Next</button>',
        size: 'large',
        onCancel: () => resolve(pending),
        onConfirm: () => { addLayer(false); return false; },
      });
      handle.el.querySelector('#gl-add-next').onclick = () => addLayer(true);
      render();
    });
  },

  _stepper(id, value, min, max) {
    return `<span class="stepper" id="${id}">
      <button type="button" class="stepper-btn minus" data-d="-1" aria-label="Decrease" ${value <= min ? 'disabled' : ''}>${UI.icon('minusCircle', 24)}</button>
      <button type="button" class="stepper-btn plus" data-d="1" aria-label="Increase" ${value >= max ? 'disabled' : ''}>${UI.icon('plusCircle', 24)}</button>
    </span>`;
  },

  _bindStepper(root, id, min, max, onChange) {
    const s = root.querySelector('#' + id);
    if (!s) return;
    s.querySelectorAll('[data-d]').forEach(b => {
      b.onclick = () => {
        const cur = parseInt(s.closest('.ios-row').querySelector('.ios-unit').textContent, 10) || min;
        onChange(Math.max(min, Math.min(max, cur + Number(b.dataset.d))));
      };
    });
  },
};

window.LibrarySheets = LibrarySheets;
