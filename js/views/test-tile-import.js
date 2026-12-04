// Import Test Tiles: copy collection items and pieces into test tiles. Sources are read, never changed.
// A tile gets the id of its source item or piece, so importing twice never duplicates.
// Left out on purpose (internal build): the Free-plan limit, the "existing users" cutoff, the tab banner.
import { esc } from '../core/dom.js?v=429828a99b';
import { Store } from '../core/store.js?v=429828a99b';
import { Images } from '../core/images.js?v=429828a99b';
import { Records } from '../data/records.js?v=429828a99b';
import { time, latestPhoto } from '../data/derive.js?v=429828a99b';
import { icon } from '../ui/icons.js?v=429828a99b';
import { openSheet, alertDialog, toast } from '../ui/overlay.js?v=429828a99b';

const KEY = 'pp_test_tile_imported_source_ids';

const importedIds = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return new Set((Array.isArray(v) ? v : []).map((x) => String(x).toLowerCase()));
  } catch { return new Set(); }
};
const remember = (ids) => {
  const all = importedIds();
  ids.forEach((id) => all.add(String(id).toLowerCase()));
  try { localStorage.setItem(KEY, JSON.stringify([...all].sort())); } catch { /* private mode */ }
};
const isImported = (id, ctx, done = importedIds()) => done.has(String(id).toLowerCase())
  || (ctx.test_tiles || []).some((t) => String(t.id).toLowerCase() === String(id).toLowerCase());
const looksLikeTiles = (name) => ['test', 'tile', 'sample', 'swatch'].some((w) => (name || '').toLowerCase().includes(w));

const sorted = (apps) => (apps || []).slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
const itemsOf = (col, ctx) => (ctx.itemsByCollection[col.id] || []).slice().sort((a, b) => a.item_index - b.item_index);
const itemApps = (item, ctx) => sorted(ctx.appsByItem[item.id]);
const colApps = (col, ctx) => sorted((ctx.appsByCollection[col.id] || []).filter((a) => !a.collection_item_id));
const projApps = (p, ctx) => sorted(ctx.appsByProject[p.id]);
const resultPhotos = (apps, ctx) => apps.flatMap((a) => ctx.photosByApp[a.id] || []);

/** Applications whose glaze is gone are skipped. */
const layersOf = (apps, ctx) => apps.map((a) => {
  const g = ctx.glazesById[a.glaze_id];
  if (!g) return null;
  return {
    glaze_id: g.id, glaze_name: g.name || '', brand: g.brand || '', method: a.method, dip_time_seconds: a.dip_time_seconds,
    coats: a.coats, location: a.glaze_location || '', notes: a.notes || '',
  };
}).filter(Boolean);

const notesOf = (own, apps) => [own || '', apps.map((a) => (a.result || '').trim()).filter(Boolean).join('\n')]
  .map((s) => s.trim()).filter(Boolean).join('\n');
const latestStage = (entries) => {
  const t = (entries || []).map((e) => new Date(e.date).getTime()).filter((n) => !Number.isNaN(n));
  return t.length ? new Date(Math.max(...t)).toISOString() : null;
};
const src = (kind, row, capturedAt) => ({
  kind, id: row.id, image_path: row.image_path || null, thumbnail_path: row.thumbnail_path || null, captured_at: capturedAt,
  notes: kind === 'photo' ? row.notes || '' : '',
  crop_offset_x: kind === 'photo' ? row.crop_offset_x ?? null : 0,
  crop_offset_y: kind === 'photo' ? row.crop_offset_y ?? null : 0,
  crop_scale: kind === 'photo' ? row.crop_scale ?? null : 1,
});
const hasImage = (row) => !!(row.thumbnail_path || row.image_path);

function collectionDrafts(col, ctx) {
  const shared = layersOf(colApps(col, ctx), ctx);
  const testedAt = latestStage(ctx.stagesByCollection[col.id]) || col.created_at;
  const title = (col.name || '').trim();
  const drafts = [];
  for (const item of itemsOf(col, ctx)) {
    const apps = itemApps(item, ctx);
    const own = layersOf(apps, ctx);
    const layers = own.length ? own : shared;
    const photos = [];
    if (hasImage(item)) photos.push(src('item', item, item.updated_at || item.created_at));
    for (const r of resultPhotos(apps, ctx).filter(hasImage).sort((a, b) => time(a) - time(b))) {
      if (!photos.some((p) => p.kind === 'photo' && p.id === r.id)) photos.push(src('photo', r, r.captured_at));
    }
    if (!photos.length && !layers.length) continue;
    const n = item.item_index + 1;
    drafts.push({
      id: item.id, name: title ? `${title} #${n}` : `Item #${n}`, layers,
      clay_body: item.clay_body || col.clay_body || '', cone_temp: item.cone_temp || col.cone_temp || '',
      notes: notesOf(item.notes, apps), tested_at: testedAt, photos: photos.slice(0, 4),
    });
  }
  return drafts;
}

