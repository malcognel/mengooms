// Record builders with exactly the ud_* columns the iOS DTOs read and write.
// Web sync pushes IndexedDB rows verbatim, so no extra keys may appear here.
const Records = {
  now: () => new Date().toISOString(),
  uuid: () => crypto.randomUUID(),

  project(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(),
      name: f.name, form: f.form || '', clay_body: f.clay_body || '',
      forming_method: f.forming_method || 'Wheel Thrown', location: f.location || '',
      weight_pounds: f.weight_pounds || 0, weight_ounces: f.weight_ounces || 0,
      weight_kg: f.weight_kg || 0, weight_unit: f.weight_unit || 'lb',
      dim_length: f.dim_length || 0, dim_width: f.dim_width || 0, dim_height: f.dim_height || 0,
      dim_unit: f.dim_unit || 'in',
      customer_tag: f.customer_tag || '', order_number: f.order_number || '',
      notes: f.notes || '',
      display_photo_id: f.display_photo_id || null, final_color: f.final_color || null,
      sale_price: f.sale_price ?? null, is_shared_with_me: f.is_shared_with_me ?? null,
      is_shared_only: f.is_shared_only ?? null,
      studio_name: f.studio_name || '', cone_temp: f.cone_temp || '',
      created_at: f.created_at || t, updated_at: t, deleted_at: null,
    };
  },

  collection(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(),
      name: f.name, form: f.form || '', clay_body: f.clay_body || '',
      forming_method: f.forming_method || 'Wheel Thrown', quantity: f.quantity || 1,
      location: f.location || '', notes: f.notes || '',
      studio_name: f.studio_name || '', cone_temp: f.cone_temp || '',
      weight_pounds: f.weight_pounds || 0, weight_ounces: f.weight_ounces || 0,
      weight_kg: f.weight_kg || 0, weight_unit: f.weight_unit || 'lb',
      all_weights_same: f.all_weights_same !== false,
      dim_length: f.dim_length || 0, dim_width: f.dim_width || 0, dim_height: f.dim_height || 0,
      dim_unit: f.dim_unit || 'in', all_dimensions_same: f.all_dimensions_same !== false,
      is_shared_with_me: f.is_shared_with_me ?? null, is_shared_only: f.is_shared_only ?? null,
      display_photo_item_index: f.display_photo_item_index ?? null,
      created_at: f.created_at || t, updated_at: t, deleted_at: null,
    };
  },

  collectionItem(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(), collection_id: f.collection_id, item_index: f.item_index,
      notes: f.notes || '', stage: f.stage ?? null,
      weight_pounds: f.weight_pounds ?? null, weight_ounces: f.weight_ounces ?? null, weight_kg: f.weight_kg ?? null,
      dim_length: f.dim_length ?? null, dim_width: f.dim_width ?? null, dim_height: f.dim_height ?? null,
      clay_body: f.clay_body ?? null, forming_method: f.forming_method ?? null, form: f.form ?? null,
      cone_temp: f.cone_temp ?? null, sale_price: f.sale_price ?? null,
      image_path: f.image_path ?? null, thumbnail_path: f.thumbnail_path ?? null,
      created_at: t, updated_at: t, deleted_at: null,
    };
  },

  stageEntry(f) {
    const t = this.now();
    return {
      id: this.uuid(), project_id: f.project_id || null, collection_id: f.collection_id || null,
      stage: f.stage, date: f.date || t, location: f.location || '', notes: f.notes || '',
      firing_cone: f.firing_cone || '', kiln_type: f.kiln_type || '',
      created_at: t, updated_at: t, deleted_at: null,
    };
  },

  glazeApplication(f) {
    const t = this.now();
    return {
      id: this.uuid(), project_id: f.project_id || null, collection_id: f.collection_id || null,
      collection_item_id: f.collection_item_id || null, glaze_id: f.glaze_id || null,
      sequence: f.sequence, glaze_location: f.glaze_location, method: f.method,
      dip_time_seconds: f.dip_time_seconds || 0, coats: f.coats || 1,
      notes: f.notes || '', result: '', created_at: t, updated_at: t, deleted_at: null,
    };
  },

  photo(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(), project_id: f.project_id || null, collection_id: f.collection_id || null,
      glaze_application_id: null, stage_entry_id: null, glaze_result_id: null,
      category: f.category || 'Process', captured_at: t, notes: '',
      crop_offset_x: null, crop_offset_y: null, crop_scale: null,
      image_path: f.image_path ?? null, thumbnail_path: f.thumbnail_path ?? null,
      created_at: t, updated_at: t, deleted_at: null,
    };
  },

  // ud_test_tiles (SYNC_CONTRACT §18.1). deleted_at is left out so an upsert can never un-delete a tile.
  TEST_TILE_COLUMNS: ['id', 'name', 'layers', 'clay_body', 'cone_temp', 'atmosphere', 'rating', 'is_favorite', 'notes', 'tested_at', 'created_at', 'updated_at'],

  testTile(f) {
    const t = this.now();
    const rating = Number(f.rating) || 0;
    return {
      id: f.id || this.uuid(), name: f.name || '',
      layers: this.parseLayers(f.layers).map(l => this.testTileLayer(l)),
      clay_body: f.clay_body || '', cone_temp: f.cone_temp || '', atmosphere: f.atmosphere || '',
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
      // Rows saved before is_favorite existed have no value: not a favorite.
      is_favorite: f.is_favorite === true || f.is_favorite === 1 || f.is_favorite === 'true',
      notes: f.notes || '', tested_at: f.tested_at || t,
      created_at: f.created_at || t, updated_at: t,
    };
  },

  parseLayers(l) {
    if (typeof l === 'string') { try { l = JSON.parse(l); } catch { l = []; } }
    return Array.isArray(l) ? l.filter(x => x && typeof x === 'object') : [];
  },

  // §18.2: Dip/Pour record seconds and send coats 1; the other methods record coats and send 0 seconds.
  // The original layer is spread first so optional keys (location, notes) and any key this client
  // doesn't know survive every rewrite of the layers array. location/notes are written only when set.
  testTileLayer(l) {
    const timed = PP.TIMED_METHODS.includes(l.method);
    const out = {
      ...l,
      glaze_id: l.glaze_id || null, glaze_name: l.glaze_name || '', brand: l.brand || '',
      method: l.method || 'Dip',
      dip_time_seconds: timed ? (Number(l.dip_time_seconds) || 0) : 0,
      coats: timed ? 1 : Math.max(1, Number(l.coats) || 1),
    };
    for (const k of ['location', 'notes']) {
      if (typeof out[k] !== 'string' || !out[k].trim()) delete out[k];
    }
    return out;
  },

  // A test tile's photo: an ordinary ud_photos row linked only by test_tile_id (§18.1), category Finished.
  testTilePhoto(f) {
    const rec = this.photo({ id: f.id, category: 'Finished', image_path: f.image_path, thumbnail_path: f.thumbnail_path });
    rec.test_tile_id = f.test_tile_id;
    rec.captured_at = f.captured_at || rec.captured_at;
    delete rec.deleted_at;
    return rec;
  },

  clay(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(), name: f.name, brand: f.brand || '', clay_type: f.clay_type || 'Stoneware',
      cone_temp: f.cone_temp || 'Cone 6', firing_range: f.firing_range || '',
      color_wet: f.color_wet || '', color_fired: f.color_fired || '', shrinkage: f.shrinkage || '',
      is_food_safe: f.is_food_safe !== false, notes: f.notes || '',
      image_path: f.image_path ?? null, thumbnail_path: f.thumbnail_path ?? null,
      last_used_at: f.last_used_at ?? null, created_at: f.created_at || t, updated_at: t, deleted_at: null,
    };
  },

  glaze(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(), name: f.name, brand: f.brand || '', code: f.code || null,
      firing_range: f.firing_range || '', cone_temp: f.cone_temp || 'Cone 6',
      is_food_safe: !!f.is_food_safe, notes: f.notes || '', tags_raw: f.tags_raw || null,
      display_image_path: f.display_image_path ?? null, display_thumbnail_path: f.display_thumbnail_path ?? null,
      display_photo_project_id: null, featured_result_photo_ids_raw: null,
      created_at: f.created_at || t, updated_at: t, deleted_at: null,
    };
  },

  kiln(f) {
    const t = this.now();
    return {
      id: f.id || this.uuid(), name: f.name || 'My Kiln',
      default_cone_temp: f.firing_cone_temp || 'Cone 6',
      bisque_cone_temp: f.bisque_cone_temp || 'Cone 06', firing_cone_temp: f.firing_cone_temp || 'Cone 6',
      firing_type: f.firing_type || 'Oxidation', default_kiln_type: f.default_kiln_type ?? 'Electric',
      is_selected: !!f.is_selected, created_at: f.created_at || t, updated_at: t, deleted_at: null,
    };
  },

  recipeComponent(f) {
    const t = this.now();
    return {
      id: this.uuid(), glaze_id: f.glaze_id, material_name: f.material_name, amount: f.amount,
      unit: f.unit || 'g', sequence: f.sequence, created_at: t, updated_at: t, deleted_at: null,
    };
  },

  componentMaterial(f) {
    const t = this.now();
    return {
      id: this.uuid(), name: f.name, category: f.category || 'Other', is_default: false,
      is_enabled: true, sort_order: f.sort_order || 0, created_at: t, updated_at: t, deleted_at: null,
    };
  },

  materialCost(f) {
    const t = this.now();
    return {
      id: this.uuid(), material_name: f.material_name, cost_per_unit: f.cost_per_unit,
      unit: f.unit || 'lb', category: f.category || 'Clay', created_at: t, updated_at: t, deleted_at: null,
    };
  },
};

