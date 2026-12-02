// New Piece / New Collection — web port of NewPieceView.swift and NewCollectionView.swift.
// One implementation; `kind` switches the collection-only parts (quantity, per-item section, "all the same" toggles).
const PieceForm = {
  create(kind) {
    return {
      kind,
      el: () => document.getElementById(kind === 'project' ? 'view-project-form' : 'view-collection-form'),
      s: null,

      async render(id) {
        const el = this.el();
        el.classList.remove('hidden');
        el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
        const [clays, kilns, glazes, stages] = await Promise.all([
          Library.clays().catch(() => []), Library.kilns().catch(() => []),
          Library.glazes().catch(() => []), Library.stages(),
        ]);
        const visible = stages.filter(s => s.is_visible !== false);
        const defStage = visible.find(s => s.base_name === 'Project') || visible[0];
        const isCollection = kind === 'collection';
        let existing = null;
        if (id) {
          const table = isCollection ? 'collections' : 'projects';
          existing = (await App.getData(table)).find(r => r.id === id) || null;
        }
        const e = existing || {};
        this.s = {
          existing, clays, kilns, glazes, stages, visible,
          name: e.name || '', form: e.form || '', clayBody: e.clay_body || '',
          clay: clays.find(c => c.name === e.clay_body) || null,
          method: e.forming_method || 'Wheel Thrown', location: e.location || '', notes: e.notes || '',
          quantity: e.quantity || 2,
          kiln: existing ? (kilns.find(k => k.name === e.studio_name) || null) : (kilns.find(k => k.is_selected) || kilns[0] || null),
          stageId: defStage ? defStage.id : null,
          pending: [], firingCone: '', kilnType: '',
          weightUnit: e.weight_unit || 'lb',
          pounds: e.weight_pounds || null, ounces: e.weight_ounces || null, kg: e.weight_kg || null,
          allWeightsSame: e.all_weights_same !== false,
          dimUnit: e.dim_unit || 'in',
          dimL: e.dim_length || null, dimW: e.dim_width || null, dimH: e.dim_height || null,
          allDimsSame: e.all_dimensions_same !== false,
          image: null,
          items: [],
          saving: false,
        };
        if (!existing) this.applyDefaults();
        this.syncItems();
        this.renderForm();
      },

      // NewPieceView.onAppear: Settings > Defaults (Default Clay / Default Method).
      applyDefaults() {
        const s = this.s;
        const def = Library.defaultClay(s.clays);
        if (def) { s.clayBody = def.name; if (def.clay) s.clay = def.clay; }
        const m = Prefs.get('onboardingDefaultFormingMethod');
        if (PP.FORMING_METHODS.includes(m)) s.method = m;
      },

      cleanup() {
        this.s = null;
        UI.closeMenu();
        this.el().innerHTML = '';
      },

      syncItems() {
        const s = this.s;
        while (s.items.length < s.quantity) s.items.push({ pounds: null, ounces: null, kg: null, l: null, w: null, h: null, image: null });
        s.items.length = s.quantity;
      },

      stage() {
        return this.s.stages.find(c => c.id === this.s.stageId) || null;
      },

      stageAtOrPast(baseName) {
        const st = this.stage();
        if (!st) return false;
        return st.sort_order >= Library.sortIndex(this.s.stages, baseName);
      },

      // ---------- render ----------
      renderForm() {
        const s = this.s;
        const isCol = this.kind === 'collection';
        const editing = !!s.existing;
        const title = editing ? (isCol ? 'Edit Collection' : 'Edit Piece') : (isCol ? 'New Collection' : 'New Piece');
        const el = this.el();
        el.innerHTML = `
          <div class="detail-header pf-header">
            <button type="button" class="sheet-btn" id="pf-cancel">Cancel</button>
            <div class="sheet-title">${title}</div>
            <button type="button" class="sheet-btn sheet-confirm" id="pf-save">Save</button>
          </div>
          <div class="ios-form">
            ${editing ? '' : '<div id="pf-photo"></div>'}
            <div class="ios-card" id="pf-details"></div>
            <div class="ios-card" id="pf-weight"></div>
            <div class="ios-card" id="pf-dims"></div>
            ${isCol ? '<div id="pf-items"></div>' : ''}
            ${editing ? '' : '<div class="ios-card ios-card-pad" id="pf-stage"></div><div id="pf-glazes"></div><div id="pf-firing"></div>'}
            <div class="ios-card ios-card-pad">
              <span class="ios-card-title">Notes</span>
              <textarea class="ios-textarea" id="pf-notes" aria-label="Notes">${UI.escape(s.notes)}</textarea>
            </div>
          </div>`;
        el.querySelector('#pf-cancel').onclick = () => {
          if (editing) Router.navigate((isCol ? '#collection/' : '#project/') + s.existing.id);
          else Router.navigate('#projects');
        };
        el.querySelector('#pf-save').onclick = () => this.save();
        el.querySelector('#pf-notes').oninput = (e) => { s.notes = e.target.value; };
        if (!editing) { this.renderPhoto(); this.renderStage(); this.renderGlazes(); this.renderFiring(); }
        this.renderDetails();
        this.renderWeight();
        this.renderDims();
        if (isCol) this.renderItems();
        this.updateSave();
      },

      updateSave() {
        const btn = this.el().querySelector('#pf-save');
        if (btn) btn.disabled = !this.s.name.trim() || this.s.saving;
      },

      renderPhoto() {
        const s = this.s;
        const host = this.el().querySelector('#pf-photo');
        if (!host) return;
        host.innerHTML = s.image
          ? `<div class="photo-area has-photo"><img src="${s.image.preview}" alt="Selected photo">
              <button type="button" class="photo-change" id="pf-photo-change" aria-label="Change photo">${UI.icon('swapCamera', 18)}</button></div>`
          : `<div class="photo-area" id="pf-drop">
              ${UI.icon('camera', 34)}
              <div class="photo-area-actions">
                <button type="button" id="pf-lib">${UI.icon('photo', 16)}<span>Library</span></button>
                <button type="button" id="pf-cam">${UI.icon('camera', 16)}<span>Camera</span></button>
              </div>
              <span class="ios-caption">or drop a photo here</span>
            </div>`;
        const choose = async (capture) => {
          const file = await Images.pick({ capture });
          if (file) await this.setPhoto(file);
        };
        const lib = host.querySelector('#pf-lib');
        if (lib) lib.onclick = () => choose(false);
        const cam = host.querySelector('#pf-cam');
        if (cam) cam.onclick = () => choose(true);
        const change = host.querySelector('#pf-photo-change');
        if (change) change.onclick = () => UI.menu(change, [{ items: [
          { label: 'Photo Library', onSelect: () => choose(false) },
          { label: 'Take Photo', onSelect: () => choose(true) },
        ] }]);
        const area = host.querySelector('.photo-area');
        area.ondragover = (e) => { e.preventDefault(); area.classList.add('drag-over'); };
        area.ondragleave = () => area.classList.remove('drag-over');
        area.ondrop = async (e) => {
          e.preventDefault();
          area.classList.remove('drag-over');
          const f = e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) await this.setPhoto(f);
        };
      },

      async setPhoto(file) {
        try {
          this.s.image = await Images.fromFile(file, 200);
          this.renderPhoto();
        } catch (e) { App.showToast(e.message); }
      },

      renderDetails() {
        const s = this.s;
        const isCol = this.kind === 'collection';
        const host = this.el().querySelector('#pf-details');
        const clayControl = s.clays.length
          ? `<button type="button" class="ios-picker ${s.clay ? 'is-value-dark' : 'is-placeholder'}" id="pf-clay"><span class="ios-picker-text">${UI.escape(s.clay ? s.clay.name : (s.clayBody || 'Select…'))}</span>${UI.icon('chevrons', 11)}</button>`
          : `<input class="ios-input" id="pf-clay-text" placeholder="Stoneware…" value="${UI.escape(s.clayBody)}" aria-label="Clay body">`;
        const kilnControl = s.kilns.length
          ? `<button type="button" class="ios-picker" id="pf-kiln"><span class="ios-picker-text">${UI.escape(s.kiln ? `${s.kiln.name} · ${s.kiln.firing_cone_temp}` : 'None')}</span>${UI.icon('chevrons', 11)}</button>`
          : '<button type="button" class="ios-link-btn" id="pf-kiln-create">Create a Kiln</button>';
        host.innerHTML = `
          <div class="ios-row"><label class="ios-row-label" for="pf-name">Name</label><span class="ios-row-value"><input class="ios-input" id="pf-name" placeholder="${isCol ? 'e.g. Ramen Bowl Set' : 'e.g. Ramen Bowl'}" value="${UI.escape(s.name)}" maxlength="120"></span></div>
          ${isCol ? `<div class="ios-row"><span class="ios-row-label">Quantity</span><span class="ios-row-value">
            <span class="stepper">
              <button type="button" class="stepper-btn minus" id="pf-qty-minus" aria-label="Decrease quantity" ${s.quantity <= 1 ? 'disabled' : ''}>${UI.icon('minusCircle', 24)}</button>
              <span class="stepper-value" id="pf-qty">${s.quantity}</span>
              <button type="button" class="stepper-btn plus" id="pf-qty-plus" aria-label="Increase quantity">${UI.icon('plusCircle', 24)}</button>
            </span></span></div>` : ''}
          <div class="ios-row"><label class="ios-row-label" for="pf-form">Form</label><span class="ios-row-value"><input class="ios-input" id="pf-form" placeholder="${isCol ? 'Bowl, Mug…' : 'Bowl, Vase…'}" value="${UI.escape(s.form)}"></span></div>
          <div class="ios-row"><span class="ios-row-label">Clay Body</span><span class="ios-row-value">${clayControl}
            <button type="button" class="ios-icon-btn" id="pf-clay-new" aria-label="New clay">${UI.icon('plusCircle', 22)}</button></span></div>
          <div class="ios-row"><span class="ios-row-label">Method</span><span class="ios-row-value">
            <button type="button" class="ios-picker" id="pf-method"><span class="ios-picker-text">${UI.escape(s.method)}</span>${UI.icon('chevrons', 11)}</button></span></div>
          <div class="ios-row"><label class="ios-row-label" for="pf-loc">Location</label><span class="ios-row-value"><input class="ios-input" id="pf-loc" placeholder="${isCol ? 'Studio shelf…' : 'Studio shelf 3…'}" value="${UI.escape(s.location)}"></span></div>
          <div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value">${kilnControl}</span></div>`;

        const q = (id) => host.querySelector('#' + id);
        q('pf-name').oninput = (e) => { s.name = e.target.value; this.updateSave(); };
        q('pf-form').oninput = (e) => { s.form = e.target.value; };
        q('pf-loc').oninput = (e) => { s.location = e.target.value; };
        const clayText = q('pf-clay-text');
        if (clayText) clayText.oninput = (e) => { s.clayBody = e.target.value; };
        if (isCol) {
          q('pf-qty-minus').onclick = () => { if (s.quantity > 1) { s.quantity--; this.onQuantity(); } };
          q('pf-qty-plus').onclick = () => { s.quantity++; this.onQuantity(); };
        }
        q('pf-clay-new').onclick = async () => {
          const clay = await LibrarySheets.newClay();
          if (!clay) return;
          s.clays.push(clay);
          s.clays.sort((a, b) => a.name.localeCompare(b.name));
          this.selectClay(clay);
        };
        const clayBtn = q('pf-clay');
        if (clayBtn) clayBtn.onclick = () => UI.menu(clayBtn, this.clayMenu());
        const methodBtn = q('pf-method');
        methodBtn.onclick = () => UI.menu(methodBtn, [{ items: PP.FORMING_METHODS.map(m => ({
          label: m, selected: m === s.method, onSelect: () => { s.method = m; this.renderDetails(); },
        })) }]);
        const kilnBtn = q('pf-kiln');
        if (kilnBtn) kilnBtn.onclick = () => UI.menu(kilnBtn, [{ items: [
          { label: 'None', selected: !s.kiln, onSelect: () => { s.kiln = null; this.renderDetails(); } },
          ...s.kilns.map(k => ({
            label: `${k.name} · ${k.firing_cone_temp}`, selected: s.kiln && s.kiln.id === k.id,
            onSelect: () => { s.kiln = k; this.renderDetails(); if (this.kind === 'project' && s.clay) this.checkConeMismatch(s.clay); },
          })),
        ] }]);
        const create = q('pf-kiln-create');
        if (create) create.onclick = async () => {
          const k = await LibrarySheets.kiln();
          if (!k) return;
          s.kilns.push(k);
          s.kiln = k;
          this.renderDetails();
        };
      },

      clayMenu() {
        const s = this.s;
        return Library.claySections(s.clays, (c) => s.clay && s.clay.id === c.id, (c) => this.selectClay(c));
      },

      selectClay(clay) {
        const s = this.s;
        s.clay = clay;
        s.clayBody = clay.name;
        clay.last_used_at = new Date().toISOString();
        const rec = { ...clay };
        delete rec.user_id;
        App.saveData('clays', rec).catch(() => {});
        this.renderDetails();
        this.renderDims();
        if (this.kind === 'project') this.checkConeMismatch(clay);
      },

      checkConeMismatch(clay) {
        const k = this.s.kiln;
        if (!k || !clay.cone_temp || clay.cone_temp === k.firing_cone_temp) return;
        UI.alert({
          title: 'Cone Mismatch',
          message: `"${clay.name}" is rated for ${clay.cone_temp}, but your studio "${k.name}" fires at ${k.firing_cone_temp}. This could affect the final result.`,
          buttons: [{ label: 'Continue Anyway', role: 'cancel' }],
        });
      },

      onQuantity() {
        this.syncItems();
        this.renderDetails();
        this.renderWeight();
        this.renderDims();
        this.renderItems();
        const q = this.el().querySelector(this.s.quantity > 1 ? '#pf-qty-minus' : '#pf-qty-plus');
        if (q) q.focus();
      },

      renderWeight() {
        const s = this.s;
        const isCol = this.kind === 'collection';
        const host = this.el().querySelector('#pf-weight');
        const showToggle = isCol && s.quantity > 1;
        const showShared = !isCol || s.allWeightsSame || s.quantity <= 1;
        host.innerHTML = `
          <div class="ios-row ios-row-header"><span>Wet Weight</span>${UI.segmented('pf-wunit', ['lb', 'kg'], s.weightUnit)}</div>
          ${showToggle ? `<div class="ios-row"><span style="flex:1">All weights the same</span>${UI.toggle('pf-wsame', s.allWeightsSame)}</div>` : ''}
          ${showShared ? (s.weightUnit === 'lb'
            ? `<div class="ios-row"><span class="ios-row-value">
                <input class="ios-input num" id="pf-lb" inputmode="numeric" placeholder="0" value="${UI.fmtNum(s.pounds)}" aria-label="Pounds"><span class="ios-unit">lb</span>
                <span class="ios-vsep"></span>
                <input class="ios-input num" id="pf-oz" inputmode="numeric" placeholder="0" value="${UI.fmtNum(s.ounces)}" aria-label="Ounces"><span class="ios-unit">oz</span>
              </span></div>`
            : `<div class="ios-row"><span class="ios-row-value"><input class="ios-input num" id="pf-kg" inputmode="decimal" placeholder="0" value="${UI.fmtNum(s.kg)}" aria-label="Kilograms"><span class="ios-unit">kg</span></span></div>`)
          : ''}`;
        UI.bindSegmented(host, 'pf-wunit', (u) => {
          if (!isCol) this.convertWeight(s.weightUnit, u);
          s.weightUnit = u;
          this.renderWeight();
          if (isCol) this.renderItems();
        });
        const t = host.querySelector('#pf-wsame');
        if (t) t.onchange = () => { s.allWeightsSame = t.checked; this.renderWeight(); this.renderItems(); };
        const bind = (id, key, int) => {
          const i = host.querySelector('#' + id);
          if (i) i.oninput = () => { const n = UI.num(i.value); s[key] = n === null ? null : (int ? Math.trunc(n) : n); };
        };
        bind('pf-lb', 'pounds', true);
        bind('pf-oz', 'ounces', true);
        bind('pf-kg', 'kg', false);
      },

      // NewPieceView.convertWeight
      convertWeight(from, to) {
        const s = this.s;
        if (from === 'lb' && to === 'kg') {
          const oz = (s.pounds || 0) * 16 + (s.ounces || 0);
          if (oz > 0) s.kg = Math.round(oz * 0.0283495 * 10) / 10;
        } else if (from === 'kg' && to === 'lb' && s.kg > 0) {
          const oz = s.kg * 35.274;
          s.pounds = Math.floor(Math.trunc(oz) / 16);
          s.ounces = Math.round(oz) % 16;
        }
      },

      renderDims() {
        const s = this.s;
        const isCol = this.kind === 'collection';
        const host = this.el().querySelector('#pf-dims');
        if (!host) return;
        const showToggle = isCol && s.quantity > 1;
        const showShared = !isCol || s.allDimsSame || s.quantity <= 1;
        const dimInput = (id, label, v) => `<span class="ios-unit">${label}</span><input class="ios-input num" id="${id}" inputmode="decimal" placeholder="0" value="${UI.fmtNum(v)}" aria-label="${label === 'L' ? 'Length' : label === 'W' ? 'Width' : 'Height'}">`;
        let estimate = '';
        const shrink = s.clay ? Library.shrinkagePercent(s.clay) : 0;
        if (!isCol && shrink > 0 && ((s.dimL || 0) > 0 || (s.dimW || 0) > 0 || (s.dimH || 0) > 0)) {
          const f = 1 - shrink / 100;
          const fmt = (v) => Number.isInteger(v) ? String(v) : v.toFixed(1);
          const parts = [s.dimL, s.dimW, s.dimH].map(v => (v || 0) * f).filter(v => v > 0).map(v => fmt(Math.round(v * 10) / 10));
          estimate = `<div class="fired-estimate">${UI.icon('flame', 12)}<span>Est. fired: ${parts.join(' × ')} ${s.dimUnit}</span><span class="muted">(${Math.round(shrink)}% shrinkage)</span></div>`;
        }
        host.innerHTML = `
          <div class="ios-row ios-row-header"><span>Dimensions</span>${UI.segmented('pf-dunit', ['in', 'cm'], s.dimUnit)}</div>
          ${showToggle ? `<div class="ios-row"><span style="flex:1">All dimensions the same</span>${UI.toggle('pf-dsame', s.allDimsSame)}</div>` : ''}
          ${showShared ? `<div class="ios-row"><span class="ios-row-value pf-dims-row">
            ${dimInput('pf-l', 'L', s.dimL)}<span class="ios-vsep"></span>${dimInput('pf-w', 'W', s.dimW)}<span class="ios-vsep"></span>${dimInput('pf-h', 'H', s.dimH)}
          </span></div>` : ''}
          <div id="pf-estimate">${estimate}</div>`;
        UI.bindSegmented(host, 'pf-dunit', (u) => {
          if (!isCol) this.convertDims(s.dimUnit, u);
          s.dimUnit = u;
          this.renderDims();
          if (isCol) this.renderItems();
        });
        const t = host.querySelector('#pf-dsame');
        if (t) t.onchange = () => { s.allDimsSame = t.checked; this.renderDims(); this.renderItems(); };
        for (const [id, key] of [['pf-l', 'dimL'], ['pf-w', 'dimW'], ['pf-h', 'dimH']]) {
          const i = host.querySelector('#' + id);
          if (i) i.oninput = () => { s[key] = UI.num(i.value); if (!isCol) this.refreshEstimate(); };
        }
      },

      refreshEstimate() {
        const focused = document.activeElement && document.activeElement.id;
        const pos = document.activeElement && document.activeElement.selectionStart;
        this.renderDims();
        if (focused) {
          const i = document.getElementById(focused);
          if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch { /* number inputs */ } }
        }
      },

      // NewPieceView.convertDimensions
      convertDims(from, to) {
        const s = this.s;
        const conv = (v) => (v > 0 ? Math.round((from === 'in' ? v * 2.54 : v / 2.54) * 10) / 10 : v);
        if (from !== to) { s.dimL = conv(s.dimL); s.dimW = conv(s.dimW); s.dimH = conv(s.dimH); }
      },

      renderItems() {
        const s = this.s;
        const host = this.el().querySelector('#pf-items');
        if (!host) return;
        if (s.quantity <= 1) { host.innerHTML = ''; return; }
        host.innerHTML = `
          <div class="ios-card ios-card-pad">
            <span class="ios-card-title" style="font-weight:600">Individual Items</span>
            ${s.items.map((it, i) => `
              <div class="item-card" data-idx="${i}">
                <div class="item-head">
                  <span class="item-thumb">${it.image ? `<img src="${it.image.preview}" alt="">` : UI.icon('cup', 16)}</span>
                  <span class="item-title">Item ${i + 1}</span>
                  <button type="button" class="item-cam" data-photo="${i}" aria-label="Add photo for item ${i + 1}">${UI.icon('camera', 14)}</button>
                </div>
                ${!s.allWeightsSame ? `<div class="item-sub"><span class="ios-caption">Weight</span><span class="cm-spacer"></span>
                  ${s.weightUnit === 'lb'
                    ? `<input class="ios-input num" data-f="pounds" inputmode="numeric" placeholder="0" value="${UI.fmtNum(it.pounds)}" aria-label="Item ${i + 1} pounds"><span class="ios-unit">lb</span>
                       <input class="ios-input num" data-f="ounces" inputmode="numeric" placeholder="0" value="${UI.fmtNum(it.ounces)}" aria-label="Item ${i + 1} ounces"><span class="ios-unit">oz</span>`
                    : `<input class="ios-input num" data-f="kg" inputmode="decimal" placeholder="0" value="${UI.fmtNum(it.kg)}" aria-label="Item ${i + 1} kilograms" style="max-width:60px"><span class="ios-unit">kg</span>`}
                </div>` : ''}
                ${!s.allDimsSame ? `<div class="item-sub"><span class="ios-caption">Dims</span><span class="cm-spacer"></span>
                  <span class="ios-unit">L</span><input class="ios-input num" data-f="l" inputmode="decimal" placeholder="0" value="${UI.fmtNum(it.l)}" aria-label="Item ${i + 1} length">
                  <span class="ios-unit">W</span><input class="ios-input num" data-f="w" inputmode="decimal" placeholder="0" value="${UI.fmtNum(it.w)}" aria-label="Item ${i + 1} width">
                  <span class="ios-unit">H</span><input class="ios-input num" data-f="h" inputmode="decimal" placeholder="0" value="${UI.fmtNum(it.h)}" aria-label="Item ${i + 1} height">
                  <span class="ios-unit">${s.dimUnit}</span>
                </div>` : ''}
              </div>`).join('')}
          </div>`;
        host.querySelectorAll('.item-card').forEach(card => {
          const it = s.items[+card.dataset.idx];
          card.querySelectorAll('[data-f]').forEach(inp => {
            inp.oninput = () => {
              const n = UI.num(inp.value);
              it[inp.dataset.f] = n === null ? null : (['pounds', 'ounces'].includes(inp.dataset.f) ? Math.trunc(n) : n);
            };
          });
        });
        host.querySelectorAll('[data-photo]').forEach(btn => {
          btn.onclick = () => {
            const it = s.items[+btn.dataset.photo];
            const choose = async (capture) => {
              const f = await Images.pick({ capture });
              if (!f) return;
              try { it.image = await Images.fromFile(f, 200); this.renderItems(); } catch (e) { App.showToast(e.message); }
            };
            UI.menu(btn, [{ items: [
              { label: 'Photo Library', onSelect: () => choose(false) },
              { label: 'Take Photo', onSelect: () => choose(true) },
            ] }]);
          };
        });
      },

      renderStage() {
        const s = this.s;
        const host = this.el().querySelector('#pf-stage');
        host.innerHTML = `
          <span class="ios-card-title">Starting Stage</span>
          <div class="chip-row" role="radiogroup" aria-label="Starting stage">${s.visible.map(c => {
            const on = c.id === s.stageId;
            return `<button type="button" class="chip ${on ? 'active' : ''}" role="radio" aria-checked="${on}" data-stage="${UI.escape(c.id)}" style="${on ? `background:${PP.STAGE_COLOR_VAR[c.color_category] || 'var(--cobalt)'}` : ''}">${UI.escape(c.display_name)}</button>`;
          }).join('')}</div>`;
        host.querySelectorAll('[data-stage]').forEach(b => {
          b.onclick = () => {
            s.stageId = b.dataset.stage;
            this.renderStage();
            this.renderGlazes();
            this.renderFiring();
            const again = host.querySelector(`[data-stage="${CSS.escape(s.stageId)}"]`);
            if (again) again.focus();
          };
        });
      },

      renderGlazes() {
        const s = this.s;
        const host = this.el().querySelector('#pf-glazes');
        if (!host) return;
        if (!this.stageAtOrPast('Glazing')) { host.innerHTML = ''; return; }
        const canAdd = App.premium || s.pending.length < PP.FREE_GLAZE_LAYER_LIMIT;
        host.innerHTML = `
          <div class="ios-card ios-card-pad">
            <div class="ios-row-header" style="display:flex;align-items:center">
              <span class="ios-card-title">Glazes</span><span class="cm-spacer"></span>
              ${canAdd ? `<button type="button" class="ios-link-btn medium" id="pf-add-glaze">${UI.icon('plusCircle', 16)}<span>Add Glaze</span></button>` : ''}
            </div>
            ${s.pending.length
              ? s.pending.map((l, i) => `<div class="pending-layer"><span style="flex:1;display:flex;flex-direction:column;gap:2px">
                  <span class="pending-layer-name">${UI.escape(l.glaze.name)}</span><span class="pending-layer-meta">${UI.escape(l.method)} · ${UI.escape(l.location)}</span></span>
                  <button type="button" class="ios-icon-btn muted" data-rm="${i}" aria-label="Remove ${UI.escape(l.glaze.name)}">${UI.icon('xCircle', 20)}</button></div>`).join('')
              : '<div class="ios-caption" style="padding:8px 0">No glazes added yet</div>'}
            ${!App.premium && s.pending.length >= PP.FREE_GLAZE_LAYER_LIMIT ? '<div class="ios-warn">Free accounts can add up to 2 glaze layers. Upgrade to add more.</div>' : ''}
          </div>`;
        const add = host.querySelector('#pf-add-glaze');
        if (add) add.onclick = async () => {
          await LibrarySheets.glazeLayers({ glazes: s.glazes, pending: s.pending, isPremium: App.premium });
          this.renderGlazes();
        };
        host.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { s.pending.splice(+b.dataset.rm, 1); this.renderGlazes(); }; });
      },

      renderFiring() {
        const s = this.s;
        const host = this.el().querySelector('#pf-firing');
        if (!host) return;
        if (!this.stageAtOrPast('Firing Kiln')) { host.innerHTML = ''; return; }
        host.innerHTML = `
          <div class="ios-card ios-card-pad">
            <span class="ios-card-title">Firing Details</span>
            <div class="ios-subfill">
              <div class="ios-row"><span class="ios-row-label">Cone</span><span class="ios-row-value">
                <button type="button" class="ios-picker" id="pf-cone"><span class="ios-picker-text">${UI.escape(s.firingCone || 'Not set')}</span>${UI.icon('chevrons', 11)}</button></span></div>
              <div class="ios-row"><span class="ios-row-label">Kiln Type</span><span class="ios-row-value">
                <button type="button" class="ios-picker" id="pf-ktype"><span class="ios-picker-text">${UI.escape(s.kilnType || 'Not set')}</span>${UI.icon('chevrons', 11)}</button></span></div>
            </div>
          </div>`;
        const cone = host.querySelector('#pf-cone');
        cone.onclick = () => UI.menu(cone, [{ items: [
          { label: 'Not set', selected: !s.firingCone, onSelect: () => { s.firingCone = ''; this.renderFiring(); } },
          ...PP.CONES.map(c => ({ label: c, selected: c === s.firingCone, onSelect: () => { s.firingCone = c; this.renderFiring(); } })),
        ] }]);
        const kt = host.querySelector('#pf-ktype');
        kt.onclick = () => UI.menu(kt, [{ items: [
          { label: 'Not set', selected: !s.kilnType, onSelect: () => { s.kilnType = ''; this.renderFiring(); } },
          ...PP.KILN_TYPES.map(t => ({ label: t, selected: t === s.kilnType, onSelect: () => { s.kilnType = t; this.renderFiring(); } })),
        ] }]);
      },

      // ---------- save ----------
      async save() {
        const s = this.s;
        if (!s.name.trim() || s.saving) return;
        s.saving = true;
        this.updateSave();
        const btn = this.el().querySelector('#pf-save');
        btn.textContent = 'Saving…';
        try {
          const id = this.kind === 'project' ? await this.saveProject() : await this.saveCollection();
          App.showToast(s.existing ? 'Saved' : (this.kind === 'project' ? 'Piece created' : 'Collection created'));
          Router.navigate((this.kind === 'project' ? '#project/' : '#collection/') + id);
        } catch (e) {
          console.error('[PieceForm] save failed', e);
          App.showToast('Could not save: ' + (e.message || e), 5000);
          if (this.s) { s.saving = false; btn.textContent = 'Save'; this.updateSave(); }
        }
      },

      weightFields(shared) {
        const s = this.s;
        const lb = s.weightUnit === 'lb';
        return {
          weight_pounds: shared && lb ? (s.pounds || 0) : 0,
          weight_ounces: shared && lb ? (s.ounces || 0) : 0,
          weight_kg: shared && !lb ? (s.kg || 0) : 0,
          weight_unit: s.weightUnit,
        };
      },

      dimFields(shared) {
        const s = this.s;
        return {
          dim_length: shared ? (s.dimL || 0) : 0, dim_width: shared ? (s.dimW || 0) : 0,
          dim_height: shared ? (s.dimH || 0) : 0, dim_unit: s.dimUnit,
        };
      },

      baseFields() {
        const s = this.s;
        return {
          name: s.name.trim(), form: s.form, clay_body: s.clayBody, forming_method: s.method,
          location: s.location, notes: s.notes,
          studio_name: s.kiln ? s.kiln.name : '', cone_temp: s.kiln ? (s.kiln.firing_cone_temp || '') : '',
        };
      },

      async saveExisting(table, extra) {
        const rec = { ...this.s.existing, ...this.baseFields(), ...extra };
        await App.saveData(table, rec);
        return rec.id;
      },

      stageName() {
        const st = this.stage();
        return st ? st.base_name : 'Project';
      },

      async saveGlazeApps(parentKey, parentId) {
        const s = this.s;
        for (let i = 0; i < s.pending.length; i++) {
          const l = s.pending[i];
          await App.saveData('glaze_applications', Records.glazeApplication({
            [parentKey]: parentId, glaze_id: l.glaze.id, sequence: i + 1,
            glaze_location: l.location, method: l.method,
            dip_time_seconds: PP.TIMED_METHODS.includes(l.method) ? l.dipTimeSeconds : 0,
            coats: PP.COATED_METHODS.includes(l.method) ? l.coats : 1,
            notes: l.notes,
          }));
        }
      },

      async saveCover(parentKey, parentId) {
        const s = this.s;
        if (!s.image) return;
        const photoId = Records.uuid();
        const paths = await Images.save('photo', photoId, s.image);
        await App.saveData('photos', Records.photo({
          id: photoId, [parentKey]: parentId, category: 'Process',
          image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
        }));
      },

      async saveProject() {
        const s = this.s;
        if (s.existing) return this.saveExisting('projects', { ...this.weightFields(true), ...this.dimFields(true) });
        const project = Records.project({ ...this.baseFields(), ...this.weightFields(true), ...this.dimFields(true) });
        await App.saveData('projects', project);
        await App.saveData('stage_entries', Records.stageEntry({
          project_id: project.id, stage: this.stageName(), location: s.location,
          firing_cone: s.firingCone, kiln_type: s.kilnType,
        }));
        await this.saveCover('project_id', project.id);
        await this.saveGlazeApps('project_id', project.id);
        return project.id;
      },

      async saveCollection() {
        const s = this.s;
        const sharedW = s.allWeightsSame || s.quantity <= 1;
        const sharedD = s.allDimsSame || s.quantity <= 1;
        const fields = {
          ...this.baseFields(), quantity: s.quantity,
          ...this.weightFields(sharedW), all_weights_same: s.allWeightsSame,
          ...this.dimFields(sharedD), all_dimensions_same: s.allDimsSame,
        };
        if (s.existing) return this.saveExisting('collections', fields);
        const col = Records.collection(fields);
        await App.saveData('collections', col);
        const stage = this.stageName();
        for (let i = 0; i < s.quantity; i++) {
          const it = s.items[i];
          const itemId = Records.uuid();
          let paths = { imagePath: null, thumbnailPath: null };
          if (it.image) paths = await Images.save('item', itemId, it.image);
          const lb = s.weightUnit === 'lb';
          await App.saveData('collection_items', Records.collectionItem({
            id: itemId, collection_id: col.id, item_index: i, stage,
            weight_pounds: !sharedW && lb ? it.pounds : null,
            weight_ounces: !sharedW && lb ? it.ounces : null,
            weight_kg: !sharedW && !lb ? it.kg : null,
            dim_length: !sharedD ? it.l : null, dim_width: !sharedD ? it.w : null, dim_height: !sharedD ? it.h : null,
            image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
          }));
        }
        await App.saveData('stage_entries', Records.stageEntry({
          collection_id: col.id, stage, location: s.location, firing_cone: s.firingCone, kiln_type: s.kilnType,
        }));
        await this.saveCover('collection_id', col.id);
        await this.saveGlazeApps('collection_id', col.id);
        return col.id;
      },
    };
  },
};

const ProjectFormView = PieceForm.create('project');
const CollectionFormView = PieceForm.create('collection');
window.ProjectFormView = ProjectFormView;
window.CollectionFormView = CollectionFormView;