function projectDraft(p, ctx) {
  const apps = projApps(p, ctx);
  const layers = layersOf(apps, ctx);
  const usable = (ctx.photosByProject[p.id] || []).filter(hasImage).sort((a, b) => time(a) - time(b));
  const fired = usable.filter((ph) => ph.category === 'Finished' || ph.category === 'Glazed');
  const picked = [];
  for (const ph of [...(fired.length ? fired : usable), ...resultPhotos(apps, ctx).filter(hasImage)]) {
    if (!picked.some((x) => x.id === ph.id)) picked.push(ph);
  }
  if (!picked.length && !layers.length) return null;
  return {
    id: p.id, name: (p.name || '').trim(), layers, clay_body: p.clay_body || '', cone_temp: p.cone_temp || '',
    notes: notesOf(p.notes, apps), tested_at: latestStage(ctx.stagesByProject[p.id]) || p.created_at,
    photos: picked.slice(-4).map((ph) => src('photo', ph, ph.captured_at)),
  };
}

async function copyPhoto(s) {
  const thumb = await Images.blob(s.thumbnail_path || s.image_path);
  const full = s.image_path ? await Images.blob(s.image_path) : null;
  return thumb ? { full, thumb } : null;
}

/** Create tiles (parent first, then copied photos 1 ms apart). Returns how many were made. */
async function run(drafts, ctx) {
  const done = importedIds();
  const todo = drafts.filter((d) => !isImported(d.id, ctx, done));
  let created = 0;
  for (const d of todo) {
    const rec = Records.testTile({
      id: d.id, name: d.name, layers: d.layers, clay_body: d.clay_body, cone_temp: d.cone_temp,
      notes: d.notes, tested_at: d.tested_at,
    });
    await Store.save('test_tiles', rec);
    let stamp = time(d.photos[0] || { captured_at: d.tested_at });
    if (!Number.isFinite(stamp) || stamp <= 0) stamp = Date.now();
    for (const s of d.photos) {
      const capturedAt = new Date(stamp++).toISOString();
      try {
        const blobs = await copyPhoto(s);
        if (!blobs) continue;
        const photo = Records.photo({ test_tile_id: rec.id, category: 'Finished', captured_at: capturedAt, notes: s.notes,
          crop_offset_x: s.crop_offset_x, crop_offset_y: s.crop_offset_y, crop_scale: s.crop_scale });
        const paths = await Images.save('photo', photo.id, blobs);
        photo.image_path = paths.imagePath;
        photo.thumbnail_path = paths.thumbnailPath;
        await Store.save('photos', photo);
      } catch (e) { console.warn('[test-tile-import] photo copy failed', s.kind, s.id, e); }
    }
    remember([d.id]);
    created++;
  }
  return created;
}

const usableCollections = (ctx) => ctx.collections.filter((c) => c.is_shared_only !== true && itemsOf(c, ctx).length);
const usableProjects = (ctx) => ctx.projects.filter((p) => p.is_shared_only !== true);

/** True when there is anything to import from. */
export const canImportTiles = (ctx) => usableCollections(ctx).length > 0 || usableProjects(ctx).length > 0;