// Libraries the creation forms pick from.
const Library = {
  async clays() {
    return (await App.getData('clays')).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  },
  async kilns() {
    return (await App.getData('studios')).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  },
  async glazes() {
    return (await App.getData('glazes')).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  },
  async stages() {
    let rows = [];
    try { rows = await App.getData('stage_configurations'); } catch { rows = []; }
    const configs = rows.length ? this.uniqueStages(rows) : PP.DEFAULT_STAGES.map(s => ({ ...s, id: 'default-' + s.base_name, is_visible: true }));
    return configs.sort((a, b) => a.sort_order - b.sort_order);
  },
  // Two devices can each seed the default stages, leaving two rows per stage. Show one per base_name:
  // the most recently edited, ties broken by id (the same row iOS keeps; iOS also deletes the extras).
  uniqueStages(rows) {
    const keep = new Map();
    for (const r of rows) {
      const cur = keep.get(r.base_name);
      if (!cur) { keep.set(r.base_name, r); continue; }
      const t = Date.parse(r.updated_at || 0) || 0, tc = Date.parse(cur.updated_at || 0) || 0;
      const newer = t !== tc ? t > tc : String(r.id).toUpperCase() < String(cur.id).toUpperCase();
      if (newer) keep.set(r.base_name, r);
    }
    return [...keep.values()];
  },
  sortIndex(configs, baseName) {
    const c = configs.find(x => x.base_name === baseName);
    return c ? c.sort_order : Number.MAX_SAFE_INTEGER;
  },
  shrinkagePercent(clay) {
    const n = parseFloat(String(clay?.shrinkage || '').replace('%', '').trim());
    return Number.isFinite(n) ? n : 0;
  },
  // Glaze component materials: synced rows plus the iOS built-in list. Built-ins that the account doesn't
  // have yet stay virtual (never written) until edited, so they can't duplicate the iPhone's seeded copies.
  async materials() {
    let rows = [];
    try { rows = await App.getData('glaze_component_materials'); } catch { rows = []; }
    const have = new Set(rows.map(r => (r.name || '').toLowerCase()));
    const virtual = PP.DEFAULT_MATERIALS
      .filter(([name]) => !have.has(name.toLowerCase()))
      .map(([name, category], i) => ({ id: 'default:' + name, name, category, is_default: true, is_enabled: true, sort_order: i, virtual: true }));
    return [...rows, ...virtual].sort((a, b) =>
      PP.MATERIAL_CATEGORIES.indexOf(a.category || 'Other') - PP.MATERIAL_CATEGORIES.indexOf(b.category || 'Other')
      || (a.sort_order || 0) - (b.sort_order || 0) || (a.name || '').localeCompare(b.name || ''));
  },

  async saveMaterial(m, patch = {}) {
    const rec = m.virtual
      ? { ...Records.componentMaterial({ name: m.name, category: m.category, sort_order: m.sort_order }), is_default: true }
      : { ...m };
    delete rec.virtual;
    delete rec.user_id;
    Object.assign(rec, patch);
    await App.saveData('glaze_component_materials', rec);
    return rec;
  },

  // Grouped "Select material…" menu over enabled materials.
  materialMenu(anchor, materials, selectedName, onPick) {
    const enabled = materials.filter(m => m.is_enabled !== false);
    const sections = PP.MATERIAL_CATEGORIES.map(cat => ({
      title: cat,
      items: enabled.filter(m => (m.category || 'Other') === cat)
        .map(m => ({ label: m.name, selected: m.name === selectedName, onSelect: () => onPick(m.name) })),
    }));
    if (!sections.some(x => x.items.length)) { App.showToast('No enabled materials. Turn some on in Settings › Glaze Components, or use Custom.'); return; }
    UI.menu(anchor, sections, { align: 'left' });
  },

  clayLabel(c) {
    return c.brand ? `${c.name} — ${c.brand}` : c.name;
  },

  // The New Piece clay menu: Recent (the three most recently used), then one section per firing range, "Other" last.
  claySections(clays, isSelected, onSelect) {
    const item = (c) => ({ label: this.clayLabel(c), selected: !!isSelected(c), onSelect: () => onSelect(c) });
    const recent = clays.filter(c => c.last_used_at)
      .sort((a, b) => new Date(b.last_used_at) - new Date(a.last_used_at)).slice(0, 3);
    const groups = {};
    for (const c of clays) {
      const k = c.firing_range ? c.firing_range : 'Other';
      (groups[k] = groups[k] || []).push(c);
    }
    const keys = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
    return [
      ...(recent.length ? [{ title: 'Recent', items: recent.map(item) }] : []),
      ...keys.map(k => ({ title: k, items: groups[k].map(item) })),
    ];
  },

  // iOS ClayBodyPicker's menu (test tiles, Create a Post): the New Piece sections, then Add New Clay Body,
  // and None while a clay is set. value is the selected clay's name.
  clayPickerSections(clays, value, { onSelect, onAddNew, onNone }) {
    const v = (value || '').toLowerCase();
    return [
      ...this.claySections(clays, (c) => !!v && (c.name || '').toLowerCase() === v, onSelect),
      { items: [
        { label: '+ Add New Clay Body', onSelect: onAddNew },
        ...(value ? [{ label: 'None', onSelect: onNone }] : []),
      ] },
    ];
  },

  // Picking a clay sets its last-used date, which feeds the Recent section (as on iOS and New Piece).
  markClayUsed(clay) {
    if (!clay || !clay.id) return;
    clay.last_used_at = new Date().toISOString();
    const rec = { ...clay };
    delete rec.user_id;
    App.saveData('clays', rec).catch(() => {});
  },

  // The New Piece Clay Body control: a picker over the clay library (a text field while the library is empty)
  // and a + that opens New Clay. Ids: `${id}` (picker), `${id}-text` (text field), `${id}-new` (+).
  // `value` is the clay name; a name that isn't in the library still shows as the current selection.
  // Like iOS ClayBodyPicker, "Select…" or the clay name shows in the accent colour.
  clayFieldHtml(id, clays, value, inputAttrs = '') {
    const control = clays.length
      ? `<button type="button" class="ios-picker is-accent" id="${id}" aria-label="Clay body"><span class="ios-picker-text">${UI.escape(value || 'Select…')}</span>${UI.icon('chevrons', 11)}</button>`
      : `<input class="ios-input" id="${id}-text" placeholder="Stoneware…" value="${UI.escape(value)}" aria-label="Clay body" ${inputAttrs}>`;
    return `${control}<button type="button" class="ios-icon-btn" id="${id}-new" aria-label="New clay">${UI.icon('plusCircle', 22)}</button>`;
  },

  // New Piece's starting clay (Settings > Defaults > Default Clay, skipped for "I use multiple"), matched to the
  // library loosely (case, hyphens, brand prefix). Returns { clay, name }: clay is null when nothing matched.
  defaultClay(clays) {
    const saved = Prefs.get('onboardingDefaultClay') || '';
    if (!saved || saved === 'I use multiple') return null;
    const norm = (v) => (v || '').toLowerCase().replace(/-/g, '');
    const ns = norm(saved);
    const match = clays.find(c => (c.name || '').toLowerCase() === saved.toLowerCase())
      || clays.find(c => norm(c.name).includes(ns) || ns.includes(norm(c.name)) || norm(`${c.brand} ${c.name}`).includes(ns));
    return match ? { clay: match, name: match.name } : { clay: null, name: saved };
  },

  // New Piece's starting kiln: the selected one, else the first.
  defaultKiln(kilns) {
    return kilns.find(k => k.is_selected) || kilns[0] || null;
  },

  // The New Piece Kiln control: "name · firing cone" picker, or "Create a Kiln" when there are none.
  // Ids: `${id}` (picker), `${id}-create` (Create a Kiln).
  kilnFieldHtml(id, kilns, kiln) {
    return kilns.length
      ? `<button type="button" class="ios-picker" id="${id}" aria-label="Kiln"><span class="ios-picker-text">${UI.escape(kiln ? `${kiln.name} · ${kiln.firing_cone_temp}` : 'None')}</span>${UI.icon('chevrons', 11)}</button>`
      : `<button type="button" class="ios-link-btn" id="${id}-create">Create a Kiln</button>`;
  },

  // The New Piece kiln menu: None, then each kiln as "name · firing cone".
  kilnSections(kilns, kiln, onPick) {
    return [{ items: [
      { label: 'None', selected: !kiln, onSelect: () => onPick(null) },
      ...kilns.map(k => ({ label: `${k.name} · ${k.firing_cone_temp}`, selected: !!kiln && kiln.id === k.id, onSelect: () => onPick(k) })),
    ] }];
  },
};

window.Records = Records;
window.Library = Library;
