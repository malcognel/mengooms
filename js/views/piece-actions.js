// Actions shared by the pieces list and detail screens: delete a piece or collection.
import { Store } from '../core/store.js?v=343e9394da';
import { uuid } from '../data/records.js?v=343e9394da';
import { glazeContext, displayPhoto, glazeImage, photoPath } from '../data/derive.js?v=343e9394da';
import { confirmDialog, toast } from '../ui/overlay.js?v=343e9394da';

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
const copyName = (name) => `${name || 'Untitled'} (copy)`;
const fresh = (row, over) => ({ ...Store.editable(row), ...over, id: uuid(), created_at: new Date().toISOString(), deleted_at: null });

/**
 * Nhân đôi một món hoặc collection cùng stage, men, ảnh (ảnh dùng chung file với bản gốc) và item.
 * Tên thêm " (copy)". Trả bản ghi mới.
 */
export async function duplicateRecord(kind, record) {
  const key = ownerKey(kind);
  const table = kind === 'project' ? 'projects' : 'collections';
  const [entries, apps, photos, items] = await Promise.all([
    Store.list('stage_entries'), Store.list('glaze_applications'), Store.list('photos'),
    kind === 'collection' ? Store.list('collection_items') : Promise.resolve([]),
  ]);
  const mine = (rows) => rows.filter((r) => r[key] === record.id);
  const copy = await Store.save(table, fresh(record, { name: copyName(record.name) }));
  const itemMap = new Map();
  for (const it of mine(items)) {
    const c = fresh(it, { collection_id: copy.id });
    itemMap.set(it.id, c.id);
    await Store.save('collection_items', c);
  }
  for (const en of mine(entries)) await Store.save('stage_entries', fresh(en, { [key]: copy.id }));
  const ownApps = [...mine(apps), ...apps.filter((a) => !a[key] && itemMap.has(a.collection_item_id))];
  for (const a of ownApps) await Store.save('glaze_applications', fresh(a, { [key]: copy.id, collection_item_id: itemMap.get(a.collection_item_id) ?? a.collection_item_id ?? null }));
  const photoMap = new Map();
  for (const ph of mine(photos)) {
    const c = fresh(ph, { [key]: copy.id, glaze_application_id: null });
    photoMap.set(ph.id, c.id);
    await Store.save('photos', c);
  }
  const fix = {};
  if (kind === 'project' && record.display_photo_id && photoMap.has(record.display_photo_id)) fix.display_photo_id = photoMap.get(record.display_photo_id);
  if (record.hover_photo_id && photoMap.has(record.hover_photo_id)) fix.hover_photo_id = photoMap.get(record.hover_photo_id);
  if (Object.keys(fix).length) await Store.save(table, { ...Store.editable(copy), ...fix });
  return copy;
}

/** Nhân đôi một men: bản ghi, công thức và ảnh album. */
export async function duplicateGlaze(glaze) {
  const [comps, photos] = await Promise.all([Store.list('glaze_recipe_components'), Store.list('photos')]);
  const copy = await Store.save('glazes', fresh(glaze, { name: copyName(glaze.name) }));
  for (const c of comps.filter((x) => x.glaze_id === glaze.id)) await Store.save('glaze_recipe_components', fresh(c, { glaze_id: copy.id }));
  for (const p of photos.filter((x) => x.glaze_id === glaze.id)) await Store.save('photos', fresh(p, { glaze_id: copy.id }));
  return copy;
}

/** Nhân đôi một lò nung (bản sao không được chọn). */
export async function duplicateKiln(kiln) {
  return Store.save('studios', fresh(kiln, { name: copyName(kiln.name), is_selected: false }));
}
