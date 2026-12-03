// Actions shared by the pieces list and detail screens: delete a piece or collection.
import { Store } from '../core/store.js?v=01df74404a';
import { glazeContext, displayPhoto, glazeImage, photoPath } from '../data/derive.js?v=01df74404a';
import { confirmDialog, toast } from '../ui/overlay.js?v=01df74404a';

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
