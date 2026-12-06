// Actions shared by the pieces list and detail screens: delete a piece or collection.
import { Store } from '../core/store.js?v=1a8e3a7010';
import { uuid } from '../data/records.js?v=1a8e3a7010';
import { glazeContext, displayPhoto, glazeImage, photoPath } from '../data/derive.js?v=1a8e3a7010';
import { confirmDialog, toast } from '../ui/overlay.js?v=1a8e3a7010';

const ownerKey = (kind) => (kind === 'project' ? 'project_id' : 'collection_id');

/** Soft-delete a piece or collection together with everything that hangs off it (no confirmation). */
export async function deleteSilently(kind, record) {
  const key = ownerKey(kind);
  const children = ['stage_entries', 'glaze_applications', 'photos', ...(kind === 'collection' ? ['collection_items'] : [])];
  const lists = await Promise.all(children.map((n) => Store.list(n)));
  await Promise.all(children.flatMap((n, i) => lists[i].filter((r) => r[key] === record.id).map((r) => Store.remove(n, r.id))));
  if (kind === 'collection') {
    // item glazes are linked through the item only
    const items = lists[children.indexOf('collection_items')].filter((r) => r.collection_id === record.id);
    const ids = new Set(items.map((i) => i.id));
    const apps = await Store.list('glaze_applications');
    await Promise.all(apps.filter((a) => a.collection_item_id && ids.has(a.collection_item_id)).map((a) => Store.remove('glaze_applications', a.id)));
  }
  await Store.remove(kind === 'project' ? 'projects' : 'collections', record.id);
}

/** Names of glazes whose card picture is borrowed from this project's display photo. */
async function glazesUsingPhoto(project) {
  const ctx = await glazeContext();
  const path = photoPath(displayPhoto(project, ctx.photosByProject[project.id]));
  if (!path) return [];
  return ctx.glazes.filter((g) => !g.display_image_path && !g.display_thumbnail_path && glazeImage(g, ctx) === path).map((g) => g.name);
}

/** Ask first, then delete. Resolves true when deleted. Wording follows the original app. */
export async function deleteRecord(kind, record, { title = 'Delete this item?', projectMessage } = {}) {
  let message;
  if (kind === 'project') {
    const names = await glazesUsingPhoto(record).catch(() => []);
    message = names.length
      ? `This project's photo is currently displayed on ${names.join(', ')}. Deleting it will remove the display photo from ${names.length === 1 ? 'that glaze' : 'those glazes'}. This action cannot be undone.`
      : (projectMessage || 'This project and all its photos, glazes, and stage history will be permanently deleted.');
  } else {
    message = 'This collection and all its items, photos, and glazes will be permanently deleted.';
  }
  const ok = await confirmDialog(title, message, 'Delete', true);
  if (!ok) return false;
  await deleteSilently(kind, record);
  toast('Deleted');
  return true;
}

// ---------- Nhân đôi (2026-12-03) ----------
/** Tên bản sao: bỏ đuôi " (n)" hoặc " (copy)" cũ, rồi lấy số (1), (2)... nhỏ nhất chưa có trong bảng. */
async function copyName(table, name) {
  const base = (name || 'Untitled').replace(/(?:\s*\((?:\d+|copy)\))+$/i, '') || 'Untitled';
  const used = new Set((await Store.list(table)).map((r) => r.name));
  let n = 1;
  while (used.has(`${base} (${n})`)) n++;
  return `${base} (${n})`;
}
const fresh = (row, over) => ({ ...Store.editable(row), ...over, id: uuid(), created_at: new Date().toISOString(), deleted_at: null });

/** Lưu nhiều dòng; lỗi giữa chừng thì xóa mềm những dòng đã lưu, không để bản sao dở. */
async function saveAll(steps) {
  const done = [];
  try {
    for (const [table, row] of steps) { await Store.save(table, row); done.push([table, row.id]); }
  } catch (e) {
    for (const [table, id] of done) await Store.remove(table, id).catch(() => {});
    throw e;
  }
}

/**
 * Nhân đôi một món hoặc collection cùng stage, men, ảnh (ảnh dùng chung file với bản gốc) và item.
 * Tên thêm số (1), (2)... Trả bản ghi mới.
 */
