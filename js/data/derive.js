// Values computed across tables: display photos, stages, glaze images, combinations, test tile text.
import { Store } from '../core/store.js?v=5e0d3239bc';
import { esc } from '../core/dom.js?v=5e0d3239bc';
import { TIMED_METHODS, COATED_METHODS, STAGE_COLOR_VAR } from './constants.js?v=5e0d3239bc';

export const time = (row, key = 'captured_at') => new Date(row[key] || row.created_at || 0).getTime();

/** Khóa sắp xếp ảnh: thứ tự đã kéo (sort_order, mili giây) nếu có, không thì thời gian chụp. Ảnh mới thêm luôn nằm cuối. */
export const photoKey = (p) => (Number.isFinite(p?.sort_order) ? p.sort_order : time(p));
export const byPhotoOrder = (a, b) => photoKey(a) - photoKey(b);

export function indexBy(rows) {
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}

function groupBy(rows, key) {
  const out = {};
  for (const r of rows) {
    if (!r[key]) continue;
    (out[r[key]] ||= []).push(r);
  }
  return out;
}

// ---------- Photos ----------
/** The photo shown for a piece or collection: the chosen one, else the newest Finished, else the oldest. */
export function displayPhoto(owner, photos) {
  if (!photos?.length) return null;
  const chosen = owner.display_photo_id && photos.find((p) => p.id === owner.display_photo_id);
  if (chosen) return chosen;
  const finished = photos.filter((p) => p.category === 'Finished').sort((a, b) => time(b) - time(a));
  return finished[0] || [...photos].sort(byPhotoOrder)[0];
}

export const latestPhoto = (photos) => (photos?.length ? [...photos].sort((a, b) => time(b) - time(a))[0] : null);
export const photoPath = (p) => p && (p.thumbnail_path || p.image_path);
export const photoFull = (p) => p && (p.image_path || p.thumbnail_path);

// ---------- Stages ----------
const latestEntry = (entries) => (entries?.length ? [...entries].sort((a, b) => new Date(b.date) - new Date(a.date))[0] : null);
export const projectStage = (entries) => latestEntry(entries)?.stage ?? null;

export function itemStages(items, entries) {
  const fallback = projectStage(entries) || 'Project';
  return [...(items || [])].sort((a, b) => a.item_index - b.item_index).map((i) => i.stage || fallback);
}

export function stageConfig(stages, raw) {
  return stages.find((s) => s.base_name === raw)
    || { base_name: raw, display_name: raw || '', color_category: 'active', sort_order: 999, stage_type: 'generic' };
}

/** Coloured stage pill. `count` adds a leading number (used on collections). */
export function stageChip(stages, raw, { count = null } = {}) {
  if (!raw) return '';
  const c = stageConfig(stages, raw);
  const color = STAGE_COLOR_VAR[c.color_category] || 'var(--cobalt)';
  return `<span class="stage-chip" style="--sc:${color}">${count !== null ? `<strong>${count}</strong> ` : ''}${esc(c.display_name || raw)}</span>`;
}

export function nextStage(stages, raw) {
  const visible = stages.filter((s) => s.is_visible !== false).sort((a, b) => a.sort_order - b.sort_order);
  const i = visible.findIndex((s) => s.base_name === raw);
  return i < 0 ? visible[0] || null : visible[i + 1] || null;
}

export function sortIndex(stages, baseName) {
  return stages.find((s) => s.base_name === baseName)?.sort_order ?? Number.MAX_SAFE_INTEGER;
}

// ---------- Glazes ----------
export const glazeTags = (glaze) => (glaze.tags_raw || '').split(',').map((t) => t.trim()).filter(Boolean);

/** "Dip · 3 sec · Inside" / "Brush · 2 coats · Rim". */
export function applicationSummary(a) {
  const parts = [a.method || 'Dip'];
  if (TIMED_METHODS.includes(a.method) && a.dip_time_seconds > 0) parts.push(`${a.dip_time_seconds} sec`);
  if (COATED_METHODS.includes(a.method)) parts.push(`${a.coats || 1} coat${(a.coats || 1) === 1 ? '' : 's'}`);
  if (a.glaze_location) parts.push(a.glaze_location);
  return parts.join(' · ');
}

