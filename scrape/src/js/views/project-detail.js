// Project detail — web port of ProjectDetailView.swift.
const ProjectDetailView = {
  el: () => document.getElementById('view-project-detail'),
  S: null,

  async render(id) {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    await this.load(id);
    if (!this.p) {
      el.innerHTML = '<div class="empty-state"><div class="empty-state-title">Project not found</div></div>';
      return;
    }
    if (!this.S || this.S.id !== id) this.S = { id, editing: false, page: 0 };
    this.draw();
  },

  async load(id) {
    const [ctx, stages, clays, kilns, costs] = await Promise.all([
      Data.glazeContext(), Library.stages(), Library.clays().catch(() => []), Library.kilns().catch(() => []),
      App.getData('material_costs').catch(() => []),
    ]);
    Object.assign(this, { ctx, stages, clays, kilns, costs });
    this.p = ctx.projectsById[id] || null;
    if (this.p) this.draft = { ...this.p };
  },

  async refresh() {
    await this.load(this.S.id);
    if (!this.p) { Router.navigate('#projects'); return; }
    this.draw();
  },

  cleanup() { UI.closeMenu(); },

  photos() { return (this.ctx.photosByProject[this.p.id] || []).slice().sort((a, b) => Data.time(a) - Data.time(b)); },
  entries() { return (this.ctx.stagesByProject[this.p.id] || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)); },
  apps() { return (this.ctx.appsByProject[this.p.id] || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0)); },
  clay() { return this.clays.find(c => c.name === this.draft.clay_body) || null; },
  kiln() { return this.kilns.find(k => k.name === this.draft.studio_name) || null; },

  photoUrl(ph) { const p = ph.image_path || ph.thumbnail_path; return p ? Images.publicUrl(p) : null; },

  weightText(p) {
    if ((p.weight_unit || 'lb') === 'kg') return p.weight_kg > 0 ? `${p.weight_kg} kg` : '';
    if (!p.weight_pounds && !p.weight_ounces) return '';
    return `${p.weight_pounds || 0} lb ${p.weight_ounces || 0} oz`;
  },
  dimsText(p) {
    const v = [p.dim_length, p.dim_width, p.dim_height];
    if (!v.some(x => x > 0)) return '';
    return `${v.map(x => x || 0).join(' × ')} ${p.dim_unit || 'in'}`;
  },
  totalOz(p) {
    if ((p.weight_unit || 'lb') === 'kg') return (p.weight_kg || 0) * 35.274;
    return (p.weight_pounds || 0) * 16 + (p.weight_ounces || 0);
  },
  estCost(p) {
    const c = this.costs.find(m => m.category === 'Clay' && m.material_name === p.clay_body);
    if (!c) return 0;
    const lbs = this.totalOz(p) / 16;
    return c.unit === 'kg' ? c.cost_per_unit * lbs * 0.453592 : c.cost_per_unit * lbs;
  },

  draw() {
    const el = this.el();
    const p = this.draft;
    const e = this.S.editing;
    const current = Data.projectStage(this.entries());
    el.innerHTML = `
      <div class="detail-header">
        <button class="btn-back" id="pd-back">&larr; My Pieces</button>
        <span class="detail-header-actions">
          <button class="btn btn-secondary btn-sm" id="pd-share" aria-haspopup="menu">Share</button>
          <button class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="pd-edit">${e ? 'Done' : 'Edit'}</button>
        </span>
      </div>
      <div class="pd">
        ${this.heroHtml()}
        <div class="pd-title-row">
          ${e ? `<input class="field-input pd-name-input" id="pd-name" placeholder="Piece Name" value="${UI.escape(p.name)}">` : `<h1 class="pd-title">${UI.escape(p.name || 'Untitled')}</h1>`}
          <div class="pd-date">${new Date(p.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })}</div>
        </div>
        <div class="pd-stage-row">${Data.stageChip(this.stages, current)}
          <span class="cm-spacer"></span>
          <button type="button" class="btn btn-primary btn-sm" id="pd-next">Next Step ${UI.icon('chevronRight', 12)}</button>
        </div>
        ${this.aboutHtml()}
        ${this.timelineHtml()}
        ${this.firingHtml()}
        ${this.glazesHtml()}
        <section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">NOTES</span></div>
          ${e ? `<textarea class="ios-textarea" id="pd-notes" style="min-height:100px">${UI.escape(p.notes)}</textarea>`
            : `<p class="gd-notes ${p.notes ? '' : 'muted'}">${UI.escape(p.notes || 'Tap Edit to add notes…')}</p>`}
        </section>
        ${this.galleryHtml()}
        ${e ? '<button type="button" class="btn btn-full pd-delete" id="pd-delete">Delete Project</button>' : ''}
      </div>`;
    Images.hydrate(el);
    this.bind();
  },

  heroHtml() {
    const photos = this.photos();
    const e = this.S.editing;
    if (!photos.length) {
      return `<div class="pd-hero pd-hero-empty">${UI.icon('camera', 34)}
        <div class="photo-area-actions"><button type="button" data-addphoto="lib">${UI.icon('photo', 16)}<span>Library</span></button><button type="button" data-addphoto="cam">${UI.icon('camera', 16)}<span>Camera</span></button></div></div>`;
    }
    return `<div class="pd-hero">
      <div class="cmd-track" id="pd-track">${photos.map((ph, i) => `<button type="button" class="cmd-slide" data-i="${i}" aria-label="Open photo ${i + 1}">${Images.tag('photo', ph.id, ph.image_path || ph.thumbnail_path, { size: ph.image_path ? 'full' : 'thumb' })}</button>`).join('')}</div>
      ${photos.length > 1 ? `<span class="pd-counter" id="pd-counter">1/${photos.length}</span>
        <button type="button" class="cmd-arrow prev" aria-label="Previous photo">${UI.icon('chevronRight', 18)}</button>
        <button type="button" class="cmd-arrow next" aria-label="Next photo">${UI.icon('chevronRight', 18)}</button>
        <div class="cmd-dots">${photos.map((_, i) => `<span class="cmd-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
      ${e ? `<button type="button" class="photo-change" id="pd-addphoto" aria-label="Add photo">${UI.icon('plus', 18)}</button>
        <button type="button" class="photo-crop" id="pd-crop" aria-label="Reposition photo">${UI.icon('crop', 16)}</button>` : ''}
    </div>`;
  },

  row(label, value, cls = '') {
    if (!value) return '';
    return `<div class="pd-row ${cls}"><span class="pd-row-k">${label}</span><span class="pd-row-v">${value}</span></div>`;
  },

  aboutHtml() {
    const p = this.draft;
    const e = this.S.editing;
    const clay = this.clay();
    const kiln = this.kiln();
    const shrink = clay ? Library.shrinkagePercent(clay) : 0;
    let fired = '';
    if (shrink > 0 && [p.dim_length, p.dim_width, p.dim_height].some(x => x > 0)) {
      const f = 1 - shrink / 100;
      const parts = [p.dim_length, p.dim_width, p.dim_height].map(v => Math.round((v || 0) * f * 10) / 10).filter(v => v > 0);
      fired = `<div class="fired-estimate pd-fired">${UI.icon('flame', 12)}<span>Est. fired: ${parts.join(' × ')} ${p.dim_unit || 'in'}</span><span class="muted">(${Math.round(shrink)}%)</span></div>`;
    }
    const cost = this.estCost(p);
    const profit = p.sale_price && cost ? p.sale_price - cost : null;
    if (!e) {
      const kilnHtml = p.studio_name ? `<details class="pd-kiln"><summary><span class="pd-row-k">KILN</span><span class="pd-row-v">${UI.escape(p.studio_name)}</span></summary>
          ${kiln ? `<div class="pd-row"><span class="pd-row-k">Bisque Cone</span><span class="pd-row-v">${UI.escape(kiln.bisque_cone_temp)}</span></div>
          <div class="pd-row"><span class="pd-row-k">Firing Cone</span><span class="pd-row-v">${UI.escape(kiln.firing_cone_temp)}</span></div>
          <div class="pd-row"><span class="pd-row-k">Firing Type</span><span class="pd-row-v">${UI.escape(kiln.firing_type)}</span></div>
          <div class="pd-row"><span class="pd-row-k">Kiln Type</span><span class="pd-row-v">${UI.escape(kiln.default_kiln_type)}</span></div>`
            : (p.cone_temp ? `<div class="pd-row"><span class="pd-row-k">Cone</span><span class="pd-row-v">${UI.escape(p.cone_temp)}</span></div>` : '')}
        </details>` : this.row('CONE', UI.escape(p.cone_temp));
      return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">ABOUT</span></div><div class="pd-card">
        ${this.row('FORM', UI.escape(p.form) || '—')}
        ${this.row('CLAY BODY', `${UI.escape(p.clay_body || '—')}${clay && clay.brand ? ` <span class="muted">${UI.escape(clay.brand)}</span>` : ''}`)}
        ${this.row('METHOD', UI.escape(p.forming_method) || '—')}
        ${this.row('LOCATION', UI.escape(p.location) || '—')}
        ${this.row('WET WEIGHT', UI.escape(this.weightText(p)) || '—')}
        ${this.row('DIMENSIONS', UI.escape(this.dimsText(p)) || '—')}
        ${fired}
        ${kilnHtml}
        ${this.row('CUSTOMER', UI.escape(p.customer_tag))}
        ${this.row('ORDER #', UI.escape(p.order_number))}
        ${cost > 0 ? this.row('EST. COST', `$${cost.toFixed(2)}`, 'terracotta') : ''}
        ${p.sale_price > 0 ? this.row('SALE PRICE', `$${Number(p.sale_price).toFixed(2)}`, 'sage') : ''}
        ${profit !== null ? this.row('PROFIT', `$${profit.toFixed(2)}`, profit >= 0 ? 'sage' : 'danger') : ''}
      </div></section>`;
    }
    const lb = (p.weight_unit || 'lb') === 'lb';
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">ABOUT</span></div>
      <div class="ios-card">
        <div class="ios-row"><label class="ios-row-label" for="pd-form">Form</label><span class="ios-row-value"><input class="ios-input" id="pd-form" placeholder="Bowl, Vase…" value="${UI.escape(p.form)}"></span></div>
        <div class="ios-row"><span class="ios-row-label">Clay Body</span><span class="ios-row-value">
          ${this.clays.length ? `<button type="button" class="ios-picker ${clay ? 'is-value-dark' : 'is-placeholder'}" id="pd-clay"><span class="ios-picker-text">${UI.escape(p.clay_body || 'Select…')}</span>${UI.icon('chevrons', 11)}</button>`
            : `<input class="ios-input" id="pd-clay-text" placeholder="Stoneware…" value="${UI.escape(p.clay_body)}">`}
          <button type="button" class="ios-icon-btn" id="pd-clay-new" aria-label="New clay">${UI.icon('plusCircle', 22)}</button></span></div>
        <div class="ios-row"><span class="ios-row-label">Method</span><span class="ios-row-value"><button type="button" class="ios-picker" id="pd-method"><span class="ios-picker-text">${UI.escape(p.forming_method)}</span>${UI.icon('chevrons', 11)}</button></span></div>
        <div class="ios-row"><label class="ios-row-label" for="pd-loc">Location</label><span class="ios-row-value"><input class="ios-input" id="pd-loc" placeholder="Studio, shelf…" value="${UI.escape(p.location)}"></span></div>
        <div class="ios-row ios-row-header"><span>Wet Weight</span>${UI.segmented('pd-wunit', ['lb', 'kg'], p.weight_unit || 'lb')}</div>
        <div class="ios-row"><span class="ios-row-value">${lb
          ? `<input class="ios-input num" id="pd-lb" inputmode="numeric" placeholder="0" value="${UI.fmtNum(p.weight_pounds)}" aria-label="Pounds"><span class="ios-unit">lb</span><span class="ios-vsep"></span><input class="ios-input num" id="pd-oz" inputmode="numeric" placeholder="0" value="${UI.fmtNum(p.weight_ounces)}" aria-label="Ounces"><span class="ios-unit">oz</span>`
          : `<input class="ios-input num" id="pd-kg" inputmode="decimal" placeholder="0" value="${UI.fmtNum(p.weight_kg)}" aria-label="Kilograms"><span class="ios-unit">kg</span>`}</span></div>
        <div class="ios-row ios-row-header"><span>Dimensions</span>${UI.segmented('pd-dunit', ['in', 'cm'], p.dim_unit || 'in')}</div>
        <div class="ios-row"><span class="ios-row-value pf-dims-row">
          <span class="ios-unit">L</span><input class="ios-input num" id="pd-l" inputmode="decimal" placeholder="0" value="${UI.fmtNum(p.dim_length)}" aria-label="Length"><span class="ios-vsep"></span>
          <span class="ios-unit">W</span><input class="ios-input num" id="pd-w" inputmode="decimal" placeholder="0" value="${UI.fmtNum(p.dim_width)}" aria-label="Width"><span class="ios-vsep"></span>
          <span class="ios-unit">H</span><input class="ios-input num" id="pd-h" inputmode="decimal" placeholder="0" value="${UI.fmtNum(p.dim_height)}" aria-label="Height"></span></div>
        ${fired}
        <div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value">
          ${this.kilns.length ? `<button type="button" class="ios-picker" id="pd-kiln"><span class="ios-picker-text">${UI.escape(this.kiln() ? `${p.studio_name} · ${p.cone_temp}` : (p.studio_name || 'None'))}</span>${UI.icon('chevrons', 11)}</button>`
            : `<input class="ios-input" id="pd-kiln-text" placeholder="Kiln name…" value="${UI.escape(p.studio_name)}">`}</span></div>
        ${p.customer_tag ? `<div class="ios-row"><span class="ios-row-label">Customer</span><span class="ios-row-value">${UI.escape(p.customer_tag)}</span></div>` : ''}
        ${p.order_number ? `<div class="ios-row"><span class="ios-row-label">Order #</span><span class="ios-row-value">${UI.escape(p.order_number)}</span></div>` : ''}
      </div></section>`;
  },

  timelineHtml() {
    const entries = this.entries();
    const e = this.S.editing;
    const oldest = entries[entries.length - 1];
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">TIMELINE</span><span class="cm-spacer"></span>
        <button type="button" class="ios-icon-btn" id="pd-add-stage" aria-label="Add stage">${UI.icon('plusCircle', 22)}</button></div>
      ${entries.length ? `<ol class="rail">${entries.map((en, i) => {
        const cfg = Data.stageConfig(this.stages, en.stage);
        const color = i === 0 ? (PP.STAGE_COLOR_VAR[cfg.color_category] || 'var(--cobalt)') : 'var(--fill-strong)';
        return `<li class="rail-item">
          <span class="rail-dot" style="background:${color}"></span>
          <div class="rail-body">
            <div class="rail-head"><span class="rail-name ${i === 0 ? 'is-current' : ''}">${UI.escape(cfg.display_name || en.stage)}</span>
              ${e ? `<input type="date" class="ios-input rail-date-input" data-en-date="${en.id}" value="${(en.date || '').slice(0, 10)}">` : `<span class="rail-date">${new Date(en.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>`}
              ${e && en !== oldest ? `<button type="button" class="ios-icon-btn st-danger" data-en-rm="${en.id}" aria-label="Remove stage">${UI.icon('trash', 16)}</button>` : ''}</div>
            ${e ? `<input class="ios-input left" data-en-loc="${en.id}" placeholder="Location…" value="${UI.escape(en.location)}"><input class="ios-input left" data-en-notes="${en.id}" placeholder="Notes…" value="${UI.escape(en.notes)}">`
              : `${en.location ? `<div class="rail-meta">${UI.escape(en.location)}</div>` : ''}${en.notes ? `<div class="rail-meta">${UI.escape(en.notes)}</div>` : ''}`}
          </div></li>`;
      }).join('')}</ol>` : '<div class="ios-caption">No stages recorded yet</div>'}
    </section>`;
  },

  firingHtml() {
    const kilnEntries = this.entries().filter(en => /bisque|firing|kiln/i.test(en.stage) && (en.firing_cone || en.kiln_type));
    if (!kilnEntries.length) return '';
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">FIRING INFO</span></div>
      <div class="pd-firing">${kilnEntries.map(en => `<div class="pd-card pd-fire-card"><strong>${UI.escape(Data.stageConfig(this.stages, en.stage).display_name)}</strong>
        ${en.firing_cone ? `<span>${UI.icon('flame', 12)} ${UI.escape(en.firing_cone)}</span>` : ''}
        ${en.kiln_type ? `<span>${UI.escape(en.kiln_type)}</span>` : ''}
        ${en.location ? `<span class="muted">${UI.escape(en.location)}</span>` : ''}</div>`).join('')}</div></section>`;
  },

  glazeCard(a) {
    const g = this.ctx.glazesById[a.glaze_id];
    const photos = this.ctx.photosByApp[a.id] || [];
    return `<button type="button" class="ga-card" data-app="${a.id}">
      <div class="ga-head"><span class="ga-seq">#${a.sequence}</span>
        <span class="ga-name"><strong>${UI.escape(g ? g.name : 'Unknown Glaze')}</strong>${g && g.brand ? `<span>${UI.escape(g.brand)}</span>` : ''}</span>
        <span class="ga-date">${new Date(a.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
      <div class="ga-summary">${UI.escape(Data.appSummary(a))}</div>
      ${a.notes ? `<div class="ga-notes">${UI.escape(a.notes)}</div>` : ''}
      ${a.result ? `<div class="ga-result">&#9733; ${UI.escape(a.result)}</div>` : ''}
      ${photos.length ? `<div class="gd-results">${photos.map(ph => `<span class="gd-result-img sm">${Images.tag('photo', ph.id, ph.thumbnail_path)}</span>`).join('')}</div>` : ''}
    </button>`;
  },

  glazesHtml() {
    const apps = this.apps();
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">GLAZES</span><span class="cm-spacer"></span>
        <button type="button" class="ios-icon-btn" id="pd-add-glaze" aria-label="Add glaze">${UI.icon('plusCircle', 22)}</button></div>
      ${apps.length ? `<div class="ga-list">${apps.map(a => this.glazeCard(a)).join('')}</div>` : '<div class="ios-caption">No glazes applied yet</div>'}
    </section>`;
  },

  galleryHtml() {
    const photos = this.photos().slice().reverse();
    const e = this.S.editing;
    if (photos.length <= 1 && !e) return '';
    const display = Data.displayPhoto(this.draft, photos);
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">PHOTOS</span><span class="cm-spacer"></span>
        ${e ? `<button type="button" class="ios-icon-btn" id="pd-gallery-add" aria-label="Add photo">${UI.icon('plusCircle', 22)}</button>` : ''}</div>
      ${e ? '<div class="ios-caption">Tap a photo to set it as the display picture.</div>' : ''}
      <div class="pd-gallery">${photos.map(ph => `<button type="button" class="pd-gthumb ${e && display && display.id === ph.id && this.draft.display_photo_id ? 'is-display' : ''}" data-gphoto="${ph.id}">${Images.tag('photo', ph.id, ph.thumbnail_path)}${e && this.draft.display_photo_id === ph.id ? '<span class="pd-star">&#9733;</span>' : ''}</button>`).join('')}</div>
    </section>`;
  },

  collectEdits() {
    const el = this.el();
    const d = this.draft;
    const v = (id) => el.querySelector('#' + id);
    const num = (id, int) => { const i = v(id); if (!i) return undefined; const n = UI.num(i.value); return n === null ? 0 : (int ? Math.trunc(n) : n); };
    if (v('pd-name')) d.name = v('pd-name').value.trim() || d.name;
    if (v('pd-form')) d.form = v('pd-form').value;
    if (v('pd-clay-text')) d.clay_body = v('pd-clay-text').value;
    if (v('pd-loc')) d.location = v('pd-loc').value;
    if (v('pd-kiln-text')) d.studio_name = v('pd-kiln-text').value;
    if (v('pd-notes')) d.notes = v('pd-notes').value;
    for (const [id, k, int] of [['pd-lb', 'weight_pounds', true], ['pd-oz', 'weight_ounces', true], ['pd-kg', 'weight_kg', false], ['pd-l', 'dim_length'], ['pd-w', 'dim_width'], ['pd-h', 'dim_height']]) {
      const n = num(id, int);
      if (n !== undefined) d[k] = n;
    }
  },

  async saveEdits() {
    this.collectEdits();
    await App.saveData('projects', Data.editable(this.draft));
    const el = this.el();
    for (const en of this.entries()) {
      const date = el.querySelector(`[data-en-date="${en.id}"]`);
      const loc = el.querySelector(`[data-en-loc="${en.id}"]`);
      const notes = el.querySelector(`[data-en-notes="${en.id}"]`);
      if (!date) continue;
      const nd = date.value ? new Date(date.value + 'T12:00:00').toISOString() : en.date;
      const changed = (date.value && date.value !== (en.date || '').slice(0, 10)) || loc.value !== en.location || notes.value !== en.notes;
      if (changed) await App.saveData('stage_entries', { ...Data.editable(en), date: nd, location: loc.value, notes: notes.value });
    }
  },

  async addPhotos(capture) {
    if (this.photos().length >= 3 && !App.requirePro('Free accounts can add up to 3 photos per piece.', 'project_photos')) return;
    const file = await Images.pick({ capture });
    if (!file) return;
    try {
      const image = await Images.fromFile(file, 200);
      if (this.S.editing) this.collectEdits();
      await StageSheets.savePhoto(image, { project_id: this.p.id, category: 'Process' });
      const draft = this.draft;
      await this.refresh();
      if (this.S.editing) { this.draft = { ...this.draft, ...draft, updated_at: this.draft.updated_at }; this.draw(); }
    } catch (e) { App.showToast(e.message); }
  },

  bind() {
    const el = this.el();
    const S = this.S;
    const d = this.draft;
    const $ = (id) => el.querySelector('#' + id);
    const redraw = () => { this.collectEdits(); this.draw(); };
    $('pd-back').onclick = () => Router.navigate('#projects');
    $('pd-share').onclick = () => UI.menu($('pd-share'), [{ items: [{ label: 'Share to Community', onSelect: () => CommunityShare.openForProject(this.p.id) }] }]);
    $('pd-edit').onclick = async () => {
      if (S.editing) {
        try { await this.saveEdits(); } catch (e) { App.showToast('Could not save: ' + e.message); return; }
        S.editing = false;
        await this.refresh();
      } else { S.editing = true; this.draw(); }
    };
    $('pd-next').onclick = () => StageSheets.advanceProject(this.p, () => this.refresh());
    $('pd-add-stage').onclick = () => StageSheets.addStage({ project_id: this.p.id }, () => this.refresh());
    $('pd-add-glaze').onclick = () => StageSheets.addGlaze(this.p, () => this.refresh());
    el.querySelectorAll('[data-app]').forEach(b => {
      b.onclick = () => StageSheets.editGlaze(this.ctx.glaze_applications.find(a => a.id === b.dataset.app), () => this.refresh());
    });

    // Hero
    el.querySelectorAll('[data-addphoto]').forEach(b => { b.onclick = () => this.addPhotos(b.dataset.addphoto === 'cam'); });
    const add = $('pd-addphoto');
    if (add) add.onclick = () => UI.menu(add, [{ items: [
      { label: 'Photo Library', onSelect: () => this.addPhotos(false) },
      { label: 'Take Photo', onSelect: () => this.addPhotos(true) },
    ] }]);
    const track = $('pd-track');
    if (track) {
      const photos = this.photos();
      const dots = el.querySelectorAll('.pd-hero .cmd-dot');
      const counter = $('pd-counter');
      track.addEventListener('scroll', () => {
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        S.page = i;
        dots.forEach((x, k) => x.classList.toggle('is-on', k === i));
        if (counter) counter.textContent = `${i + 1}/${photos.length}`;
      }, { passive: true });
      Crop.apply(track, photos);
      track.querySelectorAll('img').forEach(img => img.addEventListener('load', () => Crop.apply(track, photos)));
      const crop = $('pd-crop');
      if (crop) crop.onclick = () => {
        const slide = track.querySelectorAll('.cmd-slide')[S.page] || track.querySelector('.cmd-slide');
        const ph = photos[S.page] || photos[0];
        Crop.start(el.querySelector('.pd-hero'), track, slide, ph, async (patch) => {
          await App.saveData('photos', { ...Data.editable(ph), ...patch });
          Object.assign(ph, patch);
        });
      };
      track.onclick = (ev) => {
        if (el.querySelector('.pd-hero.is-cropping')) return;
        const s = ev.target.closest('.cmd-slide');
        const urls = photos.map(ph => this.photoUrl(ph)).filter(Boolean);
        if (s && urls.length) CommunityViewer.open(urls, Math.min(+s.dataset.i, urls.length - 1));
      };
      const go = (dir) => track.scrollTo({ left: Math.max(0, S.page + dir) * track.clientWidth, behavior: 'smooth' });
      const prev = el.querySelector('.pd-hero .cmd-arrow.prev');
      const next = el.querySelector('.pd-hero .cmd-arrow.next');
      if (prev) prev.onclick = () => go(-1);
      if (next) next.onclick = () => go(1);
    }

    if (!S.editing) {
      el.querySelectorAll('[data-gphoto]').forEach(b => {
        b.onclick = () => {
          const photos = this.photos().slice().reverse();
          const urls = photos.map(ph => this.photoUrl(ph)).filter(Boolean);
          const i = photos.findIndex(ph => ph.id === b.dataset.gphoto);
          if (urls.length) CommunityViewer.open(urls, Math.max(0, i));
        };
      });
      return;
    }

    // Edit mode
    el.querySelectorAll('[data-gphoto]').forEach(b => {
      b.onclick = () => { this.collectEdits(); d.display_photo_id = d.display_photo_id === b.dataset.gphoto ? null : b.dataset.gphoto; this.draw(); };
    });
    const ga = $('pd-gallery-add');
    if (ga) ga.onclick = () => this.addPhotos(false);
    const clayBtn = $('pd-clay');
    if (clayBtn) clayBtn.onclick = () => {
      const recent = this.clays.filter(c => c.last_used_at).sort((a, b) => new Date(b.last_used_at) - new Date(a.last_used_at)).slice(0, 3);
      const groups = {};
      this.clays.forEach(c => { const k = c.firing_range || 'Other'; (groups[k] = groups[k] || []).push(c); });
      const keys = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
      const item = (c) => ({ label: Library.clayLabel(c), selected: d.clay_body === c.name, onSelect: () => {
        this.collectEdits();
        d.clay_body = c.name;
        App.saveData('clays', { ...Data.editable(c), last_used_at: new Date().toISOString() }).catch(() => {});
        this.draw();
      } });
      UI.menu(clayBtn, [...(recent.length ? [{ title: 'Recent', items: recent.map(item) }] : []), ...keys.map(k => ({ title: k, items: groups[k].map(item) }))]);
    };
    $('pd-clay-new').onclick = async () => {
      const c = await LibrarySheets.newClay();
      if (!c) return;
      this.collectEdits();
      this.clays.push(c);
      d.clay_body = c.name;
      this.draw();
    };
    $('pd-method').onclick = () => UI.menu($('pd-method'), [{ items: PP.FORMING_METHODS.map(m => ({ label: m, selected: m === d.forming_method, onSelect: () => { this.collectEdits(); d.forming_method = m; this.draw(); } })) }]);
    const kb = $('pd-kiln');
    if (kb) kb.onclick = () => UI.menu(kb, [{ items: [
      { label: 'None', selected: !d.studio_name, onSelect: () => { this.collectEdits(); d.studio_name = ''; this.draw(); } },
      ...this.kilns.map(k => ({ label: `${k.name} · ${k.firing_cone_temp}`, selected: d.studio_name === k.name, onSelect: () => { this.collectEdits(); d.studio_name = k.name; d.cone_temp = k.firing_cone_temp; this.draw(); } })),
    ] }]);
    UI.bindSegmented(el, 'pd-wunit', (u) => {
      this.collectEdits();
      if (u === 'kg' && d.weight_unit !== 'kg') {
        const oz = (d.weight_pounds || 0) * 16 + (d.weight_ounces || 0);
        if (oz > 0) d.weight_kg = Math.round(oz * 0.0283495 * 10) / 10;
      } else if (u === 'lb' && d.weight_unit === 'kg' && d.weight_kg > 0) {
        const oz = d.weight_kg * 35.274;
        d.weight_pounds = Math.floor(Math.trunc(oz) / 16);
        d.weight_ounces = Math.round(oz) % 16;
      }
      d.weight_unit = u;
      this.draw();
    });
    UI.bindSegmented(el, 'pd-dunit', (u) => {
      this.collectEdits();
      if (u !== (d.dim_unit || 'in')) {
        const conv = (v) => (v > 0 ? Math.round((u === 'cm' ? v * 2.54 : v / 2.54) * 10) / 10 : v);
        d.dim_length = conv(d.dim_length); d.dim_width = conv(d.dim_width); d.dim_height = conv(d.dim_height);
      }
      d.dim_unit = u;
      this.draw();
    });
    ['pd-l', 'pd-w', 'pd-h'].forEach(id => { const i = $(id); if (i) i.onchange = redraw; });
    el.querySelectorAll('[data-en-rm]').forEach(b => {
      b.onclick = () => {
        const en = this.entries().find(x => x.id === b.dataset.enRm);
        const name = Data.stageConfig(this.stages, en.stage).display_name;
        UI.alert({
          title: 'Remove Stage?',
          message: `This will remove the ${name} stage and revert the project to the previous stage.`,
          buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove', role: 'destructive', onClick: async () => {
            this.collectEdits();
            await App.deleteData('stage_entries', en.id);
            if (Data.stageConfig(this.stages, en.stage).stage_type === 'sale') {
              d.sale_price = null;
              await App.saveData('projects', Data.editable(d));
            }
            const draft = { ...this.draft };
            await this.refresh();
            this.draft = { ...this.draft, ...draft, updated_at: this.draft.updated_at };
            this.draw();
          } }],
        });
      };
    });
    $('pd-delete').onclick = () => ProjectActions.confirmDelete('project', this.p, this.ctx, () => Router.navigate('#projects'), {
      title: 'Delete Project', projectMessage: 'Are you sure you want to delete this project? This action cannot be undone.',
    });
  },
};

window.ProjectDetailView = ProjectDetailView;
