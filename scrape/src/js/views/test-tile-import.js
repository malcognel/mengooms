// Import Test Tiles — web port of iOS TestTileImporter + TestTileImportSheet (SYNC_CONTRACT.md §18.7).
// Copy only: source collections, items, pieces, glaze applications and photos are read, never written.
// Each new tile's id is the source item's or piece's id, so importing twice never duplicates.
const TestTileImport = {
  IMPORTED_KEY: 'pp_test_tile_imported_source_ids',
  CUTOFF_KEY: 'pp_test_tile_import_cutoff',

  // ---------- Only for existing users (§18.7) ----------
  // When this browser first ran a version with test tiles (ms). Recorded once at app boot, never moved.
  cutoff() {
    try {
      const saved = Date.parse(localStorage.getItem(this.CUTOFF_KEY) || '');
      if (Number.isFinite(saved)) return saved;
      const now = Date.now();
      localStorage.setItem(this.CUTOFF_KEY, new Date(now).toISOString());
      return now;
    } catch { return Date.now(); }
  },

  // The import is offered only to users with a collection or piece (not shared-only) made before the cutoff.
  isExistingUser(ctx) {
    const cutoff = this.cutoff();
    const before = (r) => { const t = Date.parse(r.created_at || ''); return r.is_shared_only !== true && Number.isFinite(t) && t < cutoff; };
    return (ctx.collections || []).some(before) || (ctx.projects || []).some(before);
  },

  // ---------- Imported source ids (this device) ----------
  importedIds() {
    try {
      const v = JSON.parse(localStorage.getItem(this.IMPORTED_KEY) || '[]');
      return new Set((Array.isArray(v) ? v : []).map(x => String(x).toLowerCase()));
    } catch { return new Set(); }
  },

  remember(ids) {
    const all = this.importedIds();
    ids.forEach(id => all.add(String(id).toLowerCase()));
    try { localStorage.setItem(this.IMPORTED_KEY, JSON.stringify([...all].sort())); } catch { /* ignore */ }
  },

  isImported(id, ctx, imported = this.importedIds()) {
    const key = String(id).toLowerCase();
    return imported.has(key) || (ctx.test_tiles || []).some(t => String(t.id).toLowerCase() === key);
  },

  looksLikeTestTiles(name) {
    const n = (name || '').toLowerCase();
    return ['test', 'tile', 'sample', 'swatch'].some(w => n.includes(w));
  },

  // ---------- Source helpers ----------
  sortedApps(apps) {
    return (apps || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  },
  itemApps(item, ctx) { return this.sortedApps(ctx.appsByItem[item.id]); },
  collectionApps(col, ctx) { return this.sortedApps((ctx.appsByCollection[col.id] || []).filter(a => !a.collection_item_id)); },
  projectApps(p, ctx) { return this.sortedApps(ctx.appsByProject[p.id]); },
  items(col, ctx) { return (ctx.itemsByCollection[col.id] || []).slice().sort((a, b) => a.item_index - b.item_index); },

  // Applications with no (or a deleted) glaze are skipped (§18.7).
  layers(apps, ctx) {
    return apps.map(a => {
      const g = ctx.glazesById[a.glaze_id];
      if (!g) return null;
      // location and notes come from the application (§18.2); testTileLayer drops them when empty.
      return Records.testTileLayer({
        glaze_id: g.id, glaze_name: g.name || '', brand: g.brand || '', method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats,
        location: a.glaze_location || '', notes: a.notes || '',
      });
    }).filter(Boolean);
  },

  results(apps) {
    return apps.map(a => (a.result || '').trim()).filter(Boolean).join('\n');
  },

  notes(own, apps) {
    return [own || '', this.results(apps)].map(s => s.trim()).filter(Boolean).join('\n');
  },

  latestStageDate(entries) {
    const times = (entries || []).map(e => new Date(e.date).getTime()).filter(n => !isNaN(n));
    return times.length ? new Date(Math.max(...times)).toISOString() : null;
  },

  nonEmpty(v) { return v && String(v).trim() ? v : null; },

  // A photo the importer can copy: a photo row or a collection item's own image.
  photoSource(kind, row, capturedAt) {
    return {
      kind, id: row.id, image_path: row.image_path || null, thumbnail_path: row.thumbnail_path || null, captured_at: capturedAt,
      notes: kind === 'photo' ? (row.notes || '') : '',
      crop_offset_x: kind === 'photo' ? row.crop_offset_x ?? null : 0,
      crop_offset_y: kind === 'photo' ? row.crop_offset_y ?? null : 0,
      crop_scale: kind === 'photo' ? row.crop_scale ?? null : 1,
    };
  },

  async hasImage(kind, row) {
    if (row.thumbnail_path || row.image_path) return true;
    return !!((await DB.getBlob(`${kind}:${row.id}:thumb`)) || (await DB.getBlob(`${kind}:${row.id}:full`)));
  },

  async usablePhotos(rows) {
    const out = [];
    for (const r of rows) if (await this.hasImage('photo', r)) out.push(r);
    return out;
  },

  resultPhotos(apps, ctx) {
    return apps.flatMap(a => ctx.photosByApp[a.id] || []);
  },

  // ---------- Drafts (one per tile to create) ----------
  async collectionDrafts(col, ctx) {
    const colLayers = this.layers(this.collectionApps(col, ctx), ctx);
    const testedAt = this.latestStageDate(ctx.stagesByCollection[col.id]) || col.created_at;
    const title = (col.name || '').trim();
    const drafts = [];
    for (const item of this.items(col, ctx)) {
      const apps = this.itemApps(item, ctx);
      const itemLayers = this.layers(apps, ctx);
      const layers = itemLayers.length ? itemLayers : colLayers;
      // The item's own photo, then its glaze result photos (oldest first); up to 4.
      const photos = [];
      if (await this.hasImage('item', item)) photos.push(this.photoSource('item', item, item.updated_at || item.created_at));
      const results = (await this.usablePhotos(this.resultPhotos(apps, ctx))).sort((a, b) => Data.time(a) - Data.time(b));
      for (const r of results) if (!photos.some(p => p.kind === 'photo' && p.id === r.id)) photos.push(this.photoSource('photo', r, r.captured_at));
      // An item with no photo and no glaze has nothing to show as a tile.
      if (!photos.length && !layers.length) continue;
      const n = item.item_index + 1;
      drafts.push({
        id: item.id, name: title ? `${title} #${n}` : `Item #${n}`, layers,
        clay_body: this.nonEmpty(item.clay_body) || col.clay_body || '',
        cone_temp: this.nonEmpty(item.cone_temp) || col.cone_temp || '',
        notes: this.notes(item.notes, apps), tested_at: testedAt, photos: photos.slice(0, 4),
      });
    }
    return drafts;
  },

  async projectDraft(p, ctx) {
    const apps = this.projectApps(p, ctx);
    const layers = this.layers(apps, ctx);
    // Finished and Glazed photos (any photos if none), then glaze result photos, oldest first; keep the last 4.
    const usable = (await this.usablePhotos(ctx.photosByProject[p.id] || [])).sort((a, b) => Data.time(a) - Data.time(b));
    const fired = usable.filter(ph => ph.category === 'Finished' || ph.category === 'Glazed');
    const results = await this.usablePhotos(this.resultPhotos(apps, ctx));
    const picked = [];
    for (const ph of [...(fired.length ? fired : usable), ...results]) if (!picked.some(x => x.id === ph.id)) picked.push(ph);
    if (!picked.length && !layers.length) return null;
    return {
      id: p.id, name: (p.name || '').trim(), layers,
      clay_body: p.clay_body || '', cone_temp: p.cone_temp || '',
      notes: this.notes(p.notes, apps),
      tested_at: this.latestStageDate(ctx.stagesByProject[p.id]) || p.created_at,
      photos: picked.slice(-4).map(ph => this.photoSource('photo', ph, ph.captured_at)),
    };
  },

  // ---------- Copying images ----------
  async fetchBlob(path) {
    if (!path) return null;
    try {
      const res = await fetch(Images.publicUrl(path), { cache: 'no-store' });
      return res.ok ? await res.blob() : null;
    } catch { return null; }
  },

  async thumbFrom(blob) {
    const url = URL.createObjectURL(blob);
    try { return await Images.toJpeg(await Images.loadImage(url), 200, 0.7); }
    catch { return null; }
    finally { URL.revokeObjectURL(url); }
  },

  // The source image's bytes (this browser's copy, else the Storage file). Null when none can be read.
  async copyBlobs(src) {
    let full = await DB.getBlob(`${src.kind}:${src.id}:full`);
    let thumb = await DB.getBlob(`${src.kind}:${src.id}:thumb`);
    if (!thumb) thumb = await this.fetchBlob(src.thumbnail_path);
    if (!full) full = await this.fetchBlob(src.image_path);
    if (!thumb && full) thumb = await this.thumbFrom(full);
    return thumb ? { full: full || null, thumb } : null;
  },

  // Ids that already have a tile row anywhere, including soft-deleted ones, so a deleted tile is never overwritten.
  async takenIds(ids) {
    const taken = new Set();
    for (const id of ids) {
      const local = await DB.get('test_tiles', id).catch(() => null);
      if (local) taken.add(String(id).toLowerCase());
    }
    if (App.cloud() && ids.length) {
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await sb.from('ud_test_tiles').select('id').eq('user_id', Auth.userId()).in('id', ids.slice(i, i + 100));
        if (error) throw error;
        (data || []).forEach(r => taken.add(String(r.id).toLowerCase()));
      }
    }
    return taken;
  },

  // Creates tiles (parent first, then copied photos 1 ms apart) up to `limit`. Returns { created, wanted }.
  async run(drafts, ctx, limit) {
    const imported = this.importedIds();
    const fresh = drafts.filter(d => !this.isImported(d.id, ctx, imported));
    const taken = await this.takenIds(fresh.map(d => d.id));
    const todo = fresh.filter(d => !taken.has(String(d.id).toLowerCase()));
    let created = 0;
    for (const d of todo) {
      if (created >= limit) break;
      const rec = Records.testTile({
        id: d.id, name: d.name, layers: d.layers, clay_body: d.clay_body, cone_temp: d.cone_temp,
        atmosphere: '', rating: null, is_favorite: false, notes: d.notes, tested_at: d.tested_at,
      });
      await App.saveData('test_tiles', rec);
      let stamp = Data.time(d.photos[0] || { captured_at: d.tested_at });
      if (!Number.isFinite(stamp) || stamp <= 0) stamp = Date.now();
      for (const src of d.photos) {
        const capturedAt = new Date(stamp).toISOString();
        stamp += 1;
        try {
          const blobs = await this.copyBlobs(src);
          if (!blobs) continue; // nothing readable: skip this photo, keep the tile
          const id = Records.uuid();
          const paths = await Images.save('photo', id, blobs);
          const ph = Records.testTilePhoto({ id, test_tile_id: rec.id, captured_at: capturedAt, image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath });
          ph.notes = src.notes || '';
          ph.crop_offset_x = src.crop_offset_x;
          ph.crop_offset_y = src.crop_offset_y;
          ph.crop_scale = src.crop_scale;
          await App.saveData('photos', ph);
        } catch (e) { console.warn('[TestTileImport] photo copy failed', src.kind, src.id, e); }
      }
      this.remember([d.id]);
      created++;
    }
    return { created, wanted: todo.length };
  },

  // ---------- Sheet (iOS TestTileImportSheet) ----------
  usableCollections(ctx) {
    return ctx.collections.filter(c => c.is_shared_only !== true && this.items(c, ctx).length);
  },
  usableProjects(ctx) {
    return ctx.projects.filter(p => p.is_shared_only !== true);
  },

  // Any collection item or piece not yet turned into a tile (§18.7), for the Test Tiles import banner.
  hasImportable(ctx) {
    if (!this.isExistingUser(ctx)) return false;
    const imported = this.importedIds();
    return this.usableCollections(ctx).some(c => this.items(c, ctx).some(i => !this.isImported(i.id, ctx, imported)))
      || this.usableProjects(ctx).some(p => !this.isImported(p.id, ctx, imported));
  },

  // What's New shows its import button only when there's something to import from (§18.7).
  canOffer(ctx) {
    return this.isExistingUser(ctx) && (this.usableCollections(ctx).length > 0 || this.usableProjects(ctx).length > 0);
  },

  open(ctx, source, onDone) {
    Track.event('test_tile_import_opened', { source });
    const byNewest = (a, b) => Data.time(b, 'created_at') - Data.time(a, 'created_at');
    const suggestedFirst = (rows) => [...rows.filter(r => this.looksLikeTestTiles(r.name)), ...rows.filter(r => !this.looksLikeTestTiles(r.name))];
    const collections = this.usableCollections(ctx).sort(byNewest);
    const projects = this.usableProjects(ctx).sort(byNewest);
    let imported = this.importedIds();
    const newItems = (c) => this.items(c, ctx).filter(i => !this.isImported(i.id, ctx, imported)).length;
    const st = {
      search: '', busy: false,
      cols: new Set(collections.filter(c => this.looksLikeTestTiles(c.name) && newItems(c) > 0).map(c => c.id)),
      projs: new Set(projects.filter(p => this.looksLikeTestTiles(p.name) && !this.isImported(p.id, ctx, imported)).map(p => p.id)),
    };
    const remainingFree = () => (App.premium ? Infinity : Math.max(0, TestTiles.FREE_LIMIT - (ctx.test_tiles || []).length));
    const selectedCount = () => collections.filter(c => st.cols.has(c.id)).reduce((n, c) => n + newItems(c), 0)
      + projects.filter(p => st.projs.has(p.id) && !this.isImported(p.id, ctx, imported)).length;

    const rowHtml = ({ kind, id, title, subtitle, thumb, suggested, selected, disabled }) => `
      <button type="button" class="ti-row ${disabled ? 'is-disabled' : ''}" data-${kind}="${UI.escape(id)}" role="checkbox" aria-checked="${disabled || selected}" ${disabled ? 'disabled' : ''}>
        <span class="ti-check ${selected && !disabled ? 'is-on' : ''}">${UI.icon(disabled ? 'check' : (selected ? 'checkCircle' : 'circle'), 21)}</span>
        <span class="ti-thumb">${thumb}</span>
        <span class="ti-main">
          <span class="ti-title-row"><span class="ti-title">${UI.escape(title)}</span>${suggested && !disabled ? '<span class="ti-badge">Suggested</span>' : ''}</span>
          ${subtitle ? `<span class="ti-sub">${UI.escape(subtitle)}</span>` : ''}
        </span>
      </button>`;

    const colRow = (c) => {
      const items = this.items(c, ctx);
      const total = items.length;
      const fresh = newItems(c);
      const first = items.find(i => i.thumbnail_path || i.image_path) || items[0];
      return rowHtml({
        kind: 'col', id: c.id, title: c.name || 'Untitled collection',
        subtitle: fresh === 0 ? 'Already imported'
          : `${total} item${total === 1 ? '' : 's'}${fresh < total ? ` · ${fresh} new` : ''}${c.clay_body ? ` · ${c.clay_body}` : ''}`,
        thumb: `${UI.icon('stack', 16)}${first ? Images.tag('item', first.id, first.thumbnail_path || first.image_path) : ''}`,
        suggested: this.looksLikeTestTiles(c.name), selected: st.cols.has(c.id), disabled: fresh === 0,
      });
    };

    const projRow = (p) => {
      const done = this.isImported(p.id, ctx, imported);
      const glazes = this.projectApps(p, ctx).map(a => (ctx.glazesById[a.glaze_id] || {}).name).filter(Boolean);
      const photo = Data.latestPhoto(ctx.photosByProject[p.id] || []);
      return rowHtml({
        kind: 'proj', id: p.id, title: p.name || 'Untitled piece',
        subtitle: done ? 'Already imported' : [p.clay_body || '', glazes.join(' over ')].filter(Boolean).join(' · '),
        thumb: `${UI.icon('cup', 16)}${photo ? Images.tag('photo', photo.id, photo.thumbnail_path || photo.image_path) : ''}`,
        suggested: this.looksLikeTestTiles(p.name), selected: st.projs.has(p.id), disabled: done,
      });
    };

    let handle;
    const drawLists = () => {
      const q = st.search.trim().toLowerCase();
      const match = (r) => !q || (r.name || '').toLowerCase().includes(q);
      const cols = suggestedFirst(collections.filter(match));
      const projs = suggestedFirst(projects.filter(match));
      const host = handle.el.querySelector('#ti-lists');
      host.innerHTML = (cols.length ? `<div class="sheet-section"><div class="sheet-section-title">Collections</div><div class="ios-card ti-card">${cols.map(colRow).join('')}</div></div>` : '')
        + (projs.length ? `<div class="sheet-section"><div class="sheet-section-title">Pieces</div><div class="ios-card ti-card">${projs.map(projRow).join('')}</div></div>` : '')
        + (!cols.length && !projs.length ? `<div class="ti-none">${q ? `Nothing matches "${UI.escape(st.search.trim())}".` : "You don't have any collections or pieces yet."}</div>` : '');
      Images.hydrate(host);
      host.querySelectorAll('[data-col]').forEach(b => { b.onclick = () => { toggle(st.cols, b.dataset.col); }; });
      host.querySelectorAll('[data-proj]').forEach(b => { b.onclick = () => { toggle(st.projs, b.dataset.proj); }; });
      drawBar();
    };
    const toggle = (set, id) => { if (st.busy) return; if (set.has(id)) set.delete(id); else set.add(id); drawLists(); };

    const drawBar = () => {
      const count = selectedCount();
      const left = remainingFree();
      const n = Math.min(count, left);
      const note = handle.el.querySelector('#ti-limit');
      note.hidden = !(count > left);
      note.textContent = left === 0
        ? `Free accounts hold ${TestTiles.FREE_LIMIT} test tiles. Upgrade to import more.`
        : `Free accounts hold ${TestTiles.FREE_LIMIT} test tiles, so the first ${left} will be imported.`;
      const go = handle.el.querySelector('#ti-go');
      go.disabled = count === 0 || st.busy;
      go.textContent = st.busy ? 'Importing…'
        : count === 0 ? 'Select What to Import'
          : left === 0 ? 'Upgrade to Import'
            : `Import ${n} Test Tile${n === 1 ? '' : 's'}`;
    };

    const runImport = async () => {
      if (remainingFree() === 0) {
        App.requirePro(`Free accounts hold ${TestTiles.FREE_LIMIT} test tiles. Upgrade to import more.`, 'test_tile_import');
        return;
      }
      st.busy = true;
      drawBar();
      const chosenCols = collections.filter(c => st.cols.has(c.id));
      const chosenProjs = projects.filter(p => st.projs.has(p.id));
      let result;
      try {
        const drafts = [];
        for (const c of chosenCols) drafts.push(...await this.collectionDrafts(c, ctx));
        for (const p of chosenProjs) { const d = await this.projectDraft(p, ctx); if (d) drafts.push(d); }
        result = await this.run(drafts, ctx, remainingFree());
      } catch (e) {
        console.error('[TestTileImport] import failed', e);
        st.busy = false;
        imported = this.importedIds();
        drawLists();
        App.showToast('Could not import: ' + (e.message || e), 5000);
        onDone && onDone();
        return;
      }
      const { created, wanted } = result;
      Track.event('test_tiles_imported', { count: created, collections: chosenCols.length, projects: chosenProjs.length, limited: created < wanted });
      let message = created === 0
        ? 'Nothing new to import. Items need a photo or a glaze to become a tile.'
        : `Added ${created} test tile${created === 1 ? '' : 's'}.`;
      if (created < wanted && created > 0) message += ` ${wanted - created} more didn't fit in the free ${TestTiles.FREE_LIMIT}.`;
      await UI.alert({ title: 'Import Complete', message });
      handle.close();
      onDone && onDone();
    };

    handle = UI.sheet({
      title: 'Import Test Tiles', cancelLabel: 'Cancel', size: 'large', autofocus: false,
      body: `<div class="ti">
        <div class="cm-search ti-search">${UI.icon('search', 16)}<input type="search" id="ti-q" placeholder="Search collections and pieces" aria-label="Search collections and pieces" autocomplete="off"></div>
        <p class="ti-explain">Each item in a collection becomes its own tile, named after the collection, with its photo, glazes, clay and cone. A piece becomes one tile. Your collections and pieces stay as they are.</p>
        <div id="ti-lists"></div>
        <div class="ti-bar">
          <div class="ti-limit" id="ti-limit" hidden></div>
          <button type="button" class="ti-go" id="ti-go">Select What to Import</button>
        </div>
      </div>`,
      onMount: (el) => {
        el.querySelector('#ti-q').oninput = (e) => { st.search = e.target.value; drawLists(); };
        el.querySelector('#ti-go').onclick = runImport;
      },
    });
    drawLists();
  },
};

window.TestTileImport = TestTileImport;