/** Everything the glaze screens need, loaded once and indexed. */
export async function glazeContext() {
  const d = await Store.load(
    'glazes', 'glaze_applications', 'projects', 'collections', 'collection_items', 'photos',
    'studios', 'glaze_recipe_components', 'persisted_glaze_combos', 'stage_entries', 'test_tiles', 'clays',
  );
  return {
    ...d,
    glazesById: indexBy(d.glazes),
    projectsById: indexBy(d.projects),
    collectionsById: indexBy(d.collections),
    itemsById: indexBy(d.collection_items),
    appsByGlaze: groupBy(d.glaze_applications, 'glaze_id'),
    appsByProject: groupBy(d.glaze_applications, 'project_id'),
    appsByCollection: groupBy(d.glaze_applications, 'collection_id'),
    appsByItem: groupBy(d.glaze_applications, 'collection_item_id'),
    photosByProject: groupBy(d.photos, 'project_id'),
    photosByCollection: groupBy(d.photos, 'collection_id'),
    photosByApp: groupBy(d.photos, 'glaze_application_id'),
    photosByGlazeResult: groupBy(d.photos, 'glaze_result_id'),
    photosByTile: groupBy(d.photos, 'test_tile_id'),
    photosByClay: groupBy(d.photos, 'clay_id'),
    itemsByCollection: groupBy(d.collection_items, 'collection_id'),
    componentsByGlaze: groupBy(d.glaze_recipe_components, 'glaze_id'),
    stagesByProject: groupBy(d.stage_entries, 'project_id'),
    stagesByCollection: groupBy(d.stage_entries, 'collection_id'),
  };
}

/** Đường dẫn ảnh nhỏ của từng men (id → path) để hiện thumbnail trong danh sách chọn men. */
export async function glazeThumbs(glazes) {
  if (!glazes.length) return {};
  const ctx = await glazeContext();
  const out = {};
  for (const g of glazes) out[g.id] = glazeImage(g, ctx, 'thumb') || '';
  return out;
}

/** Tìm đất theo tên (không phân biệt hoa thường). */
export const clayByName = (name, ctx) => {
  const n = String(name || '').trim().toLowerCase();
  return n ? (ctx.clays || []).find((c) => String(c.name || '').trim().toLowerCase() === n) || null : null;
};

/** Ảnh nhỏ của đất: ảnh chính, không có thì ảnh đầu album. */
export function clayImage(clay, ctx) {
  if (!clay) return '';
  const own = clay.thumbnail_path || clay.image_path;
  if (own) return own;
  const first = [...(ctx.photosByClay?.[clay.id] || [])].sort(byPhotoOrder)[0];
  return first ? photoPath(first) || '' : '';
}

/** Tìm men theo id (nếu còn) hoặc tên. */
export const glazeByRef = (id, name, ctx) => {
  if (id && ctx.glazesById[id]) return ctx.glazesById[id];
  const n = String(name || '').trim().toLowerCase();
  return n ? ctx.glazes.find((g) => String(g.name || '').trim().toLowerCase() === n) || null : null;
};

/** Ảnh nhỏ của men, nhớ theo ctx để vẽ nhiều thẻ không quét lại. */
export function glazeThumbCached(glaze, ctx) {
  const m = (ctx._glazeThumb ||= new Map());
  if (!m.has(glaze.id)) m.set(glaze.id, glazeImage(glaze, ctx, 'thumb') || '');
  return m.get(glaze.id);
}

/** The picture for a glaze card: its own, else a piece it was used on, else its newest test tile. */
export function glazeImage(glaze, ctx, size = 'thumb') {
  const pick = size === 'full' ? photoFull : photoPath; // thẻ lớn dùng ảnh gốc cho nét
  const own = size === 'full' ? glaze.display_image_path || glaze.display_thumbnail_path : glaze.display_thumbnail_path || glaze.display_image_path;
  if (own) return own;
  const projects = (ctx.appsByGlaze[glaze.id] || []).map((a) => ctx.projectsById[a.project_id]).filter(Boolean);
  const pinned = glaze.display_photo_project_id && projects.find((p) => p.id === glaze.display_photo_project_id);
  const pinnedPath = pinned && pick(displayPhoto(pinned, ctx.photosByProject[pinned.id]));
  if (pinnedPath) return pinnedPath;
  for (const p of projects) {
    const path = pick(displayPhoto(p, ctx.photosByProject[p.id]));
    if (path) return path;
  }
  return pick(newestTilePhoto(tilesForGlaze(glaze, ctx), ctx));
}

