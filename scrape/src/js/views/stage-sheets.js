// Stage + glaze sheets — web ports of AdvanceStageSheet, AdvanceCollectionStageSheet, AddGlazeApplicationSheet,
// EditGlazeApplicationSheet, AddCollectionGlazeSheet / AddCollectionItemGlazeSheet and AddStageEntrySheet.
const StageSheets = {
  esc: (s) => UI.escape(s),

  async loadLibs() {
    const [stages, kilns, glazes] = await Promise.all([Library.stages(), Library.kilns().catch(() => []), Library.glazes().catch(() => [])]);
    return { stages, kilns, glazes, visible: stages.filter(s => s.is_visible !== false) };
  },

  isKiln: (cfg) => cfg && cfg.stage_type === 'kiln',
  firingTypeFor: (cfg) => (cfg.base_name || '').toLowerCase().includes('bisque') ? 'bisque' : 'glaze',

  chipFor(stages, raw) { return Data.stageChip(stages, raw); },

  stepper(id, value, min, max, suffix = '') {
    return `<span class="ios-row-value"><span class="ios-unit" data-val>${value}${suffix}</span>
      <span class="stepper" id="${id}">
        <button type="button" class="stepper-btn minus" data-d="-1" aria-label="Decrease" ${value <= min ? 'disabled' : ''}>${UI.icon('minusCircle', 24)}</button>
        <button type="button" class="stepper-btn plus" data-d="1" aria-label="Increase" ${value >= max ? 'disabled' : ''}>${UI.icon('plusCircle', 24)}</button>
      </span></span>`;
  },

  bindStepper(root, id, get, set, min, max, rerender) {
    const s = root.querySelector('#' + id);
    if (!s) return;
    s.querySelectorAll('[data-d]').forEach(b => { b.onclick = () => { set(Math.max(min, Math.min(max, get() + Number(b.dataset.d)))); rerender(); }; });
  },

  // ---------- Shared glaze layer form ----------
  layerDefaults: () => ({ glaze: null, location: 'Outside', method: 'Dip', dip: 3, coats: 1, notes: '', result: '', image: null }),

  layerFormHtml(L, glazes, { coneOf, mismatchLabel, withResult = false, withPhoto = true, photoLabel = 'Glaze Photo' } = {}) {
    const timed = PP.TIMED_METHODS.includes(L.method);
    const coated = PP.COATED_METHODS.includes(L.method);
    const mismatch = L.glaze && coneOf && L.glaze.cone_temp && L.glaze.cone_temp !== coneOf;
    return `
      <div class="ios-card">
        ${glazes.length ? `<div class="ios-row"><span class="ios-row-label">Glaze</span><span class="ios-row-value">
            <button type="button" class="ios-picker ${L.glaze ? '' : 'is-placeholder'}" data-act="pick-glaze"><span class="ios-picker-text">${this.esc(L.glaze ? L.glaze.name : 'Select a glaze…')}</span>${UI.icon('chevrons', 12)}</button></span></div>
          <div class="ios-row"><button type="button" class="ios-link-btn" data-act="new-glaze">${UI.icon('plusCircle', 16)}<span>Add New Glaze</span></button></div>`
        : `<div class="ios-row"><button type="button" class="ios-link-btn" data-act="new-glaze">${UI.icon('plusCircle', 16)}<span>Create Your First Glaze</span></button></div>`}
      </div>
      ${mismatch ? `<div class="ss-warn">${UI.icon('info', 14)}<span><strong>Cone Mismatch</strong> ${this.esc(mismatchLabel(L.glaze.cone_temp, coneOf))}</span></div>` : ''}
      <div class="ios-card ios-card-pad" style="margin-top:10px">
        <span class="ios-caption">Where</span>
        <div class="chip-row">${PP.glazeLocationOptions(L.location).map(l => `<button type="button" class="chip ${l === L.location ? 'active' : ''}" style="${l === L.location ? 'background:var(--cobalt)' : ''}" data-loc="${this.esc(l)}">${this.esc(l)}</button>`).join('')}</div>
        <span class="ios-caption" style="margin-top:6px">Method</span>
        <div class="chip-row">${PP.GLAZE_METHODS.map(m => `<button type="button" class="chip ${m === L.method ? 'active' : ''}" style="${m === L.method ? 'background:var(--terracotta)' : ''}" data-method="${m}">${m}</button>`).join('')}</div>
      </div>
      <div class="ios-card" style="margin-top:10px">
        ${timed ? `<div class="ios-row"><span>Hold Time</span>${this.stepper('ss-dip', L.dip, 1, 60, ' sec')}</div>` : ''}
        ${coated ? `<div class="ios-row"><span>Coats</span>${this.stepper('ss-coats', L.coats, 1, 10)}</div>` : ''}
        <div class="ios-row"><input class="ios-input left" data-field="notes" placeholder="Glaze notes…" value="${this.esc(L.notes)}"></div>
        ${withResult ? `<div class="ios-row"><input class="ios-input left" data-field="result" placeholder="Result (after firing) — e.g. Amazing, Perfect result…" value="${this.esc(L.result)}"></div>` : ''}
      </div>
      ${withPhoto ? this.photoPickerHtml('layer', L.image, photoLabel) : ''}`;
  },

  bindLayerForm(root, L, glazes, rerender) {
    root.querySelectorAll('[data-loc]').forEach(b => { b.onclick = () => { L.location = b.dataset.loc; rerender(); }; });
    root.querySelectorAll('[data-method]').forEach(b => { b.onclick = () => { L.method = b.dataset.method; rerender(); }; });
    root.querySelectorAll('[data-field]').forEach(i => { i.oninput = () => { L[i.dataset.field] = i.value; }; });
    this.bindStepper(root, 'ss-dip', () => L.dip, v => { L.dip = v; }, 1, 60, rerender);
    this.bindStepper(root, 'ss-coats', () => L.coats, v => { L.coats = v; }, 1, 10, rerender);
    const pick = root.querySelector('[data-act="pick-glaze"]');
    if (pick) pick.onclick = () => UI.menu(pick, [{ items: glazes.map(g => ({
      label: g.name, sublabel: g.brand || '', selected: L.glaze && L.glaze.id === g.id, onSelect: () => { L.glaze = g; rerender(); },
    })) }]);
    root.querySelector('[data-act="new-glaze"]').onclick = async () => {
      const g = await LibrarySheets.newGlaze();
      if (!g) return;
      glazes.push(g);
      glazes.sort((a, b) => a.name.localeCompare(b.name));
      L.glaze = g;
      rerender();
    };
    this.bindPhotoPicker(root, 'layer', (img) => { L.image = img; rerender(); });
  },

  photoPickerHtml(key, image, label, footer = '') {
    return `<div class="sheet-section" style="margin-top:14px"><div class="sheet-section-title">${this.esc(label)}</div>
      <div class="ios-card ios-card-pad">
        ${image ? `<div class="ss-photo"><img src="${image.preview}" alt=""><button type="button" class="ios-link-btn st-danger" data-photo-rm="${key}">Remove</button></div>` : ''}
        <div class="lib-photo-actions">
          <button type="button" class="lib-photo-btn" data-photo-lib="${key}">${UI.icon('photo', 16)}${image ? 'Change from Library' : 'Add from Library'}</button>
          <button type="button" class="lib-photo-btn" data-photo-cam="${key}">${UI.icon('camera', 16)}${image ? 'Retake Photo' : 'Take Photo'}</button>
        </div>
      </div>${footer ? `<div class="sheet-section-footer">${this.esc(footer)}</div>` : ''}</div>`;
  },

  bindPhotoPicker(root, key, onSet) {
    const pick = async (capture) => {
      const f = await Images.pick({ capture });
      if (!f) return;
      try { onSet(await Images.fromFile(f, 200)); } catch (e) { App.showToast(e.message); }
    };
    const lib = root.querySelector(`[data-photo-lib="${key}"]`);
    const cam = root.querySelector(`[data-photo-cam="${key}"]`);
    const rm = root.querySelector(`[data-photo-rm="${key}"]`);
    if (lib) lib.onclick = () => pick(false);
    if (cam) cam.onclick = () => pick(true);
    if (rm) rm.onclick = () => onSet(null);
  },

  async savePhoto(image, link) {
    const id = Records.uuid();
    const paths = await Images.save('photo', id, image);
    const rec = Records.photo({ id, project_id: link.project_id, collection_id: link.collection_id, category: link.category || 'Process', image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath });
    if (link.glaze_application_id) rec.glaze_application_id = link.glaze_application_id;
    await App.saveData('photos', rec);
    return rec;
  },

  layerRecord(L, link, sequence) {
    return Records.glazeApplication({
      ...link, glaze_id: L.glaze.id, sequence, glaze_location: L.location, method: L.method,
      dip_time_seconds: PP.TIMED_METHODS.includes(L.method) ? L.dip : 0,
      coats: PP.COATED_METHODS.includes(L.method) ? L.coats : 1,
      notes: L.notes,
    });
  },

  // ---------- Shelf picker (ShelfPickerView) ----------
  async shelfHtml(st) {
    if (!Identity.isJoined) return `<div class="ios-row"><input class="ios-input left" data-shelf-text placeholder="Shelf / tray number…" value="${this.esc(st.shelf)}"></div>`;
    if (!st.shelves) st.shelves = await StudioAPI.fetchShelves(Identity.primaryStudio.id) || [];
    const label = (s) => s.label || s.name;
    if (!st.shelves.length) return `<div class="ios-row"><input class="ios-input left" data-shelf-text placeholder="Shelf / tray number…" value="${this.esc(st.shelf)}"></div>`;
    return `<div class="ios-card-pad"><span class="ios-caption">SHELF</span>
      <div class="chip-row">${st.shelves.map(s => `<button type="button" class="chip ${st.shelfId === s.id ? 'active' : ''}" style="${st.shelfId === s.id ? 'background:var(--cobalt)' : ''}" data-shelf="${s.id}">${this.esc(label(s))}</button>`).join('')}</div>
      ${st.shelf && !st.shelfId ? `<span class="ios-caption">Custom: ${this.esc(st.shelf)}</span>` : ''}
      <input class="field-input" data-shelf-text placeholder="Or type shelf name…" value="${this.esc(st.shelfId ? '' : st.shelf)}"></div>`;
  },

  bindShelf(root, st, rerender) {
    root.querySelectorAll('[data-shelf]').forEach(b => {
      b.onclick = () => { const s = st.shelves.find(x => x.id === b.dataset.shelf); st.shelfId = s.id; st.shelf = s.label || s.name; rerender(); };
    });
    const t = root.querySelector('[data-shelf-text]');
    if (t) t.oninput = () => {
      st.shelf = t.value;
      const match = (st.shelves || []).find(s => (s.label || s.name) === t.value.trim());
      st.shelfId = match ? match.id : null;
    };
  },

  // ======================================================================
  // Next Step — project (AdvanceStageSheet)
  // ======================================================================
  async advanceProject(project, onDone) {
    const libs = await this.loadLibs();
    const d = await Data.load(['stage_entries', 'glaze_applications', 'photos']);
    const entries = d.stage_entries.filter(e => e.project_id === project.id);
    const apps = d.glaze_applications.filter(a => a.project_id === project.id).sort((a, b) => a.sequence - b.sequence);
    const glazesById = Data.byId(libs.glazes);
    const current = Data.projectStage(entries) || 'Project';
    const target = Data.nextStage(libs.stages, current) || libs.visible[0];
    const st = {
      targetId: target && target.id, kiln: libs.kilns.find(k => k.is_selected) || null,
      firingCone: project.cone_temp || '', kilnType: '', kilnName: '', shelf: '', shelfId: null, shelves: null,
      backdate: false, placedAt: new Date(), photo: null, location: '', notes: '',
      pending: [], layer: this.layerDefaults(),
      finalColor: project.final_color || null, results: Object.fromEntries(apps.map(a => [a.id, a.result || ''])),
      salePrice: project.sale_price || '',
    };
    let handle;
    const cfg = () => libs.stages.find(s => s.id === st.targetId) || target;
    const draw = async () => {
      const c = cfg();
      const type = c ? c.stage_type : 'generic';
      let sections = '';
      if (type === 'kiln') {
        const kilnRow = libs.kilns.length
          ? `<div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value"><button type="button" class="ios-picker" id="as-kiln"><span class="ios-picker-text">${this.esc(st.kiln ? st.kiln.name : 'None')}</span>${UI.icon('chevrons', 12)}</button></span></div>`
          : '<div class="ios-row"><button type="button" class="ios-link-btn" id="as-kiln-new">Create a Kiln</button></div>';
        sections = `
          <div class="sheet-section"><div class="sheet-section-title">Firing Details</div>
            <div class="ios-card">
              <div class="ios-row"><span style="flex:1">Studio</span><button type="button" class="ios-icon-btn" id="as-kiln-info" aria-label="Kiln info">${UI.icon('info', 18)}</button></div>
              ${kilnRow}
              <div class="ios-row"><span class="ios-row-label">Cone</span><span class="ios-row-value"><button type="button" class="ios-picker" id="as-cone"><span class="ios-picker-text">${this.esc(st.firingCone || 'Not set')}</span>${UI.icon('chevrons', 12)}</button></span></div>
              <div class="ios-row"><span class="ios-row-label">Kiln Type</span><span class="ios-row-value"><button type="button" class="ios-picker" id="as-ktype"><span class="ios-picker-text">${this.esc(st.kilnType || 'Not set')}</span>${UI.icon('chevrons', 12)}</button></span></div>
            </div>
            <div class="sheet-section-footer">Cone and kiln type are saved with this firing and shown on the project detail.</div></div>
          <div class="sheet-section"><div class="sheet-section-title">Kiln Placement</div>
            <div class="ios-card">
              <div class="ios-row"><input class="ios-input left" id="as-kiln-name" placeholder="Kiln name…" value="${this.esc(st.kilnName)}"></div>
              ${await this.shelfHtml(st)}
              ${Identity.isJoined ? `<div class="ios-row"><span style="flex:1">Backdate placement</span>${UI.toggle('as-backdate', st.backdate)}</div>
                ${st.backdate ? `<div class="ios-row"><span class="ios-row-label">Placed on shelf</span><span class="ios-row-value"><input type="datetime-local" class="ios-input" id="as-placed" value="${this.localDT(st.placedAt)}" max="${this.localDT(new Date())}"></span></div>` : ''}` : ''}
            </div>
            <div class="sheet-section-footer">Record where this piece is placed in the kiln.</div></div>
          ${this.photoPickerHtml('stage', st.photo, 'Placement Photo')}`;
      } else if (type === 'glazing') {
        const canMore = App.premium || apps.length + st.pending.length < PP.FREE_GLAZE_LAYER_LIMIT;
        sections = `
          ${st.pending.length ? `<div class="sheet-section"><div class="sheet-section-title">Added Glazes</div><div class="ios-card">${st.pending.map((l, i) => `
            <div class="ios-row"><span class="gl-added"><strong>${this.esc(l.glaze.name)}</strong><span>${this.esc(l.method)} · ${this.esc(l.location)}</span></span>
            <button type="button" class="ios-icon-btn muted" data-rm-layer="${i}" aria-label="Remove">${UI.icon('xCircle', 20)}</button></div>`).join('')}</div></div>` : ''}
          <div class="sheet-section"><div class="sheet-section-title">${st.pending.length ? 'Add Another Layer' : 'Glaze Application'}</div>
            ${this.layerFormHtml(st.layer, libs.glazes, { coneOf: project.cone_temp, mismatchLabel: (g, p) => `This glaze (${g}) doesn't match your project's cone (${p}).` })}
            ${st.layer.glaze && canMore ? `<button type="button" class="ios-link-btn medium" id="as-next-layer" style="margin-top:10px">${UI.icon('plusCircle', 16)}<span>Add &amp; Next Layer</span></button>` : ''}
            ${!canMore ? '<div class="ios-warn" style="margin-top:8px">Free accounts can add up to 2 glaze layers. Upgrade to add more.</div>' : ''}
            <div class="sheet-section-footer">Log the glaze details for this step. You can add a result photo later after firing.</div></div>`;
      } else if (type === 'completion') {
        sections = `
          ${this.photoPickerHtml('stage', st.photo, 'Finished Photo', 'Capture the final result! This will become the display photo for this piece.')}
          <div class="sheet-section"><div class="sheet-section-title">Final Color</div><div class="ios-card ios-card-pad">${CommunityUI.colorPickerHtml(st.finalColor)}</div>
            <div class="sheet-section-footer">What color is the finished piece? This helps others find similar results.</div></div>
          ${apps.length ? `<div class="sheet-section"><div class="sheet-section-title">Glaze Notes</div><div class="ios-card">${apps.map(a => `
            <div class="ss-result-row"><span class="gz-card-sub"><strong>#${a.sequence} ${this.esc((glazesById[a.glaze_id] || {}).name || 'Unknown Glaze')}</strong> · ${this.esc(Data.appSummary(a))}</span>
            <input class="ios-input left" data-result="${a.id}" placeholder="How did this glaze turn out?" value="${this.esc(st.results[a.id])}"></div>`).join('')}</div>
            <div class="sheet-section-footer">Record how each glaze turned out after firing.</div></div>` : ''}`;
      } else if (type === 'sale') {
        sections = `<div class="sheet-section"><div class="sheet-section-title">Sale Info</div><div class="ios-card">
            <div class="ios-row"><span class="ios-unit">$</span><input class="ios-input left" id="as-price" inputmode="decimal" placeholder="Sale Price" value="${this.esc(st.salePrice)}"></div></div>
            <div class="sheet-section-footer">Record the sale price to track profit on this piece.</div></div>`;
      } else if (type !== 'archive') {
        sections = this.photoPickerHtml('stage', st.photo, 'Photo', 'Capture a photo of your piece at this stage.');
      }
      handle.el.querySelector('#as-root').innerHTML = `
        <div class="ss-header"><strong>${this.esc(project.name)}</strong><span class="ss-flow">${this.chipFor(libs.stages, current)} ${UI.icon('chevronRight', 14)} ${c ? this.chipFor(libs.stages, c.base_name) : ''}</span></div>
        <div class="sheet-section"><div class="sheet-section-title">Move to Stage</div><div class="ios-card">
          <div class="ios-row"><span class="ios-row-label">Move to</span><span class="ios-row-value"><button type="button" class="ios-picker" id="as-target"><span class="ios-picker-text">${this.esc(c ? c.display_name : '')}</span>${UI.icon('chevrons', 12)}</button></span></div></div></div>
        ${sections}
        <div class="sheet-section"><div class="sheet-section-title">Details</div><div class="ios-card">
          ${type !== 'kiln' ? `<div class="ios-row"><input class="ios-input left" id="as-loc" placeholder="Location…" value="${this.esc(st.location)}"></div>` : ''}
          <div class="ios-row"><input class="ios-input left" id="as-notes" placeholder="Notes…" value="${this.esc(st.notes)}"></div></div></div>`;
      bind();
    };
    const bind = () => {
      const r = handle.el.querySelector('#as-root');
      const $ = (id) => r.querySelector('#' + id);
      const tgt = $('as-target');
      tgt.onclick = () => UI.menu(tgt, [{ items: libs.visible.map(s => ({ label: s.display_name, selected: s.id === st.targetId, onSelect: () => { st.targetId = s.id; draw(); } })) }]);
      if ($('as-loc')) $('as-loc').oninput = (e) => { st.location = e.target.value; };
      $('as-notes').oninput = (e) => { st.notes = e.target.value; };
      if ($('as-kiln-info')) $('as-kiln-info').onclick = () => UI.alert({ title: 'Kiln Info', message: 'Selecting a kiln pre-fills the cone temperature and kiln type from your saved defaults. You can still override them for this specific firing.' });
      if ($('as-kiln')) $('as-kiln').onclick = () => UI.menu($('as-kiln'), [{ items: [
        { label: 'None', selected: !st.kiln, onSelect: () => { st.kiln = null; draw(); } },
        ...libs.kilns.map(k => ({ label: k.name, selected: st.kiln && st.kiln.id === k.id, onSelect: () => {
          st.kiln = k;
          st.firingCone = this.firingTypeFor(cfg()) === 'bisque' ? k.bisque_cone_temp : k.firing_cone_temp;
          st.kilnType = k.default_kiln_type || '';
          draw();
        } })),
      ] }]);
      if ($('as-kiln-new')) $('as-kiln-new').onclick = async () => { const k = await LibrarySheets.kiln(); if (k) { libs.kilns.push(k); st.kiln = k; draw(); } };
      if ($('as-cone')) $('as-cone').onclick = () => UI.menu($('as-cone'), [{ items: [{ label: 'Not set', selected: !st.firingCone, onSelect: () => { st.firingCone = ''; draw(); } },
        ...PP.CONES.map(c => ({ label: c, selected: c === st.firingCone, onSelect: () => { st.firingCone = c; draw(); } }))] }]);
      if ($('as-ktype')) $('as-ktype').onclick = () => UI.menu($('as-ktype'), [{ items: [{ label: 'Not set', selected: !st.kilnType, onSelect: () => { st.kilnType = ''; draw(); } },
        ...PP.KILN_TYPES.map(c => ({ label: c, selected: c === st.kilnType, onSelect: () => { st.kilnType = c; draw(); } }))] }]);
      if ($('as-kiln-name')) $('as-kiln-name').oninput = (e) => { st.kilnName = e.target.value; };
      if ($('as-backdate')) $('as-backdate').onchange = (e) => { st.backdate = e.target.checked; draw(); };
      if ($('as-placed')) $('as-placed').onchange = (e) => { st.placedAt = new Date(e.target.value); };
      if ($('as-price')) $('as-price').oninput = (e) => { st.salePrice = e.target.value; };
      this.bindShelf(r, st, draw);
      this.bindPhotoPicker(r, 'stage', (img) => { st.photo = img; draw(); });
      if (cfg() && cfg().stage_type === 'glazing') this.bindLayerForm(r, st.layer, libs.glazes, draw);
      r.querySelectorAll('[data-rm-layer]').forEach(b => { b.onclick = () => { st.pending.splice(+b.dataset.rmLayer, 1); draw(); }; });
      if ($('as-next-layer')) $('as-next-layer').onclick = () => { st.pending.push(st.layer); st.layer = this.layerDefaults(); draw(); };
      r.querySelectorAll('[data-color]').forEach(b => { b.onclick = () => { st.finalColor = st.finalColor === b.dataset.color ? null : b.dataset.color; draw(); }; });
      r.querySelectorAll('[data-result]').forEach(i => { i.oninput = () => { st.results[i.dataset.result] = i.value; }; });
    };

    handle = UI.sheet({
      title: 'Next Step', confirmLabel: 'Move', size: 'large', body: '<div id="as-root"></div>',
      onConfirm: async (h) => {
        h.setBusy(true);
        try {
          await this.saveAdvanceProject(project, cfg(), st, apps);
          onDone && onDone();
          return true;
        } catch (e) {
          App.showToast('Could not save: ' + e.message, 5000);
          h.setBusy(false);
          return false;
        }
      },
    });
    await draw();
  },

  localDT(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  kilnLocation(st) {
    const parts = [];
    if (st.kilnName.trim()) parts.push(st.kilnName.trim());
    if (st.shelf.trim()) parts.push('Shelf ' + st.shelf.trim());
    return parts.join(' · ');
  },

  async checkIn(name, cfg, st) {
    if (!Identity.isJoined) return;
    try {
      await StudioAPI.checkIn({ projectName: name, firingType: this.firingTypeFor(cfg), shelfId: st.shelfId, checkedInAt: st.backdate ? st.placedAt : new Date() });
    } catch (e) { console.warn('[Studio] check-in failed', e); }
  },

  async saveAdvanceProject(project, cfg, st, apps) {
    const type = cfg.stage_type;
    const kiln = type === 'kiln';
    await App.saveData('stage_entries', Records.stageEntry({
      project_id: project.id, stage: cfg.base_name,
      location: kiln ? (this.kilnLocation(st) || st.location) : st.location, notes: st.notes,
      firing_cone: kiln ? st.firingCone : '', kiln_type: kiln ? st.kilnType : '',
    }));
    if (kiln) await this.checkIn(project.name, cfg, st);
    const patch = {};
    if (st.photo && (kiln || type === 'generic' || type === 'glazing')) await this.savePhoto(st.photo, { project_id: project.id, category: 'Process' });
    if (type === 'glazing') {
      const layers = st.pending.slice();
      if (st.layer.glaze) layers.push(st.layer);
      let seq = apps.reduce((m, a) => Math.max(m, a.sequence || 0), 0);
      for (const L of layers) {
        const rec = this.layerRecord(L, { project_id: project.id }, ++seq);
        await App.saveData('glaze_applications', rec);
        if (L.image) await this.savePhoto(L.image, { project_id: project.id, glaze_application_id: rec.id, category: 'Glazed' });
      }
    }
    if (type === 'completion') {
      if (st.photo) {
        const ph = await this.savePhoto(st.photo, { project_id: project.id, category: 'Finished' });
        patch.display_photo_id = ph.id;
      }
      for (const a of apps) {
        const r = (st.results[a.id] || '').trim();
        if (r && r !== a.result) await App.saveData('glaze_applications', { ...Data.editable(a), result: r });
      }
      if (st.finalColor) patch.final_color = st.finalColor;
    }
    if (type === 'sale') {
      const price = parseFloat(st.salePrice);
      if (price > 0) patch.sale_price = price;
    }
    if (Object.keys(patch).length) await App.saveData('projects', { ...Data.editable(project), ...patch });
  },

  // ======================================================================
  // Add Glaze — project (AddGlazeApplicationSheet)
  // ======================================================================
  async addGlaze(project, onDone) {
    const libs = await this.loadLibs();
    const d = await Data.load(['stage_entries', 'glaze_applications']);
    const apps = d.glaze_applications.filter(a => a.project_id === project.id);
    const entries = d.stage_entries.filter(e => e.project_id === project.id);
    const startCount = apps.length;
    if (startCount >= PP.FREE_GLAZE_LAYER_LIMIT && !App.requirePro('Free accounts can add up to 2 glaze layers.', 'glaze_layers')) return;
    let L = this.layerDefaults();
    let added = 0;
    let lastName = '';
    let handle;
    let seq = apps.reduce((m, a) => Math.max(m, a.sequence || 0), 0);
    const draw = () => {
      const r = handle.el.querySelector('#ag-root');
      r.innerHTML = `
        ${lastName ? `<div class="ss-banner">${UI.icon('check', 14)}<span><strong>Added: ${this.esc(lastName)}</strong><br>Layer ${seq} saved. Add another layer below or tap Skip to finish.</span></div>` : ''}
        ${this.layerFormHtml(L, libs.glazes, { coneOf: project.cone_temp, mismatchLabel: (g, p) => `This glaze (${g}) doesn't match your project's cone (${p}).`, withResult: true, photoLabel: 'Result Photo' })}
        <div class="sheet-section-footer">You can add the result later after the piece comes out of the kiln.</div>`;
      this.bindLayerForm(r, L, libs.glazes, draw);
      handle.setConfirmEnabled(!!L.glaze);
      const nx = handle.el.querySelector('#ag-next');
      nx.disabled = !L.glaze;
      handle.setCancelLabel(added ? 'Skip' : 'Cancel');
    };
    const save = async () => {
      const rec = this.layerRecord(L, { project_id: project.id }, ++seq);
      rec.result = L.result.trim();
      await App.saveData('glaze_applications', rec);
      if (L.image) await this.savePhoto(L.image, { project_id: project.id, glaze_application_id: rec.id, category: 'Glazed' });
      const cur = Data.projectStage(entries) || 'Project';
      if (added === 0 && Library.sortIndex(libs.stages, cur) < Library.sortIndex(libs.stages, 'Glazing')) {
        await App.saveData('stage_entries', Records.stageEntry({ project_id: project.id, stage: 'Glazing' }));
      }
      added++;
      lastName = L.glaze.name;
    };
    handle = UI.sheet({
      title: 'Add Glaze', confirmLabel: 'Add', size: 'large', body: '<div id="ag-root"></div>',
      extraHeader: '<button type="button" class="sheet-btn" id="ag-next">Add &amp; Next</button>',
      onCancel: () => { if (added) onDone && onDone(); },
      onConfirm: async (h) => {
        h.setBusy(true);
        try { await save(); onDone && onDone(); return true; }
        catch (e) { App.showToast('Could not save: ' + e.message); h.setBusy(false); return false; }
      },
    });
    handle.el.querySelector('#ag-next').onclick = async () => {
      if (!L.glaze) return;
      try { await save(); } catch (e) { App.showToast('Could not save: ' + e.message); return; }
      if (!App.premium && startCount + added >= PP.FREE_GLAZE_LAYER_LIMIT) { handle.close(); onDone && onDone(); return; }
      L = this.layerDefaults();
      draw();
    };
    draw();
  },

  // ======================================================================
  // Edit Glaze (EditGlazeApplicationSheet)
  // ======================================================================
  async editGlaze(app, onDone) {
    const libs = await this.loadLibs();
    const photos = (await Data.load(['photos'])).photos.filter(p => p.glaze_application_id === app.id);
    const L = {
      glaze: libs.glazes.find(g => g.id === app.glaze_id) || null, location: app.glaze_location, method: app.method,
      dip: app.dip_time_seconds || 3, coats: app.coats || 1, notes: app.notes || '', result: app.result || '', image: null,
    };
    let handle;
    const draw = () => {
      const r = handle.el.querySelector('#eg-root');
      r.innerHTML = `
        ${this.layerFormHtml(L, libs.glazes, { withResult: true, withPhoto: false })}
        <div class="sheet-section" style="margin-top:14px"><div class="sheet-section-title">Result Photos</div>
          <div class="ios-card ios-card-pad">
            ${photos.length ? `<div class="gd-results">${photos.map(p => `<span class="gd-result"><span class="gd-result-img sm">${Images.tag('photo', p.id, p.thumbnail_path)}</span><button type="button" class="gd-result-x" data-rm="${p.id}" aria-label="Delete photo">${UI.icon('xCircle', 18)}</button></span>`).join('')}</div>` : ''}
          </div></div>
        ${this.photoPickerHtml('layer', L.image, 'New Photo', 'You can add or update the result after the piece comes out of the kiln.')}
        <div class="sheet-section"><div class="ios-card"><div class="ios-row"><button type="button" class="ios-link-btn st-danger" id="eg-delete">Delete Glaze Application</button></div></div>
          <div class="sheet-section-footer">This will permanently remove this glaze layer from the project.</div></div>`;
      Images.hydrate(r);
      this.bindLayerForm(r, L, libs.glazes, draw);
      r.querySelectorAll('[data-rm]').forEach(b => {
        b.onclick = async () => {
          await App.deleteData('photos', b.dataset.rm);
          photos.splice(photos.findIndex(p => p.id === b.dataset.rm), 1);
          draw();
        };
      });
      r.querySelector('#eg-delete').onclick = () => UI.alert({
        title: 'Delete Glaze Application?',
        message: 'This will permanently remove this glaze layer and any associated result photos. This cannot be undone.',
        buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
          for (const p of photos) await App.deleteData('photos', p.id);
          await App.deleteData('glaze_applications', app.id);
          handle.close();
          onDone && onDone();
        } }],
      });
      handle.setConfirmEnabled(!!L.glaze);
    };
    handle = UI.sheet({
      title: 'Edit Glaze', confirmLabel: 'Save', size: 'large', body: '<div id="eg-root"></div>',
      onConfirm: async (h) => {
        h.setBusy(true);
        try {
          await App.saveData('glaze_applications', {
            ...Data.editable(app), glaze_id: L.glaze ? L.glaze.id : null, glaze_location: L.location, method: L.method,
            dip_time_seconds: PP.TIMED_METHODS.includes(L.method) ? L.dip : 0,
            coats: PP.COATED_METHODS.includes(L.method) ? L.coats : 1, notes: L.notes, result: L.result.trim(),
          });
          if (L.image) await this.savePhoto(L.image, { project_id: app.project_id, collection_id: app.collection_id, glaze_application_id: app.id, category: 'Glazed' });
          onDone && onDone();
          return true;
        } catch (e) { App.showToast('Could not save: ' + e.message); h.setBusy(false); return false; }
      },
    });
    draw();
  },

  // ======================================================================
  // Add Stage (AddStageEntrySheet / AddCollectionStageSheet)
  // ======================================================================
  async addStage(link, onDone) {
    const libs = await this.loadLibs();
    const def = libs.visible.find(s => s.base_name === 'Project') || libs.visible[0];
    const today = new Date().toISOString().slice(0, 10);
    UI.sheet({
      title: 'Add Stage', confirmLabel: 'Add',
      body: `<div class="sheet-section"><div class="sheet-section-title">Stage</div><div class="ios-card">
          <div class="ios-row"><span class="ios-row-label">Stage</span><span class="ios-row-value"><select class="ios-select" id="st-stage">${libs.visible.map(s => `<option value="${this.esc(s.base_name)}" ${s === def ? 'selected' : ''}>${this.esc(s.display_name)}</option>`).join('')}</select></span></div>
          <div class="ios-row"><span class="ios-row-label">Date</span><span class="ios-row-value"><input type="date" class="ios-input" id="st-date" value="${today}"></span></div></div></div>
        <div class="sheet-section"><div class="sheet-section-title">Details</div><div class="ios-card">
          <div class="ios-row"><input class="ios-input left" id="st-loc" placeholder="Location"></div>
          <div class="ios-row"><input class="ios-input left" id="st-notes" placeholder="Notes"></div></div></div>`,
      onConfirm: async (h) => {
        const v = (id) => h.el.querySelector('#' + id).value;
        const date = v('st-date') ? new Date(v('st-date') + 'T12:00:00').toISOString() : new Date().toISOString();
        await App.saveData('stage_entries', Records.stageEntry({ ...link, stage: v('st-stage'), date, location: v('st-loc').trim(), notes: v('st-notes').trim() }));
        onDone && onDone();
      },
    });
  },

  // ======================================================================
  // Next Step — collection (AdvanceCollectionStageSheet)
  // ======================================================================
  async advanceCollection(col, onDone) {
    const libs = await this.loadLibs();
    const d = await Data.load(['stage_entries', 'collection_items', 'glaze_applications']);
    const entries = d.stage_entries.filter(e => e.collection_id === col.id);
    const items = d.collection_items.filter(i => i.collection_id === col.id).sort((a, b) => a.item_index - b.item_index);
    const fallback = Data.projectStage(entries) || 'Project';
    const stageOf = (i) => i.stage || fallback;
    const lowest = items.length ? items.map(stageOf).sort((a, b) => Library.sortIndex(libs.stages, a) - Library.sortIndex(libs.stages, b))[0] : fallback;
    const target = Data.nextStage(libs.stages, lowest) || libs.visible[0];
    const mixed = new Set(items.map(stageOf)).size > 1;
    const st = {
      targetId: target && target.id, applyAll: !mixed, selected: new Set(), kilnName: '', shelf: '', shelfId: null, shelves: null,
      backdate: false, placedAt: new Date(), photo: null, location: '', notes: '', layer: this.layerDefaults(),
      samePrice: true, price: '', prices: {},
    };
    let handle;
    const cfg = () => libs.stages.find(s => s.id === st.targetId) || target;
    const eligible = () => items.filter(i => Library.sortIndex(libs.stages, stageOf(i)) < cfg().sort_order);
    const affected = () => st.applyAll ? eligible() : eligible().filter(i => st.selected.has(i.id));
    if (mixed) eligible().forEach(i => st.selected.add(i.id));

    const draw = async () => {
      const c = cfg();
      const type = c.stage_type;
      const el = eligible();
      const aff = affected();
      let sections = '';
      if (type === 'kiln') {
        sections = `<div class="sheet-section"><div class="sheet-section-title">Kiln Info</div><div class="ios-card">
            <div class="ios-row"><input class="ios-input left" id="ac-kiln-name" placeholder="Kiln name…" value="${this.esc(st.kilnName)}"></div>
            ${await this.shelfHtml(st)}
            ${Identity.isJoined ? `<div class="ios-row"><span style="flex:1">Backdate placement</span>${UI.toggle('ac-backdate', st.backdate)}</div>
              ${st.backdate ? `<div class="ios-row"><span class="ios-row-label">Placed on shelf</span><span class="ios-row-value"><input type="datetime-local" class="ios-input" id="ac-placed" value="${this.localDT(st.placedAt)}" max="${this.localDT(new Date())}"></span></div>` : ''}` : ''}
          </div></div>${this.photoPickerHtml('stage', st.photo, 'Placement Photo')}`;
      } else if (type === 'glazing') {
        sections = `<div class="sheet-section"><div class="sheet-section-title">Glaze Application</div>
          ${this.layerFormHtml(st.layer, libs.glazes, { coneOf: col.cone_temp, mismatchLabel: (g, p) => `Glaze (${g}) doesn't match collection (${p}).` })}</div>`;
      } else if (type === 'completion') {
        sections = this.photoPickerHtml('stage', st.photo, 'Finished Photo');
      } else if (type === 'sale') {
        const total = st.samePrice ? (parseFloat(st.price) || 0) * aff.length : aff.reduce((s, i) => s + (parseFloat(st.prices[i.id]) || 0), 0);
        sections = `<div class="sheet-section"><div class="sheet-section-title">Sale Info</div><div class="ios-card">
            <div class="ios-row"><span style="flex:1">Same Price for All</span>${UI.toggle('ac-same', st.samePrice)}</div>
            ${st.samePrice ? `<div class="ios-row"><span class="ios-unit">$</span><input class="ios-input left" id="ac-price" inputmode="decimal" placeholder="Price per piece" value="${this.esc(st.price)}"></div>`
              : aff.map(i => `<div class="ios-row"><span class="ios-row-label">Item ${i.item_index + 1}</span><span class="ios-unit">$</span><input class="ios-input left" data-price="${i.id}" inputmode="decimal" placeholder="0.00" value="${this.esc(st.prices[i.id] || '')}"></div>`).join('')}
            <div class="ios-row"><span style="flex:1">Total (${aff.length} items)</span><strong>$${total.toFixed(2)}</strong></div>
          </div><div class="sheet-section-footer">Record the sale price for each piece.</div></div>`;
      } else if (type !== 'archive') {
        sections = this.photoPickerHtml('stage', st.photo, 'Photo', 'Capture a photo of your pieces at this stage.');
      }
      handle.el.querySelector('#ac-root').innerHTML = `
        <div class="ss-header"><strong>${this.esc(col.name)}</strong><span class="ss-flow">${this.chipFor(libs.stages, lowest)} ${UI.icon('chevronRight', 14)} ${this.chipFor(libs.stages, c.base_name)}</span>
          <span class="ios-caption">${aff.length} of ${col.quantity} items</span></div>
        <div class="sheet-section"><div class="sheet-section-title">Move to Stage</div><div class="ios-card">
          <div class="ios-row"><span class="ios-row-label">Move to</span><span class="ios-row-value"><button type="button" class="ios-picker" id="ac-target"><span class="ios-picker-text">${this.esc(c.display_name)}</span>${UI.icon('chevrons', 12)}</button></span></div></div></div>
        <div class="sheet-section"><div class="sheet-section-title">Items to Move</div><div class="ios-card">
          <div class="ios-row"><span style="flex:1">Apply to All Eligible</span>${UI.toggle('ac-all', st.applyAll)}</div>
          ${st.applyAll ? (el.length < items.length ? `<div class="ios-row"><span class="ios-caption">${el.length} of ${col.quantity} items will be moved (others are already at or past ${this.esc(c.display_name)})</span></div>` : '')
            : items.map(i => {
              const ok = el.includes(i);
              return `<label class="ios-row ${ok ? '' : 'is-dim'}"><input type="checkbox" data-item="${i.id}" ${st.selected.has(i.id) && ok ? 'checked' : ''} ${ok ? '' : 'disabled'}>
                <span style="flex:1">Item ${i.item_index + 1}${ok ? '' : ' · already there'}</span>${this.chipFor(libs.stages, stageOf(i))}</label>`;
            }).join('')}
        </div>${!st.applyAll ? `<div class="sheet-section-footer">Only items behind ${this.esc(c.display_name)} can be selected.</div>` : ''}</div>
        ${sections}
        <div class="sheet-section"><div class="sheet-section-title">Details</div><div class="ios-card">
          ${type !== 'kiln' ? `<div class="ios-row"><input class="ios-input left" id="ac-loc" placeholder="Location…" value="${this.esc(st.location)}"></div>` : ''}
          <div class="ios-row"><input class="ios-input left" id="ac-notes" placeholder="Notes…" value="${this.esc(st.notes)}"></div></div></div>`;
      handle.setConfirmEnabled(aff.length > 0);
      const r = handle.el.querySelector('#ac-root');
      const $ = (id) => r.querySelector('#' + id);
      $('ac-target').onclick = () => UI.menu($('ac-target'), [{ items: libs.visible.map(s => ({ label: s.display_name, selected: s.id === st.targetId, onSelect: () => { st.targetId = s.id; draw(); } })) }]);
      $('ac-all').onchange = (e) => { st.applyAll = e.target.checked; draw(); };
      r.querySelectorAll('[data-item]').forEach(cb => { cb.onchange = () => { if (cb.checked) st.selected.add(cb.dataset.item); else st.selected.delete(cb.dataset.item); draw(); }; });
      if ($('ac-loc')) $('ac-loc').oninput = (e) => { st.location = e.target.value; };
      $('ac-notes').oninput = (e) => { st.notes = e.target.value; };
      if ($('ac-kiln-name')) $('ac-kiln-name').oninput = (e) => { st.kilnName = e.target.value; };
      if ($('ac-backdate')) $('ac-backdate').onchange = (e) => { st.backdate = e.target.checked; draw(); };
      if ($('ac-placed')) $('ac-placed').onchange = (e) => { st.placedAt = new Date(e.target.value); };
      if ($('ac-same')) $('ac-same').onchange = (e) => { st.samePrice = e.target.checked; draw(); };
      if ($('ac-price')) $('ac-price').onchange = (e) => { st.price = e.target.value; draw(); };
      r.querySelectorAll('[data-price]').forEach(i => { i.onchange = () => { st.prices[i.dataset.price] = i.value; draw(); }; });
      this.bindShelf(r, st, draw);
      this.bindPhotoPicker(r, 'stage', (img) => { st.photo = img; draw(); });
      if (type === 'glazing') this.bindLayerForm(r, st.layer, libs.glazes, draw);
    };

    handle = UI.sheet({
      title: 'Next Step', confirmLabel: 'Move', size: 'large', body: '<div id="ac-root"></div>',
      onConfirm: async (h) => {
        h.setBusy(true);
        try {
          const c = cfg();
          const aff = affected();
          const kiln = c.stage_type === 'kiln';
          await App.saveData('stage_entries', Records.stageEntry({
            collection_id: col.id, stage: c.base_name, location: kiln ? (this.kilnLocation(st) || st.location) : st.location, notes: st.notes,
          }));
          if (kiln) await this.checkIn(col.name, c, st);
          const moving = new Set(aff.map(i => i.id));
          for (const i of items) {
            const patch = {};
            if (moving.has(i.id)) patch.stage = c.base_name;
            else if (!i.stage) patch.stage = fallback;
            if (c.stage_type === 'sale' && moving.has(i.id)) {
              const p = parseFloat(st.samePrice ? st.price : st.prices[i.id]);
              if (p > 0) patch.sale_price = p;
            }
            if (Object.keys(patch).length) await App.saveData('collection_items', { ...Data.editable(i), ...patch });
          }
          if (st.photo) await this.savePhoto(st.photo, { collection_id: col.id, category: c.stage_type === 'completion' ? 'Finished' : 'Process' });
          if (c.stage_type === 'glazing' && st.layer.glaze) {
            const colApps = d.glaze_applications.filter(a => a.collection_id === col.id);
            if (st.applyAll || aff.length === items.length) {
              const seq = colApps.filter(a => !a.collection_item_id).reduce((m, a) => Math.max(m, a.sequence || 0), 0) + 1;
              const rec = this.layerRecord(st.layer, { collection_id: col.id }, seq);
              await App.saveData('glaze_applications', rec);
              if (st.layer.image) await this.savePhoto(st.layer.image, { collection_id: col.id, glaze_application_id: rec.id, category: 'Glazed' });
            } else {
              for (const i of aff) {
                const seq = colApps.filter(a => a.collection_item_id === i.id).reduce((m, a) => Math.max(m, a.sequence || 0), 0) + 1;
                await App.saveData('glaze_applications', this.layerRecord(st.layer, { collection_item_id: i.id }, seq));
              }
            }
          }
          onDone && onDone();
          return true;
        } catch (e) { App.showToast('Could not save: ' + e.message, 5000); h.setBusy(false); return false; }
      },
    });
    await draw();
  },

  // ======================================================================
  // Add Glaze — collection / single item (AddCollectionGlazeSheet / AddCollectionItemGlazeSheet)
  // ======================================================================
  async addCollectionGlaze(col, { item = null } = {}, onDone) {
    const libs = await this.loadLibs();
    const d = await Data.load(['stage_entries', 'collection_items', 'glaze_applications']);
    const items = d.collection_items.filter(i => i.collection_id === col.id).sort((a, b) => a.item_index - b.item_index);
    const apps = d.glaze_applications.filter(a => a.collection_id === col.id);
    const entries = d.stage_entries.filter(e => e.collection_id === col.id);
    // Same counts as iOS: the whole collection counts its own layers plus every item's layers; one item
    // counts its own layers, or the collection's shared layers if it has none. Item layers are saved with
    // only collection_item_id, so they're matched through the collection's items.
    const itemIds = new Set(items.map(i => i.id));
    const itemApps = d.glaze_applications.filter(a => a.collection_item_id && itemIds.has(a.collection_item_id));
    const sharedApps = apps.filter(a => !a.collection_item_id);
    const count = item
      ? (itemApps.filter(a => a.collection_item_id === item.id).length || sharedApps.length)
      : sharedApps.length + itemApps.length;
    if (count >= PP.FREE_GLAZE_LAYER_LIMIT && !App.requirePro('Free accounts can add up to 2 glaze layers.', 'glaze_layers')) return;
    const L = this.layerDefaults();
    const st = { all: items.length <= 1, selected: new Set() };
    let handle;
    const draw = () => {
      const r = handle.el.querySelector('#cg-root');
      r.innerHTML = `
        ${item ? `<div class="ss-banner">${UI.icon('info', 14)}<span>This glaze will be added to Item ${item.item_index + 1} only, not the whole collection.</span></div>` : `
        <div class="sheet-section"><div class="sheet-section-title">Apply To</div><div class="ios-card">
          <div class="ios-row"><span style="flex:1">Apply to All Items</span>${UI.toggle('cg-all', st.all)}</div>
          ${st.all ? '' : items.map(i => `<label class="ios-row"><input type="checkbox" data-item="${i.id}" ${st.selected.has(i.id) ? 'checked' : ''}><span style="flex:1">Item ${i.item_index + 1}</span></label>`).join('')}
        </div><div class="sheet-section-footer">${st.all ? 'Glaze will be added to the entire collection.' : 'Glaze will be added to selected items only.'}</div></div>`}
        ${this.layerFormHtml(L, libs.glazes, { coneOf: col.cone_temp, mismatchLabel: (g, p) => `Glaze (${g}) doesn't match collection (${p}).`, withResult: true, photoLabel: 'Result (after firing)' })}
        <div class="sheet-section-footer">Optional — you can add or update the result later by tapping the glaze card.</div>`;
      this.bindLayerForm(r, L, libs.glazes, draw);
      const all = r.querySelector('#cg-all');
      if (all) all.onchange = () => { st.all = all.checked; draw(); };
      r.querySelectorAll('[data-item]').forEach(cb => { cb.onchange = () => { if (cb.checked) st.selected.add(cb.dataset.item); else st.selected.delete(cb.dataset.item); draw(); }; });
      handle.setConfirmEnabled(!!L.glaze && (item || st.all || st.selected.size > 0));
    };
    handle = UI.sheet({
      title: item ? `Item ${item.item_index + 1} Glaze` : 'Add Glaze', confirmLabel: 'Add', size: 'large', body: '<div id="cg-root"></div>',
      onConfirm: async (h) => {
        h.setBusy(true);
        try {
          const glazingIdx = Library.sortIndex(libs.stages, 'Glazing');
          const fallback = Data.projectStage(entries) || 'Project';
          const targets = item ? [item] : (st.all ? [] : items.filter(i => st.selected.has(i.id)));
          const saveOne = async (link, seq) => {
            const rec = this.layerRecord(L, link, seq);
            rec.result = L.result.trim();
            await App.saveData('glaze_applications', rec);
            if (L.image) await this.savePhoto(L.image, { collection_id: col.id, glaze_application_id: rec.id, category: 'Glazed' });
          };
          if (!targets.length) {
            await saveOne({ collection_id: col.id }, apps.filter(a => !a.collection_item_id).reduce((m, a) => Math.max(m, a.sequence || 0), 0) + 1);
          } else {
            for (const i of targets) await saveOne({ collection_item_id: i.id }, apps.filter(a => a.collection_item_id === i.id).reduce((m, a) => Math.max(m, a.sequence || 0), 0) + 1);
          }
          const bump = targets.length ? targets : items;
          for (const i of bump) {
            if (Library.sortIndex(libs.stages, i.stage || fallback) < glazingIdx) await App.saveData('collection_items', { ...Data.editable(i), stage: 'Glazing' });
          }
          if (!item && Library.sortIndex(libs.stages, fallback) < glazingIdx) await App.saveData('stage_entries', Records.stageEntry({ collection_id: col.id, stage: 'Glazing' }));
          onDone && onDone();
          return true;
        } catch (e) { App.showToast('Could not save: ' + e.message); h.setBusy(false); return false; }
      },
    });
    draw();
  },
};

window.StageSheets = StageSheets;
