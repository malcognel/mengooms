// Collection detail — web port of CollectionDetailView.swift.
const CollectionDetailView = {
  el: () => document.getElementById('view-collection-detail'),
  S: null,

  async render(id) {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    await this.load(id);
    if (!this.c) { el.innerHTML = '<div class="empty-state"><div class="empty-state-title">Collection not found</div></div>'; return; }
    if (!this.S || this.S.id !== id) this.S = { id, editing: false, open: null, glazeItem: null, page: 0 };
    this.draw();
  },

  async load(id) {
    const [ctx, stages, clays, kilns] = await Promise.all([Data.glazeContext(), Library.stages(), Library.clays().catch(() => []), Library.kilns().catch(() => [])]);
    Object.assign(this, { ctx, stages, clays, kilns });
    this.c = ctx.collectionsById[id] || null;
    if (this.c) this.draft = { ...this.c };
  },

  async refresh(keepDraft = false) {
    const draft = this.draft;
    await this.load(this.S.id);
    if (!this.c) { Router.navigate('#projects'); return; }
    if (keepDraft) this.draft = { ...this.draft, ...draft, updated_at: this.draft.updated_at };
    this.draw();
  },

  cleanup() { UI.closeMenu(); },

  items() { return (this.ctx.itemsByCollection[this.c.id] || []).slice().sort((a, b) => a.item_index - b.item_index); },
  entries() { return (this.ctx.stagesByCollection[this.c.id] || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)); },
  photos() { return (this.ctx.photosByCollection[this.c.id] || []).slice().sort((a, b) => Data.time(a) - Data.time(b)); },
  entryStage() { return Data.projectStage(this.entries()) || 'Project'; },
  itemStage(i) { return i.stage || this.entryStage(); },
  sharedApps() { return (this.ctx.appsByCollection[this.c.id] || []).filter(a => !a.collection_item_id).sort((a, b) => a.sequence - b.sequence); },
  itemApps(i) { return (this.ctx.appsByItem[i.id] || []).slice().sort((a, b) => a.sequence - b.sequence); },
  anyItemGlazes() { return this.items().some(i => this.itemApps(i).length); },
  effectiveApps(i) { const own = this.itemApps(i); return own.length ? own : (this.anyItemGlazes() ? [] : this.sharedApps()); },
  kiln() { return this.kilns.find(k => k.name === this.draft.studio_name) || null; },

  varies(field) {
    const vals = new Set(this.items().map(i => i[field] ?? this.c[field]));
    return vals.size > 1;
  },

  itemWeight(i) {
    const c = this.draft;
    if ((c.weight_unit || 'lb') === 'kg') { const kg = i.weight_kg ?? c.weight_kg; return kg > 0 ? `${kg} kg` : ''; }
    const lb = i.weight_pounds ?? c.weight_pounds; const oz = i.weight_ounces ?? c.weight_ounces;
    return lb || oz ? `${lb || 0} lb ${oz || 0} oz` : '';
  },
  itemDims(i) {
    const c = this.draft;
    const v = [i.dim_length ?? c.dim_length, i.dim_width ?? c.dim_width, i.dim_height ?? c.dim_height];
    return v.some(x => x > 0) ? `${v.map(x => x || 0).join(' × ')} ${c.dim_unit || 'in'}` : '';
  },

  draw() {
    const el = this.el();
    const c = this.draft;
    const e = this.S.editing;
    const items = this.items();
    const raws = items.map(i => this.itemStage(i));
    const distinct = [...new Set(raws)].sort((a, b) => Library.sortIndex(this.stages, a) - Library.sortIndex(this.stages, b));
    const sold = items.reduce((s, i) => s + (Number(i.sale_price) || 0), 0);
    el.innerHTML = `
      <div class="detail-header">
        <button class="btn-back" id="cd-back">&larr; My Pieces</button>
        <span class="detail-header-actions">
          <button class="btn btn-secondary btn-sm" id="cd-share">Share</button>
          <button class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="cd-edit">${e ? 'Done' : 'Edit'}</button>
        </span>
      </div>
      <div class="pd">
        ${this.heroHtml()}
        <div class="pd-title-row cd-title-row">
          <div style="flex:1;min-width:0">
            ${e ? `<input class="field-input pd-name-input" id="cd-name" placeholder="Collection Name" value="${UI.escape(c.name)}">` : `<h1 class="pd-title">${UI.escape(c.name || 'Untitled Collection')}</h1>`}
            <div class="pd-date">${new Date(c.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })}</div>
          </div>
          <span class="cd-qty">${e ? `<button type="button" class="stepper-btn minus" id="cd-qty-minus" aria-label="Remove item" ${items.length <= 1 ? 'disabled' : ''}>${UI.icon('minusCircle', 22)}</button>` : ''}×${c.quantity}${e ? `<button type="button" class="stepper-btn plus" id="cd-qty-plus" aria-label="Add item">${UI.icon('plusCircle', 22)}</button>` : ''}</span>
        </div>
        <div class="pd-stage-row">
          ${distinct.length > 1 ? `<span class="gd-label">STAGES</span> ${distinct.map(s => Data.stageChip(this.stages, s, { count: raws.filter(x => x === s).length })).join('')}` : Data.stageChip(this.stages, distinct[0] || this.entryStage())}
          <span class="cm-spacer"></span>
          <button type="button" class="btn btn-primary btn-sm" id="cd-next">Next Step ${UI.icon('chevronRight', 12)}</button>
        </div>
        ${this.aboutHtml(sold)}
        ${ProjectDetailView.timelineHtml.call(this)}
        ${ProjectDetailView.firingHtml.call(this)}
        ${this.glazesHtml()}
        <section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">NOTES</span></div>
          ${e ? `<textarea class="ios-textarea" id="cd-notes" style="min-height:100px">${UI.escape(c.notes)}</textarea>` : `<p class="gd-notes ${c.notes ? '' : 'muted'}">${UI.escape(c.notes || 'No notes')}</p>`}</section>
        ${this.galleryHtml()}
        ${this.itemsHtml()}
        ${e ? '<button type="button" class="btn btn-full pd-delete" id="cd-delete">Delete Collection</button>' : ''}
      </div>`;
    Images.hydrate(el);
    this.bind();
  },

  heroHtml() {
    const photos = this.photos();
    if (!photos.length) {
      return `<div class="pd-hero pd-hero-empty">${UI.icon('stack', 34)}<span class="ios-caption">Collection · ${this.c.quantity} pieces</span>
        <div class="photo-area-actions"><button type="button" data-addphoto="lib">${UI.icon('photo', 16)}<span>Library</span></button><button type="button" data-addphoto="cam">${UI.icon('camera', 16)}<span>Camera</span></button></div></div>`;
    }
    return `<div class="pd-hero"><div class="cmd-track" id="cd-track">${photos.map((ph, i) => `<button type="button" class="cmd-slide" data-i="${i}">${Images.tag('photo', ph.id, ph.image_path || ph.thumbnail_path, { size: ph.image_path ? 'full' : 'thumb' })}</button>`).join('')}</div>
      ${photos.length > 1 ? `<span class="pd-counter" id="cd-counter">1/${photos.length}</span><div class="cmd-dots">${photos.map((_, i) => `<span class="cmd-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
      ${this.S.editing ? `<button type="button" class="photo-change" id="cd-addphoto" aria-label="Add photo">${UI.icon('plus', 18)}</button>
        <button type="button" class="photo-crop" id="cd-crop" aria-label="Reposition photo">${UI.icon('crop', 16)}</button>` : ''}</div>`;
  },

  aboutHtml(sold) {
    const c = this.draft;
    const e = this.S.editing;
    const row = ProjectDetailView.row;
    const kiln = this.kiln();
    const items = this.items();
    const clay = this.clays.find(x => x.name === c.clay_body);
    if (!e) {
      const varies = (f, v) => this.varies(f) ? '<span class="muted">Varies by item</span>' : (v || '—');
      const weight = !c.all_weights_same && items.length > 1 ? '<span class="muted">Varies by item</span>' : UI.escape(ProjectDetailView.weightText(c));
      const dims = !c.all_dimensions_same && items.length > 1 ? '<span class="muted">Varies by item</span>' : UI.escape(ProjectDetailView.dimsText(c));
      return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">ABOUT</span></div><div class="pd-card">
        ${row('FORM', varies('form', UI.escape(c.form)))}
        ${row('CLAY BODY', varies('clay_body', `${UI.escape(c.clay_body || '—')}${clay && clay.brand ? ` <span class="muted">${UI.escape(clay.brand)}</span>` : ''}`))}
        ${row('METHOD', varies('forming_method', UI.escape(c.forming_method)))}
        ${row('LOCATION', UI.escape(c.location) || '—')}
        ${c.studio_name ? row('KILN', `${UI.escape(c.studio_name)}${kiln ? ` <span class="muted">${UI.escape(kiln.firing_cone_temp)}</span>` : ''}`) : row('CONE', UI.escape(c.cone_temp))}
        ${weight ? row('WET WEIGHT', weight) : ''}
        ${dims ? row('DIMENSIONS', dims) : ''}
        ${sold > 0 ? row('TOTAL SOLD', `$${sold.toFixed(2)}`, 'sage') : ''}
      </div></section>`;
    }
    const lb = (c.weight_unit || 'lb') === 'lb';
    const multi = items.length > 1;
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">ABOUT</span></div><div class="ios-card">
      <div class="ios-row"><label class="ios-row-label" for="cd-form">Form</label><span class="ios-row-value"><input class="ios-input" id="cd-form" placeholder="Bowl, Mug…" value="${UI.escape(c.form)}"></span></div>
      <div class="ios-row"><span class="ios-row-label">Clay Body</span><span class="ios-row-value">
        ${this.clays.length
          ? `<button type="button" class="ios-picker ${c.clay_body ? 'is-value-dark' : 'is-placeholder'}" id="cd-clay"><span class="ios-picker-text">${UI.escape(c.clay_body || 'Select…')}</span>${UI.icon('chevrons', 11)}</button>`
          : `<input class="ios-input" id="cd-clay-text" placeholder="Stoneware…" value="${UI.escape(c.clay_body || '')}" aria-label="Clay body">`}
        <button type="button" class="ios-icon-btn" id="cd-clay-new" aria-label="New clay">${UI.icon('plusCircle', 22)}</button></span></div>
      <div class="ios-row"><span class="ios-row-label">Method</span><span class="ios-row-value"><button type="button" class="ios-picker" id="cd-method"><span class="ios-picker-text">${UI.escape(c.forming_method)}</span>${UI.icon('chevrons', 11)}</button></span></div>
      <div class="ios-row"><label class="ios-row-label" for="cd-loc">Location</label><span class="ios-row-value"><input class="ios-input" id="cd-loc" placeholder="Studio, Home…" value="${UI.escape(c.location)}"></span></div>
      <div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value">${this.kilns.length
        ? `<button type="button" class="ios-picker" id="cd-kiln"><span class="ios-picker-text">${UI.escape(c.studio_name ? `${c.studio_name} · ${c.cone_temp}` : 'None')}</span>${UI.icon('chevrons', 11)}</button>`
        : `<input class="ios-input" id="cd-kiln-text" placeholder="Kiln name…" value="${UI.escape(c.studio_name)}">`}</span></div>
      ${c.cone_temp ? `<div class="ios-row"><span class="ios-row-label">Cone</span><span class="ios-row-value">${UI.escape(c.cone_temp)}</span></div>` : ''}
      <div class="ios-row ios-row-header"><span>Wet Weight</span>${UI.segmented('cd-wunit', ['lb', 'kg'], c.weight_unit || 'lb')}</div>
      ${multi ? `<div class="ios-row"><span style="flex:1">All weights the same</span>${UI.toggle('cd-wsame', c.all_weights_same)}</div>` : ''}
      ${c.all_weights_same || !multi ? `<div class="ios-row"><span class="ios-row-value">${lb
        ? `<input class="ios-input num" id="cd-lb" inputmode="numeric" placeholder="0" value="${UI.fmtNum(c.weight_pounds)}" aria-label="Pounds"><span class="ios-unit">lb</span><span class="ios-vsep"></span><input class="ios-input num" id="cd-oz" inputmode="numeric" placeholder="0" value="${UI.fmtNum(c.weight_ounces)}" aria-label="Ounces"><span class="ios-unit">oz</span>`
        : `<input class="ios-input num" id="cd-kg" inputmode="decimal" placeholder="0" value="${UI.fmtNum(c.weight_kg)}" aria-label="Kilograms"><span class="ios-unit">kg</span>`}</span></div>` : '<div class="ios-row"><span class="ios-caption">Set per-item weights below</span></div>'}
      <div class="ios-row ios-row-header"><span>Dimensions</span>${UI.segmented('cd-dunit', ['in', 'cm'], c.dim_unit || 'in')}</div>
      ${multi ? `<div class="ios-row"><span style="flex:1">All dimensions the same</span>${UI.toggle('cd-dsame', c.all_dimensions_same)}</div>` : ''}
      ${c.all_dimensions_same || !multi ? `<div class="ios-row"><span class="ios-row-value pf-dims-row">
        <span class="ios-unit">L</span><input class="ios-input num" id="cd-l" inputmode="decimal" placeholder="0" value="${UI.fmtNum(c.dim_length)}" aria-label="Length"><span class="ios-vsep"></span>
        <span class="ios-unit">W</span><input class="ios-input num" id="cd-w" inputmode="decimal" placeholder="0" value="${UI.fmtNum(c.dim_width)}" aria-label="Width"><span class="ios-vsep"></span>
        <span class="ios-unit">H</span><input class="ios-input num" id="cd-h" inputmode="decimal" placeholder="0" value="${UI.fmtNum(c.dim_height)}" aria-label="Height"></span></div>` : '<div class="ios-row"><span class="ios-caption">Set per-item dimensions below</span></div>'}
    </div></section>`;
  },

  glazesHtml() {
    const S = this.S;
    let body;
    if (this.anyItemGlazes()) {
      const withGlazes = this.items().filter(i => this.itemApps(i).length);
      const sel = withGlazes.find(i => i.id === S.glazeItem) || withGlazes[0];
      body = `<div class="gz-badge cobalt" style="margin-bottom:8px">Glazes vary by item</div>
        <div class="chip-row">${withGlazes.map(i => `<button type="button" class="chip ${i === sel ? 'active' : ''}" style="${i === sel ? 'background:var(--cobalt)' : ''}" data-gitem="${i.id}">Item ${i.item_index + 1}</button>`).join('')}</div>
        <div class="ga-list" style="margin-top:10px">${this.itemApps(sel).map(a => ProjectDetailView.glazeCard.call(this, a)).join('')}</div>`;
    } else {
      const apps = this.sharedApps();
      body = apps.length ? `<div class="ga-list">${apps.map(a => ProjectDetailView.glazeCard.call(this, a)).join('')}</div>` : '<div class="ios-caption">No glazes applied yet</div>';
    }
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">GLAZES</span><span class="cm-spacer"></span>
      <button type="button" class="ios-icon-btn" id="cd-add-glaze" aria-label="Add glaze">${UI.icon('plusCircle', 22)}</button></div>${body}</section>`;
  },

  galleryHtml() {
    const photos = this.photos().slice().reverse();
    if (photos.length <= 1 && !this.S.editing) return '';
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">PHOTOS</span></div>
      <div class="pd-gallery">${photos.map(ph => `<button type="button" class="pd-gthumb" data-gphoto="${ph.id}">${Images.tag('photo', ph.id, ph.thumbnail_path)}</button>`).join('')}</div></section>`;
  },

  itemsHtml() {
    const S = this.S;
    const c = this.draft;
    const items = this.items();
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="gd-label">ITEMS (${items.length})</span></div>
      <div class="ci-list">${items.map(i => {
        const open = S.open === i.id;
        const own = this.itemApps(i);
        const apps = this.effectiveApps(i);
        const editW = S.editing && !c.all_weights_same;
        const editD = S.editing && !c.all_dimensions_same;
        const lb = (c.weight_unit || 'lb') === 'lb';
        const variesBits = ['form', 'clay_body', 'forming_method'].filter(f => this.varies(f)).map(f => i[f] ?? c[f]).filter(Boolean);
        return `<div class="ci ${open ? 'is-open' : ''}">
          <button type="button" class="ci-head" data-open="${i.id}" aria-expanded="${open}">
            <span class="pj-thumb ci-thumb"><span class="pp-img-fallback">${i.item_index + 1}</span>${Images.tag('item', i.id, i.thumbnail_path || i.image_path)}</span>
            <span class="pj-main"><span class="pj-name">Item ${i.item_index + 1}</span>
              <span class="pj-badges">${Data.stageChip(this.stages, this.itemStage(i))}${own.length ? `<span class="gz-badge cobalt">${own.length} glaze${own.length === 1 ? '' : 's'}</span>` : ''}${i.sale_price ? `<span class="gz-badge sage">$${Number(i.sale_price).toFixed(2)}</span>` : ''}</span>
              ${i.notes ? `<span class="pj-sub">${UI.escape(i.notes)}</span>` : ''}</span>
            ${UI.icon(open ? 'chevronDown' : 'chevronRight', 14)}
          </button>
          ${open ? `<div class="ci-body">
            <div class="ci-photo">${i.thumbnail_path || i.image_path ? Images.tag('item', i.id, i.image_path || i.thumbnail_path, { size: i.image_path ? 'full' : 'thumb' }) : Images.tag('item', i.id, null)}
              <button type="button" class="ios-link-btn" data-itemphoto="${i.id}">${i.thumbnail_path ? 'Change Photo' : 'Add Photo'}</button></div>
            ${variesBits.length ? `<div class="pj-sub">${variesBits.map(UI.escape).join(' · ')}</div>` : ''}
            ${editW ? `<div class="item-sub"><span class="ios-caption">Weight</span><span class="cm-spacer"></span>${lb
              ? `<input class="ios-input num" data-iw="weight_pounds" data-item="${i.id}" inputmode="numeric" placeholder="0" value="${UI.fmtNum(i.weight_pounds)}"><span class="ios-unit">lb</span><input class="ios-input num" data-iw="weight_ounces" data-item="${i.id}" inputmode="numeric" placeholder="0" value="${UI.fmtNum(i.weight_ounces)}"><span class="ios-unit">oz</span>`
              : `<input class="ios-input num" data-iw="weight_kg" data-item="${i.id}" inputmode="decimal" placeholder="0" value="${UI.fmtNum(i.weight_kg)}"><span class="ios-unit">kg</span>`}</div>`
              : (this.itemWeight(i) ? `<div class="pd-row"><span class="pd-row-k">WEIGHT</span><span class="pd-row-v">${UI.escape(this.itemWeight(i))}</span></div>` : '')}
            ${editD ? `<div class="item-sub"><span class="ios-caption">Dims</span><span class="cm-spacer"></span>
                ${['dim_length', 'dim_width', 'dim_height'].map((k, n) => `<span class="ios-unit">${'LWH'[n]}</span><input class="ios-input num" data-iw="${k}" data-item="${i.id}" inputmode="decimal" placeholder="0" value="${UI.fmtNum(i[k])}">`).join('')}<span class="ios-unit">${c.dim_unit || 'in'}</span></div>`
              : (this.itemDims(i) ? `<div class="pd-row"><span class="pd-row-k">DIMENSIONS</span><span class="pd-row-v">${UI.escape(this.itemDims(i))}</span></div>` : '')}
            ${i.sale_price ? `<div class="pd-row sage"><span class="pd-row-k">SOLD FOR</span><span class="pd-row-v">$${Number(i.sale_price).toFixed(2)}</span></div>` : ''}
            <div class="gd-label">GLAZES${!own.length && apps.length ? ' · shared' : ''}</div>
            ${apps.map((a, n) => `<button type="button" class="ci-glaze" data-app="${a.id}">#${n + 1} <strong>${UI.escape((this.ctx.glazesById[a.glaze_id] || {}).name || 'Unknown Glaze')}</strong> · ${UI.escape(Data.appSummary(a))}</button>`).join('') || '<div class="ios-caption">No glazes</div>'}
            <button type="button" class="ios-link-btn medium" data-itemglaze="${i.id}">${UI.icon('plusCircle', 16)}<span>Add Glaze</span></button>
            <textarea class="ios-textarea" data-inotes="${i.id}" placeholder="Notes for this item…">${UI.escape(i.notes)}</textarea>
            ${S.editing ? `<button type="button" class="ios-link-btn st-danger" data-convert="${i.id}">Remove &amp; Convert to Project</button>` : ''}
          </div>` : ''}
        </div>`;
      }).join('')}</div></section>`;
  },

  collectEdits() {
    const el = this.el();
    const d = this.draft;
    const v = (id) => el.querySelector('#' + id);
    const num = (id, int) => { const i = v(id); if (!i) return undefined; const n = UI.num(i.value); return n === null ? 0 : (int ? Math.trunc(n) : n); };
    if (v('cd-name')) d.name = v('cd-name').value.trim() || d.name;
    if (v('cd-form')) d.form = v('cd-form').value;
    if (v('cd-loc')) d.location = v('cd-loc').value;
    if (v('cd-clay-text')) d.clay_body = v('cd-clay-text').value;
    if (v('cd-kiln-text')) d.studio_name = v('cd-kiln-text').value;
    if (v('cd-notes')) d.notes = v('cd-notes').value;
    for (const [id, k, int] of [['cd-lb', 'weight_pounds', true], ['cd-oz', 'weight_ounces', true], ['cd-kg', 'weight_kg', false], ['cd-l', 'dim_length'], ['cd-w', 'dim_width'], ['cd-h', 'dim_height']]) {
      const n = num(id, int);
      if (n !== undefined) d[k] = n;
    }
  },

  async saveEdits() {
    this.collectEdits();
    await App.saveData('collections', Data.editable(this.draft));
    const el = this.el();
    const changes = {};
    el.querySelectorAll('[data-iw]').forEach(inp => {
      const n = UI.num(inp.value);
      (changes[inp.dataset.item] = changes[inp.dataset.item] || {})[inp.dataset.iw] = n === null ? null : (inp.dataset.iw.startsWith('weight_p') || inp.dataset.iw === 'weight_ounces' ? Math.trunc(n) : n);
    });
    for (const [id, patch] of Object.entries(changes)) {
      const it = this.ctx.itemsById[id];
      if (it) await App.saveData('collection_items', { ...Data.editable(it), ...patch });
    }
    for (const en of this.entries()) {
      const date = el.querySelector(`[data-en-date="${en.id}"]`);
      if (!date) continue;
      const loc = el.querySelector(`[data-en-loc="${en.id}"]`);
      const notes = el.querySelector(`[data-en-notes="${en.id}"]`);
      const changed = (date.value && date.value !== (en.date || '').slice(0, 10)) || loc.value !== en.location || notes.value !== en.notes;
      if (changed) await App.saveData('stage_entries', { ...Data.editable(en), date: date.value ? new Date(date.value + 'T12:00:00').toISOString() : en.date, location: loc.value, notes: notes.value });
    }
  },

  async addPhoto(capture) {
    if (this.photos().length >= 3 && !App.requirePro('Free accounts can add up to 3 photos per collection.', 'collection_photos')) return;
    const f = await Images.pick({ capture });
    if (!f) return;
    try {
      if (this.S.editing) this.collectEdits();
      await StageSheets.savePhoto(await Images.fromFile(f, 200), { collection_id: this.c.id, category: 'Process' });
      this.draft.display_photo_item_index = null;
      await App.saveData('collections', Data.editable(this.draft));
      await this.refresh(true);
    } catch (e) { App.showToast(e.message); }
  },

  bind() {
    const el = this.el();
    const S = this.S;
    const d = this.draft;
    const $ = (id) => el.querySelector('#' + id);
    const done = () => this.refresh(S.editing);
    $('cd-back').onclick = () => Router.navigate('#projects');
    $('cd-share').onclick = () => UI.menu($('cd-share'), [{ items: [{ label: 'Share to Community', onSelect: () => CommunityShare.openForCollection(this.c.id) }] }]);
    $('cd-edit').onclick = async () => {
      if (S.editing) {
        try { await this.saveEdits(); } catch (e) { App.showToast('Could not save: ' + e.message); return; }
        S.editing = false;
        await this.refresh();
      } else { S.editing = true; this.draw(); }
    };
    $('cd-next').onclick = () => StageSheets.advanceCollection(this.c, done);
    $('pd-add-stage').onclick = () => StageSheets.addStage({ collection_id: this.c.id }, done);
    $('cd-add-glaze').onclick = () => StageSheets.addCollectionGlaze(this.c, {}, done);
    el.querySelectorAll('[data-app]').forEach(b => { b.onclick = () => StageSheets.editGlaze(this.ctx.glaze_applications.find(a => a.id === b.dataset.app), done); });
    el.querySelectorAll('[data-gitem]').forEach(b => { b.onclick = () => { S.glazeItem = b.dataset.gitem; this.draw(); }; });
    el.querySelectorAll('[data-addphoto]').forEach(b => { b.onclick = () => this.addPhoto(b.dataset.addphoto === 'cam'); });
    const ap = $('cd-addphoto');
    if (ap) ap.onclick = () => UI.menu(ap, [{ items: [{ label: 'Photo Library', onSelect: () => this.addPhoto(false) }, { label: 'Take Photo', onSelect: () => this.addPhoto(true) }] }]);
    const track = $('cd-track');
    if (track) {
      const photos = this.photos();
      const dots = el.querySelectorAll('.pd-hero .cmd-dot');
      Crop.apply(track, photos);
      track.querySelectorAll('img').forEach(img => img.addEventListener('load', () => Crop.apply(track, photos)));
      const crop = $('cd-crop');
      if (crop) crop.onclick = () => {
        const slide = track.querySelectorAll('.cmd-slide')[S.page] || track.querySelector('.cmd-slide');
        const ph = photos[S.page] || photos[0];
        Crop.start(el.querySelector('.pd-hero'), track, slide, ph, async (patch) => {
          await App.saveData('photos', { ...Data.editable(ph), ...patch });
          Object.assign(ph, patch);
        });
      };
      track.addEventListener('scroll', () => {
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        S.page = i;
        dots.forEach((x, k) => x.classList.toggle('is-on', k === i));
        const ctr = $('cd-counter'); if (ctr) ctr.textContent = `${i + 1}/${photos.length}`;
      }, { passive: true });
      track.onclick = (ev) => {
        if (el.querySelector('.pd-hero.is-cropping')) return;
        const s = ev.target.closest('.cmd-slide');
        const urls = photos.map(ph => ProjectDetailView.photoUrl(ph)).filter(Boolean);
        if (s && urls.length) CommunityViewer.open(urls, Math.min(+s.dataset.i, urls.length - 1));
      };
    }
    el.querySelectorAll('[data-gphoto]').forEach(b => {
      b.onclick = () => {
        const photos = this.photos().slice().reverse();
        const urls = photos.map(ph => ProjectDetailView.photoUrl(ph)).filter(Boolean);
        if (urls.length) CommunityViewer.open(urls, Math.max(0, photos.findIndex(p => p.id === b.dataset.gphoto)));
      };
    });

    // Items
    el.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { if (S.editing) this.collectEdits(); S.open = S.open === b.dataset.open ? null : b.dataset.open; this.draw(); }; });
    el.querySelectorAll('[data-itemglaze]').forEach(b => { b.onclick = () => StageSheets.addCollectionGlaze(this.c, { item: this.ctx.itemsById[b.dataset.itemglaze] }, done); });
    el.querySelectorAll('[data-inotes]').forEach(t => {
      t.onchange = async () => {
        const it = this.ctx.itemsById[t.dataset.inotes];
        await App.saveData('collection_items', { ...Data.editable(it), notes: t.value });
        it.notes = t.value;
      };
    });
    el.querySelectorAll('[data-itemphoto]').forEach(b => {
      b.onclick = () => UI.menu(b, [{ items: [
        { label: 'Photo Library', onSelect: () => this.itemPhoto(b.dataset.itemphoto, false) },
        { label: 'Take Photo', onSelect: () => this.itemPhoto(b.dataset.itemphoto, true) },
      ] }]);
    });
    el.querySelectorAll('[data-convert]').forEach(b => { b.onclick = () => this.convertItem(this.ctx.itemsById[b.dataset.convert]); });

    if (!S.editing) return;
    $('cd-qty-plus').onclick = async () => {
      this.collectEdits();
      const items = this.items();
      const next = items.reduce((m, i) => Math.max(m, i.item_index), -1) + 1;
      await App.saveData('collection_items', Records.collectionItem({ collection_id: this.c.id, item_index: next, stage: this.entryStage() }));
      d.quantity = items.length + 1;
      await App.saveData('collections', Data.editable(d));
      await this.refresh(true);
    };
    const minus = $('cd-qty-minus');
    if (minus) minus.onclick = async () => {
      const items = this.items();
      if (items.length <= 1) return;
      this.collectEdits();
      const last = items[items.length - 1];
      for (const a of this.itemApps(last)) await App.deleteData('glaze_applications', a.id);
      await App.deleteData('collection_items', last.id);
      d.quantity = items.length - 1;
      await App.saveData('collections', Data.editable(d));
      await this.refresh(true);
    };
    // Same clay menu as New Piece: Recent, then by firing range ("Other" last); picking sets last-used.
    const pickClay = (c) => { this.collectEdits(); d.clay_body = c.name; Library.markClayUsed(c); this.draw(); };
    const clayBtn = $('cd-clay');
    if (clayBtn) clayBtn.onclick = () => UI.menu(clayBtn, Library.claySections(this.clays, (c) => d.clay_body === c.name, pickClay));
    $('cd-clay-new').onclick = async () => {
      const c = await LibrarySheets.newClay();
      if (!c) return;
      this.clays.push(c);
      this.clays.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      pickClay(c);
    };
    $('cd-method').onclick = () => UI.menu($('cd-method'), [{ items: PP.FORMING_METHODS.map(m => ({ label: m, selected: m === d.forming_method, onSelect: () => { this.collectEdits(); d.forming_method = m; this.draw(); } })) }]);
    const kb = $('cd-kiln');
    if (kb) kb.onclick = () => UI.menu(kb, [{ items: [
      { label: 'None', selected: !d.studio_name, onSelect: () => { this.collectEdits(); d.studio_name = ''; this.draw(); } },
      ...this.kilns.map(k => ({ label: `${k.name} · ${k.firing_cone_temp}`, selected: d.studio_name === k.name, onSelect: () => { this.collectEdits(); d.studio_name = k.name; d.cone_temp = k.firing_cone_temp; this.draw(); } })),
    ] }]);
    UI.bindSegmented(el, 'cd-wunit', (u) => { this.collectEdits(); d.weight_unit = u; this.draw(); });
    UI.bindSegmented(el, 'cd-dunit', (u) => { this.collectEdits(); d.dim_unit = u; this.draw(); });
    const ws = $('cd-wsame'); if (ws) ws.onchange = () => { this.collectEdits(); d.all_weights_same = ws.checked; this.draw(); };
    const ds = $('cd-dsame'); if (ds) ds.onchange = () => { this.collectEdits(); d.all_dimensions_same = ds.checked; this.draw(); };
    el.querySelectorAll('[data-en-rm]').forEach(b => {
      b.onclick = () => {
        const en = this.entries().find(x => x.id === b.dataset.enRm);
        const cfg = Data.stageConfig(this.stages, en.stage);
        UI.alert({
          title: 'Remove Stage?', message: `This will remove the ${cfg.display_name} stage and revert the collection to the previous stage.`,
          buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove', role: 'destructive', onClick: async () => {
            this.collectEdits();
            await App.deleteData('stage_entries', en.id);
            const remaining = this.entries().filter(x => x.id !== en.id);
            const isSale = cfg.stage_type === 'sale';
            const revert = Data.projectStage(remaining) || (isSale ? 'Complete' : 'Project');
            for (const it of this.items()) {
              if (it.stage === en.stage) await App.saveData('collection_items', { ...Data.editable(it), stage: revert, ...(isSale ? { sale_price: null } : {}) });
            }
            await this.refresh(true);
          } }],
        });
      };
    });
    $('cd-delete').onclick = () => ProjectActions.confirmDelete('collection', this.c, this.ctx, () => Router.navigate('#projects'));
  },

  async itemPhoto(itemId, capture) {
    const f = await Images.pick({ capture });
    if (!f) return;
    try {
      const it = this.ctx.itemsById[itemId];
      const paths = await Images.save('item', it.id, await Images.fromFile(f, 200));
      await App.saveData('collection_items', { ...Data.editable(it), image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath });
      Images._objectUrls.delete(`item:${it.id}:thumb`);
      Images._objectUrls.delete(`item:${it.id}:full`);
      await this.refresh(this.S.editing);
    } catch (e) { App.showToast(e.message); }
  },

  convertItem(it) {
    const c = this.c;
    UI.alert({
      title: 'Remove from Collection?',
      message: "This item will be removed from the collection and converted to a standalone project. The collection's form, clay body, method, location, and studio will be copied to the new project.",
      buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove & Create Project', role: 'destructive', onClick: async () => {
        const stage = this.itemStage(it);
        const project = Records.project({
          name: `${c.name} #${it.item_index + 1}`, form: it.form ?? c.form, clay_body: it.clay_body ?? c.clay_body,
          forming_method: it.forming_method ?? c.forming_method, location: c.location,
          weight_pounds: it.weight_pounds ?? c.weight_pounds, weight_ounces: it.weight_ounces ?? c.weight_ounces,
          weight_kg: it.weight_kg ?? c.weight_kg, weight_unit: c.weight_unit,
          dim_length: it.dim_length ?? c.dim_length, dim_width: it.dim_width ?? c.dim_width, dim_height: it.dim_height ?? c.dim_height,
          dim_unit: c.dim_unit, notes: `${it.notes || ''}\n\n---\nFrom collection: ${c.name}`.trim(),
          studio_name: c.studio_name, cone_temp: it.cone_temp ?? c.cone_temp, sale_price: it.sale_price,
        });
        await App.saveData('projects', project);
        await App.saveData('stage_entries', Records.stageEntry({ project_id: project.id, stage, notes: `Separated from collection: ${c.name}` }));
        if (it.image_path || it.thumbnail_path) {
          await App.saveData('photos', Records.photo({ project_id: project.id, category: 'Process', image_path: it.image_path, thumbnail_path: it.thumbnail_path }));
        }
        for (const a of this.effectiveApps(it)) {
          const copy = Records.glazeApplication({ project_id: project.id, glaze_id: a.glaze_id, sequence: a.sequence, glaze_location: a.glaze_location, method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats, notes: a.notes });
          copy.result = a.result || '';
          await App.saveData('glaze_applications', copy);
        }
        for (const a of this.itemApps(it)) await App.deleteData('glaze_applications', a.id);
        await App.deleteData('collection_items', it.id);
        const rest = this.items().filter(x => x.id !== it.id);
        for (let n = 0; n < rest.length; n++) if (rest[n].item_index !== n) await App.saveData('collection_items', { ...Data.editable(rest[n]), item_index: n });
        await App.saveData('collections', { ...Data.editable(c), quantity: rest.length });
        App.showToast('Converted to project');
        await this.refresh();
      } }],
    });
  },
};

window.CollectionDetailView = CollectionDetailView;