export async function duplicateRecord(kind, record) {
  const key = ownerKey(kind);
  const table = kind === 'project' ? 'projects' : 'collections';
  const [entries, apps, photos, items] = await Promise.all([
    Store.list('stage_entries'), Store.list('glaze_applications'), Store.list('photos'),
    kind === 'collection' ? Store.list('collection_items') : Promise.resolve([]),
  ]);
  const mine = (rows) => rows.filter((r) => r[key] === record.id);
  const newId = uuid();
  const steps = [];
  const itemMap = new Map();
  for (const it of mine(items)) {
    const c = fresh(it, { collection_id: newId });
    itemMap.set(it.id, c.id);
    steps.push(['collection_items', c]);
  }
  for (const en of mine(entries)) steps.push(['stage_entries', fresh(en, { [key]: newId })]);
  const appMap = new Map();
  for (const a of [...mine(apps), ...apps.filter((x) => !x[key] && itemMap.has(x.collection_item_id))]) {
    const c = fresh(a, { [key]: newId, collection_item_id: itemMap.get(a.collection_item_id) ?? null });
    appMap.set(a.id, c.id);
    steps.push(['glaze_applications', c]);
  }
  const photoMap = new Map();
  for (const ph of mine(photos)) {
    const c = fresh(ph, { [key]: newId, glaze_application_id: appMap.get(ph.glaze_application_id) ?? null });
    photoMap.set(ph.id, c.id);
    steps.push(['photos', c]);
  }
  const parent = { ...fresh(record, { name: await copyName(table, record.name) }), id: newId };
  if (kind === 'project' && record.display_photo_id) parent.display_photo_id = photoMap.get(record.display_photo_id) ?? null;
  if (record.hover_photo_id) parent.hover_photo_id = photoMap.get(record.hover_photo_id) ?? null;
  steps.push([table, parent]);
  await saveAll(steps);
  return parent;
}

/** Nhân đôi một men: bản ghi, công thức và ảnh album. */
export async function duplicateGlaze(glaze) {
  const [comps, photos] = await Promise.all([Store.list('glaze_recipe_components'), Store.list('photos')]);
  const copy = fresh(glaze, { name: await copyName('glazes', glaze.name) });
  await saveAll([
    ['glazes', copy],
    ...comps.filter((x) => x.glaze_id === glaze.id).map((c) => ['glaze_recipe_components', fresh(c, { glaze_id: copy.id })]),
    ...photos.filter((x) => x.glaze_id === glaze.id).map((p) => ['photos', fresh(p, { glaze_id: copy.id })]),
  ]);
  return copy;
}

/** Nhân đôi một lò nung (bản sao không được chọn). */
export async function duplicateKiln(kiln) {
  return Store.save('studios', fresh(kiln, { name: await copyName('studios', kiln.name), is_selected: false }));
}

/** Nhân đôi một loại đất: bản ghi, ảnh album và dòng giá (giá nối với đất theo tên). */
export async function duplicateClay(clay) {
  const [photos, costs] = await Promise.all([Store.list('photos'), Store.list('material_costs')]);
  const copy = fresh(clay, { name: await copyName('clays', clay.name) });
  await saveAll([
    ['clays', copy],
    ...costs.filter((m) => (m.category || 'Clay') === 'Clay' && m.material_name === clay.name).map((m) => ['material_costs', fresh(m, { material_name: copy.name })]),
    ...photos.filter((x) => x.clay_id === clay.id).map((p) => ['photos', fresh(p, { clay_id: copy.id })]),
  ]);
  return copy;
}

/** Nhân đôi một test tile cùng ảnh (dùng chung file ảnh). */
export async function duplicateTile(tile) {
  const photos = await Store.list('photos');
  const copy = fresh(tile, { name: tile.name ? await copyName('test_tiles', tile.name) : tile.name, is_favorite: false });
  if (!('deleted_at' in tile)) delete copy.deleted_at; // bảng test_tiles có thể không có cột này
  await saveAll([
    ['test_tiles', copy],
    ...photos.filter((x) => x.test_tile_id === tile.id).map((p) => ['photos', fresh(p, { test_tile_id: copy.id })]),
  ]);
  return copy;
}