/** Ordered glaze-name sequences of two or more layers, with where each was used. */
export function combinations(ctx) {
  const map = new Map();
  const nameOf = (a) => ctx.glazesById[a.glaze_id]?.name;
  const namesFor = (apps) => [...apps].sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).map(nameOf).filter(Boolean);
  const entry = (names) => {
    const key = names.join('||');
    if (!map.has(key)) map.set(key, { key, names, projects: [], items: [], tiles: [], persisted: null });
    return map.get(key);
  };
  for (const p of ctx.projects) {
    const names = namesFor(ctx.appsByProject[p.id] || []);
    if (names.length >= 2) entry(names).projects.push(p);
  }
  for (const it of ctx.collection_items) {
    const own = ctx.appsByItem[it.id] || [];
    const apps = own.length ? own : (ctx.appsByCollection[it.collection_id] || []).filter((a) => !a.collection_item_id);
    const names = namesFor(apps);
    if (names.length >= 2) entry(names).items.push(it);
  }
  for (const t of ctx.test_tiles) {
    const names = tileLayers(t).map((l) => l.glaze_name).filter(Boolean);
    if (names.length >= 2) entry(names).tiles.push(t);
  }
  for (const pc of ctx.persisted_glaze_combos) {
    const names = (pc.glaze_names_raw || '').split('||').filter(Boolean);
    if (names.length) entry(names).persisted = pc;
  }
  const combos = [...map.values()];
  for (const c of combos) {
    c.projects.sort((a, b) => time(b, 'created_at') - time(a, 'created_at'));
    c.tiles.sort((a, b) => time(b, 'tested_at') - time(a, 'tested_at'));
    c.collections = [...new Set(c.items.map((i) => i.collection_id))].map((id) => ctx.collectionsById[id]).filter(Boolean);
    c.total = c.projects.length + c.items.length;
    c.name = c.persisted?.custom_name || '';
  }
  return combos.sort((a, b) => b.total - a.total);
}

export function comboImage(c, ctx, size = 'thumb') {
  const pick = size === 'full' ? photoFull : photoPath;
  for (const p of c.projects) {
    const path = pick(displayPhoto(p, ctx.photosByProject[p.id]));
    if (path) return path;
  }
  const item = c.items.find((i) => i.thumbnail_path || i.image_path);
  if (item) return size === 'full' ? item.image_path || item.thumbnail_path : item.thumbnail_path || item.image_path;
  for (const col of c.collections) {
    const path = pick(displayPhoto(col, ctx.photosByCollection[col.id]));
    if (path) return path;
  }
  return pick(newestTilePhoto(c.tiles, ctx));
}

// ---------- Test tiles ----------
export function tileLayers(t) {
  let layers = t?.layers;
  if (typeof layers === 'string') { try { layers = JSON.parse(layers); } catch { layers = []; } }
  return Array.isArray(layers) ? layers : [];
}

/** "3x Ivy" (several coats), "Ivy · 3s dip" (timed), otherwise "Ivy". */
export function layerLabel(l) {
  const name = l.glaze_name || 'Glaze';
  if (TIMED_METHODS.includes(l.method)) return l.dip_time_seconds > 0 ? `${name} · ${l.dip_time_seconds}s ${String(l.method).toLowerCase()}` : name;
  return (l.coats || 1) > 1 ? `${l.coats}x ${name}` : name;
}

/** "Dip · 3 sec" or "Brush · 3 coats", plus " · Top Half" when a location is set. */
export function layerDetail(l) {
  const method = l.method || 'Dip';
  const coats = Number(l.coats) || 1;
  const base = TIMED_METHODS.includes(method) ? `${method} · ${Number(l.dip_time_seconds) || 0} sec` : `${method} · ${coats} coat${coats === 1 ? '' : 's'}`;
  const loc = (l.location || '').trim();
  return loc ? `${base} · ${loc}` : base;
}

/** The tile's name, else its layers last-applied first joined with " over ", else "Untitled tile". */
export function tileTitle(t) {
  if ((t.name || '').trim()) return t.name.trim();
  const labels = tileLayers(t).map(layerLabel);
  return labels.length ? labels.reverse().join(' over ') : 'Untitled tile';
}

export const tilePhotos = (t, ctx) => [...(ctx.photosByTile[t.id] || [])].sort(byPhotoOrder);

/** A layer matches by glaze id when that id is a known glaze, otherwise by name ignoring case. */
function layerMatchesGlaze(l, glaze, ctx) {
  if (l.glaze_id && ctx.glazesById[l.glaze_id]) return l.glaze_id === glaze.id;
  return !!glaze.name && (l.glaze_name || '').trim().toLowerCase() === glaze.name.trim().toLowerCase();
}

export const tilesForGlaze = (glaze, ctx) =>
  ctx.test_tiles.filter((t) => tileLayers(t).some((l) => layerMatchesGlaze(l, glaze, ctx))).sort((a, b) => time(b, 'tested_at') - time(a, 'tested_at'));

function newestTilePhoto(tiles, ctx) {
  for (const t of [...tiles].sort((a, b) => time(b, 'tested_at') - time(a, 'tested_at'))) {
    const photo = tilePhotos(t, ctx)[0];
    if (photo) return photo;
  }
  return null;
}