export function openTileImport(ctx, onDone) {
  const byNewest = (a, b) => time(b, 'created_at') - time(a, 'created_at');
  const suggestedFirst = (rows) => [...rows.filter((r) => looksLikeTiles(r.name)), ...rows.filter((r) => !looksLikeTiles(r.name))];
  const collections = usableCollections(ctx).sort(byNewest);
  const projects = usableProjects(ctx).sort(byNewest);
  const done = importedIds();
  const newItems = (c) => itemsOf(c, ctx).filter((i) => !isImported(i.id, ctx, done)).length;
  const st = {
    search: '', busy: false,
    cols: new Set(collections.filter((c) => looksLikeTiles(c.name) && newItems(c) > 0).map((c) => c.id)),
    projs: new Set(projects.filter((p) => looksLikeTiles(p.name) && !isImported(p.id, ctx, done)).map((p) => p.id)),
  };
  const selectedCount = () => collections.filter((c) => st.cols.has(c.id)).reduce((n, c) => n + newItems(c), 0)
    + projects.filter((p) => st.projs.has(p.id) && !isImported(p.id, ctx, done)).length;

  const rowHtml = ({ kind, id, title, subtitle, thumb, suggested, selected, disabled }) => `
    <button type="button" class="ti-row ${disabled ? 'is-disabled' : ''}" data-${kind}="${esc(id)}" role="checkbox" aria-checked="${disabled || selected}" ${disabled ? 'disabled' : ''}>
      <span class="ti-check ${selected && !disabled ? 'is-on' : ''}">${icon(disabled ? 'check' : (selected ? 'checkCircle' : 'circle'), 21)}</span>
      <span class="ti-thumb">${thumb}</span>
      <span class="ti-main">
        <span class="ti-title-row"><span class="ti-title">${esc(title)}</span>${suggested && !disabled ? '<span class="ti-badge">Suggested</span>' : ''}</span>
        ${subtitle ? `<span class="ti-sub">${esc(subtitle)}</span>` : ''}
      </span></button>`;

  const colRow = (c) => {
    const items = itemsOf(c, ctx);
    const fresh = newItems(c);
    const first = items.find(hasImage) || items[0];
    return rowHtml({
      kind: 'col', id: c.id, title: c.name || 'Untitled collection',
      subtitle: fresh === 0 ? 'Already imported'
        : `${items.length} item${items.length === 1 ? '' : 's'}${fresh < items.length ? ` · ${fresh} new` : ''}${c.clay_body ? ` · ${c.clay_body}` : ''}`,
      thumb: `${icon('stack', 16)}${first ? Images.tag(first.thumbnail_path || first.image_path) : ''}`,
      suggested: looksLikeTiles(c.name), selected: st.cols.has(c.id), disabled: fresh === 0,
    });
  };
  const projRow = (p) => {
    const isDone = isImported(p.id, ctx, done);
    const glazes = projApps(p, ctx).map((a) => ctx.glazesById[a.glaze_id]?.name).filter(Boolean);
    const photo = latestPhoto(ctx.photosByProject[p.id] || []);
    return rowHtml({
      kind: 'proj', id: p.id, title: p.name || 'Untitled piece',
      subtitle: isDone ? 'Already imported' : [p.clay_body || '', glazes.join(' over ')].filter(Boolean).join(' · '),
      thumb: `${icon('cup', 16)}${photo ? Images.tag(photo.thumbnail_path || photo.image_path) : ''}`,
      suggested: looksLikeTiles(p.name), selected: st.projs.has(p.id), disabled: isDone,
    });
  };

  let handle;
  const drawBar = () => {
    const count = selectedCount();
    const go = handle.el.querySelector('#ti-go');
    go.disabled = count === 0 || st.busy;
    go.textContent = st.busy ? 'Importing…' : count === 0 ? 'Select What to Import' : `Import ${count} Test Tile${count === 1 ? '' : 's'}`;
  };
  const toggle = (set, id) => { if (st.busy) return; if (set.has(id)) set.delete(id); else set.add(id); drawLists(); };
  function drawLists() {
    const q = st.search.trim().toLowerCase();
    const match = (r) => !q || (r.name || '').toLowerCase().includes(q);
    const cols = suggestedFirst(collections.filter(match));
    const projs = suggestedFirst(projects.filter(match));
    const host = handle.el.querySelector('#ti-lists');
    host.innerHTML = (cols.length ? `<div class="section"><div class="section-title">Collections</div><div class="group ti-card">${cols.map(colRow).join('')}</div></div>` : '')
      + (projs.length ? `<div class="section"><div class="section-title">Pieces</div><div class="group ti-card">${projs.map(projRow).join('')}</div></div>` : '')
      + (!cols.length && !projs.length ? `<div class="ti-none">${q ? `Nothing matches "${esc(st.search.trim())}".` : "You don't have any collections or pieces yet."}</div>` : '');
    Images.hydrate(host);
    host.querySelectorAll('[data-col]').forEach((b) => { b.onclick = () => toggle(st.cols, b.dataset.col); });
    host.querySelectorAll('[data-proj]').forEach((b) => { b.onclick = () => toggle(st.projs, b.dataset.proj); });
    drawBar();
  }

  const runImport = async () => {
    st.busy = true;
    drawBar();
    try {
      const drafts = [];
      for (const c of collections.filter((x) => st.cols.has(x.id))) drafts.push(...collectionDrafts(c, ctx));
      for (const p of projects.filter((x) => st.projs.has(x.id))) { const d = projectDraft(p, ctx); if (d) drafts.push(d); }
      const created = await run(drafts, ctx);
      await alertDialog({
        title: 'Import Complete',
        message: created === 0
          ? 'Nothing new to import. Items need a photo or a glaze to become a tile.'
          : `Added ${created} test tile${created === 1 ? '' : 's'}.`,
      });
      handle.close();
      onDone?.();
    } catch (e) {
      console.error('[test-tile-import]', e);
      st.busy = false;
      drawBar();
      toast(`Could not import: ${e.message || e}`, 5000);
    }
  };

  handle = openSheet({
    title: 'Import Test Tiles', cancelLabel: 'Cancel', size: 'large', autofocus: false,
    body: `<div class="ti">
      <div class="search-row ti-search"><div class="search">${icon('search', 16)}<input type="search" id="ti-q" placeholder="Search collections and pieces" aria-label="Search collections and pieces" autocomplete="off"></div></div>
      <p class="ti-explain">Each item in a collection becomes its own tile, named after the collection, with its photo, glazes, clay and cone. A piece becomes one tile. Your collections and pieces stay as they are.</p>
      <div id="ti-lists"></div>
      <div class="ti-bar"><button type="button" class="ti-go" id="ti-go">Select What to Import</button></div></div>`,
    onMount: (el) => {
      el.querySelector('#ti-q').oninput = (e) => { st.search = e.target.value; drawLists(); };
      el.querySelector('#ti-go').onclick = runImport;
    },
  });
  drawLists();
}
