// Cross-table helpers that mirror computed properties on the iOS models.
const Data = {
  async load(tables) {
    const out = {};
    await Promise.all(tables.map(async (t) => {
      try { out[t] = (await App.getData(t)).filter(r => !r.deleted_at); } catch { out[t] = []; }
    }));
    return out;
  },

  byId(rows) {
    const m = {};
    for (const r of rows) m[r.id] = r;
    return m;
  },

  group(rows, key) {
    const m = {};
    for (const r of rows) {
      const k = r[key];
      if (!k) continue;
      (m[k] = m[k] || []).push(r);
    }
    return m;
  },

  time(r, key = 'captured_at') {
    return new Date(r[key] || r.created_at || 0).getTime();
  },

  // Project.displayPhoto: chosen photo, else latest Finished, else oldest.
  displayPhoto(owner, photos) {
    if (!photos || !photos.length) return null;
    if (owner.display_photo_id) {
      const chosen = photos.find(p => p.id === owner.display_photo_id);
      if (chosen) return chosen;
    }
    const finished = photos.filter(p => p.category === 'Finished').sort((a, b) => this.time(b) - this.time(a));
    if (finished.length) return finished[0];
    return photos.slice().sort((a, b) => this.time(a) - this.time(b))[0];
  },

  // Project.latestPhoto: newest by captured_at.
  latestPhoto(photos) {
    if (!photos || !photos.length) return null;
    return photos.slice().sort((a, b) => this.time(b) - this.time(a))[0];
  },

  // Glaze.resolvedThumbnailData / resolvedDisplayImageData.
  // Returns { kind, id, path } for Images.tag, or null.
  glazeImage(glaze, ctx, size = 'thumb') {
    const own = size === 'full' ? (glaze.display_image_path || glaze.display_thumbnail_path) : (glaze.display_thumbnail_path || glaze.display_image_path);
    if (own) return { kind: 'glaze', id: glaze.id, path: own };
    const apps = ctx.appsByGlaze[glaze.id] || [];
    const projects = apps.map(a => ctx.projectsById[a.project_id]).filter(Boolean);
    const photoOf = (p) => {
      const ph = this.displayPhoto(p, ctx.photosByProject[p.id]);
      return ph ? { kind: 'photo', id: ph.id, path: ph.thumbnail_path || ph.image_path } : null;
    };
    if (glaze.display_photo_project_id) {
      const pinned = projects.find(p => p.id === glaze.display_photo_project_id);
      const hit = pinned && photoOf(pinned);
      if (hit) return hit;
    }
    for (const p of projects) {
      const hit = photoOf(p);
      if (hit) return hit;
    }
    // §18.5: no display photo → the newest matching test tile's first photo.
    const tilePhoto = this.newestTilePhoto(this.tilesForGlaze(glaze, ctx), ctx);
    if (tilePhoto) return { kind: 'photo', id: tilePhoto.id, path: tilePhoto.thumbnail_path || tilePhoto.image_path };
    return { kind: 'glaze', id: glaze.id, path: null };
  },

  // Everything the Glazes screens need, indexed.
  async glazeContext() {
    const d = await this.load(['glazes', 'glaze_applications', 'projects', 'collections', 'collection_items', 'photos', 'studios', 'glaze_recipe_components', 'persisted_glaze_combos', 'stage_entries', 'test_tiles']);
    return {
      ...d,
      glazesById: this.byId(d.glazes),
      projectsById: this.byId(d.projects),
      collectionsById: this.byId(d.collections),
      itemsById: this.byId(d.collection_items),
      appsByGlaze: this.group(d.glaze_applications, 'glaze_id'),
      appsByProject: this.group(d.glaze_applications, 'project_id'),
      appsByCollection: this.group(d.glaze_applications, 'collection_id'),
      appsByItem: this.group(d.glaze_applications, 'collection_item_id'),
      photosByProject: this.group(d.photos, 'project_id'),
      photosByCollection: this.group(d.photos, 'collection_id'),
      photosByApp: this.group(d.photos, 'glaze_application_id'),
      photosByGlazeResult: this.group(d.photos, 'glaze_result_id'),
      photosByTile: this.group(d.photos, 'test_tile_id'),
      itemsByCollection: this.group(d.collection_items, 'collection_id'),
      componentsByGlaze: this.group(d.glaze_recipe_components, 'glaze_id'),
      stagesByProject: this.group(d.stage_entries, 'project_id'),
      stagesByCollection: this.group(d.stage_entries, 'collection_id'),
    };
  },

  tags(glaze) {
    return (glaze.tags_raw || '').split(',').map(t => t.trim()).filter(Boolean);
  },

  // GlazeApplication summary, e.g. "Dip · 3 sec · Inside" / "Brush · 2 coats · Rim".
  appSummary(a) {
    const parts = [a.method || 'Dip'];
    if (PP.TIMED_METHODS.includes(a.method) && a.dip_time_seconds > 0) parts.push(`${a.dip_time_seconds} sec`);
    if (PP.COATED_METHODS.includes(a.method)) parts.push(`${a.coats || 1} coat${(a.coats || 1) === 1 ? '' : 's'}`);
    if (a.glaze_location) parts.push(a.glaze_location);
    return parts.join(' · ');
  },

  // Strip server-only keys before re-saving a row fetched from Supabase.
  editable(row) {
    const r = { ...row };
    delete r.user_id;
    return r;
  },

  // Combinations: ordered glaze-name sequences of 2+ layers (GlazeLibraryView.combinations).
  combinations(ctx) {
    const map = new Map();
    const nameOf = (a) => (ctx.glazesById[a.glaze_id] || {}).name;
    const keyFor = (apps) => apps.slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).map(nameOf).filter(Boolean);
    const entry = (names) => {
      const key = names.join('||');
      if (!map.has(key)) map.set(key, { key, names, projects: [], items: [], tiles: [], persisted: null });
      return map.get(key);
    };
    for (const p of ctx.projects) {
      const names = keyFor(ctx.appsByProject[p.id] || []);
      if (names.length >= 2) entry(names).projects.push(p);
    }
    for (const it of ctx.collection_items) {
      const own = ctx.appsByItem[it.id] || [];
      const apps = own.length ? own : (ctx.appsByCollection[it.collection_id] || []).filter(a => !a.collection_item_id);
      const names = keyFor(apps);
      if (names.length >= 2) entry(names).items.push(it);
    }
    // §18.5: a tile with 2+ layers joins the combination keyed by its layer glaze_names, in order.
    for (const t of ctx.test_tiles || []) {
      const names = this.tileLayers(t).map(l => l.glaze_name).filter(Boolean);
      if (names.length >= 2) entry(names).tiles.push(t);
    }
    for (const pc of ctx.persisted_glaze_combos) {
      const names = (pc.glaze_names_raw || '').split('||').filter(Boolean);
      if (!names.length) continue;
      entry(names).persisted = pc;
    }
    const combos = [...map.values()];
    for (const c of combos) {
      c.projects.sort((a, b) => this.time(b, 'created_at') - this.time(a, 'created_at'));
      c.tiles.sort((a, b) => this.time(b, 'tested_at') - this.time(a, 'tested_at'));
      c.collections = [...new Set(c.items.map(i => i.collection_id))].map(id => ctx.collectionsById[id]).filter(Boolean);
      c.total = c.projects.length + c.items.length;
      c.name = (c.persisted && c.persisted.custom_name) || '';
    }
    return combos.sort((a, b) => b.total - a.total);
  },

  // ---------- Stages ----------
  latestEntry(entries) {
    if (!entries || !entries.length) return null;
    return entries.slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  },

  projectStage(entries) {
    const e = this.latestEntry(entries);
    return e ? e.stage : null;
  },

  // Collection.effectiveItemStageRaws
  itemStages(col, items, entries) {
    const fallback = this.projectStage(entries) || 'Project';
    return (items || []).slice().sort((a, b) => a.item_index - b.item_index).map(i => i.stage || fallback);
  },

  collectionStage(col, items, entries) {
    const raws = this.itemStages(col, items, entries);
    return raws.length ? raws[0] : (this.projectStage(entries) || 'Project');
  },

  stageConfig(stages, raw) {
    return stages.find(s => s.base_name === raw) || { base_name: raw, display_name: raw || '', color_category: 'active', sort_order: 999, stage_type: 'generic' };
  },

  stageChip(stages, raw, { count = null } = {}) {
    if (!raw) return '';
    const c = this.stageConfig(stages, raw);
    const color = PP.STAGE_COLOR_VAR[c.color_category] || 'var(--cobalt)';
    return `<span class="stage-chip" style="--sc:${color}">${count !== null ? `<strong>${count}</strong> ` : ''}${UI.escape(c.display_name || raw)}</span>`;
  },

  nextStage(stages, raw) {
    const visible = stages.filter(s => s.is_visible !== false).sort((a, b) => a.sort_order - b.sort_order);
    const i = visible.findIndex(s => s.base_name === raw);
    if (i < 0) return visible[0] || null;
    return visible[i + 1] || null;
  },

  comboImage(c, ctx) {
    for (const p of c.projects) {
      const ph = this.displayPhoto(p, ctx.photosByProject[p.id]);
      if (ph) return { kind: 'photo', id: ph.id, path: ph.thumbnail_path || ph.image_path };
    }
    const it = c.items.find(i => i.thumbnail_path || i.image_path);
    if (it) return { kind: 'item', id: it.id, path: it.thumbnail_path || it.image_path };
    for (const col of c.collections) {
      const ph = this.displayPhoto(col, ctx.photosByCollection[col.id]);
      if (ph) return { kind: 'photo', id: ph.id, path: ph.thumbnail_path || ph.image_path };
    }
    const tp = this.newestTilePhoto(c.tiles || [], ctx);
    if (tp) return { kind: 'photo', id: tp.id, path: tp.thumbnail_path || tp.image_path };
    return null;
  },

  // ---------- Test tiles (SYNC_CONTRACT §18) ----------
  tileLayers(t) {
    let l = t && t.layers;
    if (typeof l === 'string') { try { l = JSON.parse(l); } catch { l = []; } }
    return Array.isArray(l) ? l : [];
  },

  // "3x Ivy" (coats > 1), "Ivy · 3s dip" (dip/pour with seconds), otherwise "Ivy".
  layerLabel(l) {
    const name = l.glaze_name || 'Glaze';
    if (PP.TIMED_METHODS.includes(l.method)) return l.dip_time_seconds > 0 ? `${name} · ${l.dip_time_seconds}s ${String(l.method).toLowerCase()}` : name;
    return (l.coats || 1) > 1 ? `${l.coats}x ${name}` : name;
  },

  // iOS TestTileLayer.detail: "Dip · 3 sec" for dip/pour, otherwise "Brush · 3 coats", then " · Top Half" when a location is set.
  layerDetail(l) {
    const method = l.method || 'Dip';
    const coats = Number(l.coats) || 1;
    const base = PP.TIMED_METHODS.includes(method) ? `${method} · ${Number(l.dip_time_seconds) || 0} sec`
      : `${method} · ${coats} coat${coats === 1 ? '' : 's'}`;
    const loc = (l.location || '').trim();
    return loc ? `${base} · ${loc}` : base;
  },

  // name, else layer labels last-applied first joined with " over ", else "Untitled tile".
  tileTitle(t) {
    if ((t.name || '').trim()) return t.name.trim();
    const labels = this.tileLayers(t).map(l => this.layerLabel(l));
    return labels.length ? labels.reverse().join(' over ') : 'Untitled tile';
  },

  // Photos in captured_at order (oldest first, the order the user picked them).
  tilePhotos(t, ctx) {
    return ((ctx.photosByTile || {})[t.id] || []).slice().sort((a, b) => this.time(a) - this.time(b));
  },

  // Layer matches the glaze by glaze_id when that id is a known glaze; otherwise by name, ignoring case.
  layerMatchesGlaze(l, glaze, ctx) {
    if (l.glaze_id && ctx.glazesById && ctx.glazesById[l.glaze_id]) return l.glaze_id === glaze.id;
    return !!glaze.name && (l.glaze_name || '').trim().toLowerCase() === glaze.name.trim().toLowerCase();
  },

  tilesForGlaze(glaze, ctx) {
    return (ctx.test_tiles || []).filter(t => this.tileLayers(t).some(l => this.layerMatchesGlaze(l, glaze, ctx)))
      .sort((a, b) => this.time(b, 'tested_at') - this.time(a, 'tested_at'));
  },

  newestTilePhoto(tiles, ctx) {
    const sorted = tiles.slice().sort((a, b) => this.time(b, 'tested_at') - this.time(a, 'tested_at'));
    for (const t of sorted) {
      const ph = this.tilePhotos(t, ctx)[0];
      if (ph) return ph;
    }
    return null;
  },
};

window.Data = Data;
