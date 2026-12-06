// Glaze test tiles: the Feed / Favorites / Clay Body list, filter sheet, tile detail and the add/edit form.
// Hosted by the Glaze Library's Test Tiles tab; glaze detail reuses openTileDetail.
import { esc, fmtDate } from '../core/dom.js?v=ce50aa423e';
import { Store } from '../core/store.js?v=ce50aa423e';
import { Images } from '../core/images.js?v=ce50aa423e';
import { Records } from '../data/records.js?v=ce50aa423e';
import { Library } from '../data/library.js?v=ce50aa423e';
import { CONES, FIRING_TYPES, GLAZE_METHODS, GLAZE_LOCATIONS, TIMED_METHODS } from '../data/constants.js?v=ce50aa423e';
import { tileLayers, layerLabel, layerDetail, tileTitle, tilePhotos, time, clayByName, clayImage, glazeByRef, glazeThumbCached } from '../data/derive.js?v=ce50aa423e';
import { matChip, matThumb } from '../ui/mat-chips.js?v=ce50aa423e';
import { methodPrefix } from '../ui/method-icons.js?v=ce50aa423e';
import { bindQuickRename } from '../ui/quick-rename.js?v=ce50aa423e';
import { icon } from '../ui/icons.js?v=ce50aa423e';
import { openSheet, openMenu, confirmDialog, toast } from '../ui/overlay.js?v=ce50aa423e';
import { editPendingImage, editSavedPhoto, hasOriginal, restoreSavedPhoto } from '../ui/photo-editor.js?v=ce50aa423e';
import { segmented, bindSegmented } from '../ui/controls.js?v=ce50aa423e';
import { openLightbox } from '../ui/lightbox.js?v=ce50aa423e';
import { askRemovePhoto, undoToast, photoXHtml, bindPhotoX, enableDragSort, removeListItem, bindPasteImages } from '../ui/photo-tools.js?v=ce50aa423e';
import { emptyHtml } from './support.js?v=ce50aa423e';
import { LibrarySheets } from './library-sheets.js?v=ce50aa423e';
import { openAiImport, aiButtonHtml } from '../ui/ai-import.js?v=ce50aa423e';
import { oneOf, text } from '../core/ai.js?v=ce50aa423e';
import { duplicateTile } from './piece-actions.js?v=ce50aa423e';
import { createMultiSelect } from '../ui/multi-select.js?v=ce50aa423e';
import { layoutFix } from '../ui/layout-pref.js?v=ce50aa423e';

const MAX_PHOTOS = 4;
const NO_CLAY = 'No clay body';
const KEYS = { view: 'pp_test_tile_view', layout: 'pp_test_tile_layout', collapsed: 'pp_test_tile_collapsed_clays' };
const VIEWS = ['feed', 'favorites', 'clay_body'];

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

export const TileState = { view: null, layout: null, filters: {}, sort: 'newest' };
export const TILE_SORTS = [
  { v: 'newest', l: 'Newest first' },
  { v: 'oldest', l: 'Oldest first' },
  { v: 'name-asc', l: 'Name (A–Z)' },
  { v: 'name-desc', l: 'Name (Z–A)' },
  { v: 'rating', l: 'Rating: high to low' },
];

const tileView = () => {
  if (!TileState.view) { const v = store.get(KEYS.view); TileState.view = VIEWS.includes(v) ? v : 'feed'; }
  return TileState.view;
};
const setView = (v) => { TileState.view = v; store.set(KEYS.view, v); };
export const tileLayout = () => {
  if (!TileState.layout) TileState.layout = ['list', 'feed'].includes(store.get(KEYS.layout)) ? store.get(KEYS.layout) : 'cards';
  return layoutFix(TileState.layout);
};
export const setTileLayout = (v) => { TileState.layout = v; store.set(KEYS.layout, v); };

const collapsed = () => {
  try { const v = JSON.parse(store.get(KEYS.collapsed) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); }
};
const toggleCollapsed = (clay) => {
  const set = collapsed();
  if (set.has(clay)) set.delete(clay); else set.add(clay);
  store.set(KEYS.collapsed, JSON.stringify([...set].sort()));
};

// ---------- Helpers ----------
const stars = (rating, cls = '') => {
  const r = Number(rating) || 0;
  if (!r) return '';
  return `<span class="tt-stars ${cls}" role="img" aria-label="Rated ${r} of 5">${'&#9733;'.repeat(r)}<span class="tt-stars-off">${'&#9733;'.repeat(5 - r)}</span></span>`;
};
const photoPathOf = (ph, full = false) => (full ? ph.image_path || ph.thumbnail_path : ph.thumbnail_path || ph.image_path);
const img = (ph, full = false) => Images.tag(photoPathOf(ph, full));
/** Tag dạng chữ (kiểu List): đất, tất cả lớp men (không lặp), cone; giá trị trống bỏ qua. */
const chipValues = (t) => [t.clay_body, ...new Set(tileLayers(t).map(layerLabel)), t.cone_temp].filter(Boolean);
/** Chip của thẻ Feed kèm ảnh nhỏ: đất, TẤT CẢ lớp men (mỗi lớp một chip, kể cả men lặp lại), cone. */
function chipsHtml(t, ctx) {
  const out = [];
  if (t.clay_body) out.push(matChip(t.clay_body, clayImage(clayByName(t.clay_body, ctx), ctx), 'clay'));
  for (const layer of tileLayers(t)) { // mỗi lớp một chip, không gộp lớp trùng men (2026-12-05)
    const g = glazeByRef(layer.glaze_id, layer.glaze_name, ctx), label = layerLabel(layer);
    out.push(matChip(label, g ? glazeThumbCached(g, ctx) : '', 'glaze'));
  }
  if (t.cone_temp) out.push(matChip(t.cone_temp, '', 'plain'));
  return out.join('');
}
const dateLabel = (t) => fmtDate(t.tested_at || t.created_at);
const newestFirst = (tiles) => [...tiles].sort((a, b) => time(b, 'tested_at') - time(a, 'tested_at'));
const tileName = (t) => String(t.name || tileTitle(t) || '');
/** Sắp tile theo TileState.sort (mặc định mới nhất trước). */
function sortTiles(tiles) {
  const by = {
    oldest: (a, b) => time(a, 'tested_at') - time(b, 'tested_at'),
    'name-asc': (a, b) => tileName(a).localeCompare(tileName(b), undefined, { sensitivity: 'base' }),
    'name-desc': (a, b) => tileName(b).localeCompare(tileName(a), undefined, { sensitivity: 'base' }),
    rating: (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || time(b, 'tested_at') - time(a, 'tested_at'),
  }[TileState.sort];
  return by ? [...tiles].sort(by) : newestFirst(tiles);
}
const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });

function clayGroups(tiles) {
  const map = new Map();
  for (const t of tiles) {
    const clay = (t.clay_body || '').trim() || NO_CLAY;
    if (!map.has(clay)) map.set(clay, []);
    map.get(clay).push(t);
  }
  return [...map.keys()].sort((a, b) => (a === NO_CLAY) - (b === NO_CLAY) || byName(a, b)).map((clay) => ({ clay, tiles: map.get(clay) }));
}

// ---------- Search + filters ----------
export const tileFilterCount = () => ['clayBody', 'glaze', 'cone', 'atmosphere', 'minRating'].filter((k) => TileState.filters[k]).length;

function filtered(ctx, search) {
  const f = TileState.filters;
  const q = (search || '').trim().toLowerCase();
  return sortTiles(ctx.test_tiles || []).filter((t) => {
    const layers = tileLayers(t);
    if (q) {
      const hay = [t.name, t.clay_body, t.notes, ...layers.map((l) => l.glaze_name), ...layers.map((l) => l.brand)].map((x) => (x || '').toLowerCase());
      if (!hay.some((h) => h.includes(q))) return false;
    }
    if (f.clayBody && (f.clayBody === '__none' ? t.clay_body : t.clay_body !== f.clayBody)) return false;
    if (f.glaze && !layers.some((l) => (l.glaze_name || '').toLowerCase() === f.glaze.toLowerCase())) return false;
    if (f.cone && t.cone_temp !== f.cone) return false;
    if (f.atmosphere && t.atmosphere !== f.atmosphere) return false;
    if (f.minRating && (Number(t.rating) || 0) < f.minRating) return false;
    return true;
  });
}

export function tileChipsHtml() {
  const f = TileState.filters;
  const chips = [];
  if (f.clayBody) chips.push([`Clay: ${f.clayBody === '__none' ? NO_CLAY : f.clayBody}`, 'clayBody']);
  if (f.glaze) chips.push([`Glaze: ${f.glaze}`, 'glaze']);
  if (f.cone) chips.push([`Cone: ${f.cone}`, 'cone']);
  if (f.atmosphere) chips.push([`Atmosphere: ${f.atmosphere}`, 'atmosphere']);
  if (f.minRating) chips.push([`Rating: ${f.minRating}+ ★`, 'minRating']);
  if (!chips.length) return '';
  return `<div class="fchips">${chips.map(([l, k]) => `<span class="fchip">${esc(l)}<button type="button" data-rmf="${k}" aria-label="Remove ${esc(l)}">${icon('close', 10)}</button></span>`).join('')}<button type="button" class="fchip-clear" data-clearf>Clear all</button></div>`;
}

/** Names starting with the text first, then names containing it; at most 8. */
function typeAhead(options, text) {
  const q = (text || '').trim().toLowerCase();
  if (!q) return options.slice(0, 8);
  const prefix = options.filter((o) => o.toLowerCase().startsWith(q));
  const contains = options.filter((o) => !prefix.includes(o) && o.toLowerCase().includes(q));
  return [...prefix, ...contains].slice(0, 8);
}
function highlight(option, text) {
  const q = (text || '').trim();
  const i = q ? option.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return esc(option);
  return `${esc(option.slice(0, i))}<strong>${esc(option.slice(i, i + q.length))}</strong>${esc(option.slice(i + q.length))}`;
}

export function openTileFilter(ctx, onApply) {
  const tiles = ctx.test_tiles || [];
  const f = { ...TileState.filters };
  const uniq = (arr) => [...new Map(arr.filter(Boolean).map((x) => [x.toLowerCase(), x])).values()].sort(byName);
  const sources = {
    clayBody: { title: 'Clay body', placeholder: 'Start typing a clay body', options: uniq(tiles.map((t) => t.clay_body)) },
    glaze: { title: 'Glaze', placeholder: 'Start typing a glaze', options: uniq(tiles.flatMap((t) => tileLayers(t).map((l) => l.glaze_name))) },
  };
  const usedIn = (all, key, cur) => all.filter((v) => v === cur || tiles.some((t) => t[key] === v));
  const opt = (key, value, label) => `<option value="${esc(value)}" ${String(f[key] || '') === String(value) ? 'selected' : ''}>${esc(label)}</option>`;
  const sel = (id, label, key, opts) => `<div class="row"><label class="row-label" for="${id}">${label}</label><span class="row-value">
    <select class="select-inline" id="${id}" data-key="${key}" ${opts.length ? '' : 'disabled'}><option value="">Any</option>${opts.join('')}</select></span></div>`;
  const section = (key) => `<div class="section"><div class="section-title">${sources[key].title}</div><div class="group tt-ta" data-ta="${key}"></div></div>`;
  openSheet({
    title: 'Filter Test Tiles', confirmLabel: 'Apply', confirmDiscard: false,
    body: `${section('clayBody')}${section('glaze')}
      <div class="group">
        ${sel('tf-cone', 'Cone', 'cone', usedIn(CONES, 'cone_temp', f.cone).map((c) => opt('cone', c, c)))}
        ${sel('tf-atmo', 'Atmosphere', 'atmosphere', usedIn(FIRING_TYPES, 'atmosphere', f.atmosphere).map((a) => opt('atmosphere', a, a)))}
        ${sel('tf-rating', 'Minimum Rating', 'minRating', [1, 2, 3, 4, 5].map((n) => opt('minRating', n, `${'★'.repeat(n)}${n < 5 ? ' & up' : ''}`)))}
      </div>
      <div class="section"><button type="button" class="link-btn link-btn--danger" id="tf-reset">Reset All</button></div>`,
    onMount(el) {
      const drawTA = (key, focus = false) => {
        const box = el.querySelector(`[data-ta="${key}"]`);
        const cfg = sources[key];
        const value = f[key] === '__none' ? NO_CLAY : f[key] || '';
        if (value) {
          box.innerHTML = `<div class="row"><span class="grow">${esc(value)}</span><button type="button" class="icon-link muted" data-ta-clear aria-label="Clear ${cfg.title.toLowerCase()}">${icon('xCircle', 18)}</button></div>`;
          box.querySelector('[data-ta-clear]').onclick = () => { delete f[key]; drawTA(key, true); };
          return;
        }
        const none = !cfg.options.length;
        box.innerHTML = `<div class="row">${icon('search', 15)}<input class="row-input left" type="text" autocomplete="off" spellcheck="false"
          placeholder="${esc(none ? 'None on your tiles yet' : cfg.placeholder)}" aria-label="${cfg.title}" ${none ? 'disabled' : ''}></div><div class="tt-ta-list" role="listbox"></div>`;
        const input = box.querySelector('input');
        const list = box.querySelector('.tt-ta-list');
        let focused = false;
        const pick = (v) => { f[key] = v; drawTA(key); };
        const paint = () => {
          const q = input.value.trim();
          const hits = q || focused ? typeAhead(cfg.options, input.value) : [];
          list.innerHTML = hits.map((o) => `<button type="button" class="row tt-ta-option" role="option" data-v="${esc(o)}">${highlight(o, input.value)}</button>`).join('')
            + (q && !hits.length ? `<div class="row caption">No ${cfg.title.toLowerCase()} matches "${esc(q)}"</div>` : '');
          list.querySelectorAll('[data-v]').forEach((b) => { b.onpointerdown = (e) => e.preventDefault(); b.onclick = () => pick(b.dataset.v); });
        };
        input.onfocus = () => { focused = true; paint(); };
        input.onblur = () => { focused = false; paint(); };
        input.oninput = paint;
        input.onkeydown = (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const first = typeAhead(cfg.options, input.value)[0];
          if (first) pick(first);
        };
        if (focus && !none) input.focus();
      };
      drawTA('clayBody');
      drawTA('glaze');
      el.querySelectorAll('select[data-key]').forEach((s) => {
        s.onchange = () => { f[s.dataset.key] = s.dataset.key === 'minRating' ? Number(s.value) || undefined : s.value || undefined; };
      });
      el.querySelector('#tf-reset').onclick = () => {
        Object.keys(f).forEach((k) => delete f[k]);
        el.querySelectorAll('select').forEach((s) => { s.value = ''; });
        drawTA('clayBody');
        drawTA('glaze');
      };
    },
    onConfirm() {
      Object.keys(f).forEach((k) => { if (!f[k]) delete f[k]; });
      TileState.filters = f;
      onApply();
      return true;
    },
  });
}

// ---------- List ----------
const favButton = (t, cls = '') => {
  const on = !!t.is_favorite;
  return `<button type="button" class="tt-fav ${cls} ${on ? 'is-on' : ''}" data-fav="${esc(t.id)}" aria-pressed="${on}" aria-label="${on ? 'Remove from favorites' : 'Add to favorites'}">${icon(on ? 'heartFill' : 'heart', 18)}</button>`;
};

function photoRow(photos) {
  if (!photos.length) return `<div class="tt-photos is-empty"><span class="tt-photo">${icon('grid', 28)}</span></div>`;
  // Như thẻ Clay/Glaze: một ảnh, rê chuột đổi sang ảnh thứ hai, bấm ảnh mở album.
  const hover = photos[1] ? img(photos[1], true).replace('<img ', '<img class="pj-hover-img" ') : '';
  const count = photos.length > 1 ? `<span class="pj-album-count">${icon('photo', 10)}${photos.length}</span>` : '';
  return `<div class="tt-photos is-single"><span class="tt-photo is-album" data-tt-album title="${photos.length > 1 ? `${photos.length} photos` : 'View photo'}">${icon('photo', 22)}${img(photos[0], true)}${hover}${count}</span></div>`;
}

function feedCard(t, ctx) {
  const chips = chipsHtml(t, ctx);
  const title = tileTitle(t);
  return `<article class="tt-card" data-tile="${esc(t.id)}" role="button" tabindex="0" aria-label="${esc(title)}">
    ${photoRow(tilePhotos(t, ctx))}
    <button type="button" class="icon-link tt-more-btn" data-tile-more="${esc(t.id)}" aria-label="Tile actions">${icon('dotsRing', 22)}</button>
    <div class="tt-card-body">
      <div class="tt-title">${esc(title)}</div>
      ${chips ? `<div class="tt-chips">${chips}</div>` : ''}
      <div class="tt-card-foot">${stars(t.rating)}${favButton(t, 'tt-fav-card')}</div>
    </div></article>`;
}

function listRow(t, ctx, hidesClay) {
  const photos = tilePhotos(t, ctx);
  let tags = chipValues(t);
  if (hidesClay) while (tags.length && tags[0] === t.clay_body) tags = tags.slice(1);
  const extra = photos.length - 1;
  const title = tileTitle(t);
  return `<article class="tt-row" data-tile="${esc(t.id)}" role="button" tabindex="0" aria-label="${esc(title)}">
    <span class="tt-photo tt-row-thumb">${icon(photos.length ? 'photo' : 'grid', 18)}${photos[0] ? img(photos[0]) : ''}${extra > 0 ? `<span class="tt-more tt-more-sm">+${extra}</span>` : ''}</span>
    <span class="tt-row-main"><span class="tt-row-title">${esc(title)}</span>
      ${tags.length ? `<span class="tt-row-tags">${esc(tags.join(' · '))}</span>` : ''}${stars(t.rating, 'sm')}</span>
    ${favButton(t, 'tt-fav-row')}<button type="button" class="icon-link tt-more-btn" data-tile-more="${esc(t.id)}" aria-label="Tile actions">${icon('dotsRing', 22)}</button></article>`;
}

const stack = (tiles, ctx, hidesClay) => (tileLayout() === 'list'
  ? `<div class="tt-list">${tiles.map((t) => listRow(t, ctx, hidesClay)).join('')}</div>`
  : `<div class="tt-feed ${tileLayout() === 'feed' ? 'tt-feed--one' : ''}">${tiles.map((t) => feedCard(t, ctx)).join('')}</div>`);

export function tileListHtml(ctx, search) {
  const all = ctx.test_tiles || [];
  const list = filtered(ctx, search);
  const view = tileView();
  const shown = view === 'favorites' ? list.filter((t) => t.is_favorite) : list;
  const seg = segmented('tt-view', [{ value: 'feed', label: 'Feed' }, { value: 'favorites', label: 'Favorites' }, { value: 'clay_body', label: 'Clay Body' }], view, 'tt-seg');
  if (!shown.length) {
    if (view === 'favorites' && all.length && list.length) return seg + emptyHtml({ icon: 'heart', title: 'No favorites yet', text: 'Tap the heart on a test tile to save it here.' });
    return seg + (all.length
      ? emptyHtml({ icon: 'grid', title: 'No tiles match', text: 'Try a different search or clear the filters.' })
      : emptyHtml({ icon: 'grid', title: 'No test tiles yet', text: 'Photograph your test tiles to see how each glaze and combination fires on every clay body. Tap + at the top to add your first.' }));
  }
  if (view === 'clay_body') {
    const closedSet = collapsed();
    return `${seg}<div class="tt-groups">${clayGroups(shown).map((g) => {
      const closed = closedSet.has(g.clay);
      return `<section class="tt-group ${closed ? 'is-collapsed' : ''}">
        <button type="button" class="tt-group-head" data-clay="${esc(g.clay)}" aria-expanded="${!closed}">
          <span class="tt-group-chev">${icon('chevronRight', 13)}</span>
          <span class="tt-group-name ${g.clay === NO_CLAY ? 'is-none' : ''}">${esc(g.clay)}</span><span class="tt-group-count">${g.tiles.length}</span></button>
        ${closed ? '' : stack(g.tiles, ctx, true)}</section>`;
    }).join('')}</div>`;
  }
  return seg + stack(shown, ctx, false);
}

async function toggleFavorite(t) {
  const next = !t.is_favorite;
  Object.assign(t, { is_favorite: next });
  try { await Store.save('test_tiles', Store.editable(t)); } catch (e) { t.is_favorite = !next; toast(`Could not save: ${e.message}`, 5000); }
}

// Chọn nhiều test tile (kéo khung hoặc nút tick): xóa và xuất Excel các tile đã chọn.
let selCtx = null, selReload = () => {};
const tileSelect = createMultiSelect({
  cardSel: '[data-tile]', idOf: (c) => c.dataset.tile, noun: 'test tile', exportKey: 'tiles',
  deleteMessage: "Their photos are deleted too. This can't be undone.",
  onDelete: async (ids, bump) => {
    for (const id of ids) {
      const t = (selCtx.test_tiles || []).find((x) => x.id === id);
      if (!t) continue;
      for (const ph of tilePhotos(t, selCtx)) await Store.remove('photos', ph.id);
      await Store.remove('test_tiles', t.id);
      bump();
    }
  },
  onChange: () => selReload(),
});
export const startTileSelect = () => tileSelect.start();
export const endTileSelect = () => tileSelect.end();

/** host holds tileListHtml; redraw repaints the list, reload refetches after a change. */
export function bindTileList(host, ctx, { redraw, reload }) {
  selCtx = ctx; selReload = reload;
  tileSelect.bind(host);
  bindSegmented(host, 'tt-view', (v) => { setView(v); redraw(); });
  host.querySelectorAll('[data-clay]').forEach((b) => { b.onclick = () => { toggleCollapsed(b.dataset.clay); redraw(); }; });
  const find = (id) => (ctx.test_tiles || []).find((x) => x.id === id);
  host.querySelectorAll('[data-fav]').forEach((b) => {
    b.onclick = async (e) => {
      e.stopPropagation();
      const t = find(b.dataset.fav);
      if (!t) return;
      await toggleFavorite(t);
      redraw();
    };
    b.onkeydown = (e) => e.stopPropagation();
  });
  host.querySelectorAll('[data-tile-more]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      const t = find(b.dataset.tileMore);
      if (!t) return;
      openMenu(b, [{ items: [
        { label: 'Edit', onSelect: () => openTileForm({ ctx, tile: t, onSaved: reload }) },
        { label: 'Duplicate', onSelect: async () => { try { await duplicateTile(t); toast('Test tile duplicated'); reload(); } catch (err) { toast(`Could not duplicate: ${err.message}`, 5000); } } },
        { label: 'Delete', destructive: true, onSelect: () => confirmDelete(t, ctx, { close() {} }, reload) },
      ] }]);
    };
    b.onkeydown = (e) => e.stopPropagation();
  });
  bindQuickRename(host, {
    sel: '.tt-title, .tt-row-title', allowEmpty: true,
    current: (el) => find(el.closest('[data-tile]').dataset.tile)?.name || '',
    save: async (el, v) => {
      const t = find(el.closest('[data-tile]').dataset.tile);
      await Store.save('test_tiles', { ...Store.editable(t), name: v });
      t.name = v;
      el.closest('[data-tile]').setAttribute('aria-label', tileTitle(t));
      return tileTitle(t);
    },
  });
  host.querySelectorAll('[data-tile]').forEach((card) => {
    const open = () => { const t = find(card.dataset.tile); if (t) openTileDetail(t, ctx, reload, redraw); };
    card.onclick = (e) => {
      if (e.target.closest('[data-tile-more]')) return;
      if (e.target.closest('[data-tt-album]')) {
        const t = find(card.dataset.tile);
        const list = t ? tilePhotos(t, ctx).map((p) => photoPathOf(p, true)).filter(Boolean) : [];
        if (list.length) { openLightbox(list, 0); return; }
      }
      open();
    };
    card.onkeydown = (e) => { if (e.key === 'Enter' && e.target === card) open(); };
  });
}

// ---------- Detail ----------
export function openTileDetail(t, ctx, onChange, onFavorite) {
  const photos = tilePhotos(t, ctx);
  const layers = tileLayers(t);
  const row = (label, value, lead = '') => (value ? `<div class="row"><span class="row-label">${label}</span><span class="row-value tt-val">${lead}${esc(value)}</span></div>` : '');
  const clayRec = clayByName(t.clay_body, ctx);
  const details = [row('Clay body', t.clay_body, clayRec || t.clay_body ? `<span class="tt-val-thumb">${matThumb(clayImage(clayRec, ctx), 'clay', false)}</span>` : ''), row('Cone', t.cone_temp), row('Atmosphere', t.atmosphere), row('Fired', dateLabel(t))].join('');
  openSheet({
    title: 'Test Tile', cancelLabel: 'Close', size: 'large',
    extraHeader: `<span class="tt-detail-actions">${favButton(t)}<button type="button" class="icon-link" id="tt-more" aria-label="Tile actions">${icon('ellipsisCircle', 22)}</button></span>`,
    body: `
      ${photos.length ? `<div class="tt-pager"><div class="tt-pager-track">${photos.map((ph, i) => `<button type="button" class="tt-photo tt-slide" data-i="${i}" aria-label="View photo ${i + 1}">${icon('photo', 22)}${img(ph, true)}</button>`).join('')}</div>
        ${photos.length > 1 ? `<button type="button" class="pd-hero-nav prev" aria-label="Previous photo">${icon('chevronRight', 18)}</button><button type="button" class="pd-hero-nav next" aria-label="Next photo">${icon('chevronRight', 18)}</button>` : ''}
        ${photos.length > 1 ? `<div class="tt-dots">${photos.map((_, i) => `<span class="tt-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}</div>` : ''}
      <h2 class="tt-detail-title">${esc(tileTitle(t))}</h2>
      ${t.rating ? `<div class="tt-detail-rating">${stars(t.rating, 'lg')}</div>` : ''}
      ${layers.length ? `<div class="section"><div class="section-title">Glaze Layers</div><div class="group">${layers.map((l, i) => {
    const notes = (typeof l.notes === 'string' ? l.notes : '').trim();
    const gz = glazeByRef(l.glaze_id, l.glaze_name, ctx);
    const main = `<span class="tt-num">${i + 1}</span>${matThumb(gz ? glazeThumbCached(gz, ctx) : '', 'glaze')}<span class="tt-layer-main"><strong>${esc(l.glaze_name || 'Glaze')}</strong><span>${l.brand ? `${esc(l.brand)} · ` : ''}${methodPrefix(l.method || 'Dip')}${esc(layerDetail(l))}</span>
      ${notes ? `<span class="tt-layer-notes" data-first>${esc(notes.split('\n')[0])}</span><span class="tt-layer-notes" data-full hidden>${esc(notes)}</span>` : ''}</span>`;
    return notes
      ? `<button type="button" class="row tt-layer-toggle" data-layer-notes aria-expanded="false">${main}<span class="tt-layer-chev">${icon('chevronDown', 14)}</span></button>`
      : `<div class="row">${main}</div>`;
  }).join('')}</div>${layers.length > 1 ? '<div class="section-footer">Layer 1 went on first.</div>' : ''}</div>` : ''}
      ${details ? `<div class="section"><div class="group">${details}</div></div>` : ''}
      ${t.notes ? `<div class="section"><div class="section-title">Notes</div><p class="gd-notes">${esc(t.notes)}</p></div>` : ''}`,
    onMount(el, sheet) {
      Images.hydrate(el);
      el.querySelectorAll('[data-layer-notes]').forEach((b) => {
        b.onclick = () => {
          const open = b.getAttribute('aria-expanded') !== 'true';
          b.setAttribute('aria-expanded', String(open));
          b.querySelector('[data-first]').hidden = open;
          b.querySelector('[data-full]').hidden = !open;
          b.querySelector('.tt-layer-chev').innerHTML = icon(open ? 'chevronUp' : 'chevronDown', 14);
        };
      });
      const track = el.querySelector('.tt-pager-track');
      if (track) {
        const dots = el.querySelectorAll('.tt-dot');
        const prevBtn = el.querySelector('.pd-hero-nav.prev'), nextBtn = el.querySelector('.pd-hero-nav.next');
        let cur = 0;
        track.addEventListener('scroll', () => {
          const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
          dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
          cur = i;
          if (prevBtn) prevBtn.disabled = i === 0;
          if (nextBtn) nextBtn.disabled = i === photos.length - 1;
        }, { passive: true });
        const go = (d) => {
          cur = Math.max(0, Math.min(photos.length - 1, cur + d));
          track.scrollTo({ left: cur * track.clientWidth, behavior: 'smooth' });
        };
        prevBtn?.addEventListener('click', () => go(-1));
        nextBtn?.addEventListener('click', () => go(1));
        if (prevBtn) prevBtn.disabled = true;
        track.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => openLightbox(photos.map((p) => photoPathOf(p, true)), +b.dataset.i); });
      }
      const fav = el.querySelector('[data-fav]');
      fav.onclick = async () => {
        await toggleFavorite(t);
        const on = !!t.is_favorite;
        fav.classList.toggle('is-on', on);
        fav.setAttribute('aria-pressed', String(on));
        fav.innerHTML = icon(on ? 'heartFill' : 'heart', 18);
        onFavorite?.();
      };
      const more = el.querySelector('#tt-more');
      more.onclick = () => openMenu(more, [{ items: [
        { label: 'Edit', onSelect: () => { sheet.close(); openTileForm({ ctx, tile: t, onSaved: onChange }); } },
        { label: 'Delete', destructive: true, onSelect: () => confirmDelete(t, ctx, sheet, onChange) },
      ] }]);
    },
  });
}

async function confirmDelete(t, ctx, sheet, onChange) {
  if (!(await confirmDialog('Delete this test tile?', "Its photos are deleted too. This can't be undone.", 'Delete Test Tile', true))) return;
  try {
    for (const ph of tilePhotos(t, ctx)) await Store.remove('photos', ph.id);
    await Store.remove('test_tiles', t.id);
    sheet.close();
    toast('Test tile deleted');
    onChange?.();
  } catch (e) { toast(`Could not delete: ${e.message}`, 5000); }
}

// ---------- Add / edit form ----------
export function addTile(ctx, onSaved) { return openTileForm({ ctx, tile: null, onSaved }); }

async function openTileForm({ ctx, tile, onSaved }) {
  const [glazes, clays, kilns] = await Promise.all([Library.glazes().catch(() => []), Library.clays().catch(() => []), Library.kilns().catch(() => [])]);
  const editing = !!tile;
  const t = tile || {};
  const toPending = (l) => ({
    src: l,
    glaze: (l.glaze_id && glazes.find((x) => x.id === l.glaze_id)) || glazes.find((x) => (x.name || '').toLowerCase() === (l.glaze_name || '').toLowerCase())
      || { id: null, name: l.glaze_name || 'Glaze', brand: l.brand || '' },
    location: l.location || '', method: l.method || 'Dip', dipTimeSeconds: Number(l.dip_time_seconds) || 0, coats: Number(l.coats) || 1, notes: l.notes || '',
  });
  const dateOnly = (iso) => {
    const d = iso ? new Date(iso) : new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };
  const st = {
    photos: editing ? tilePhotos(tile, ctx).map((p) => ({ existing: p })) : [], removed: [], origIds: editing ? tilePhotos(tile, ctx).map((p) => p.id) : [],
    name: t.name || '', layers: tileLayers(t).map(toPending), clayBody: t.clay_body || '', cone: t.cone_temp || '',
    atmosphere: t.atmosphere || '', rating: Number(t.rating) || 0, tested: dateOnly(t.tested_at), notes: t.notes || '', kiln: null,
  };
  const applyKiln = (k) => {
    st.kiln = k;
    if (!k) return;
    if (k.firing_cone_temp) st.cone = k.firing_cone_temp;
    if (k.firing_type) st.atmosphere = k.firing_type;
  };
  if (!editing) {
    const def = Library.defaultClay(clays);
    if (def) st.clayBody = def.name;
    applyKiln(Library.defaultKiln(kilns));
  }
  const origTested = st.tested;
  let sheet;
  let offPaste = () => {};
  let saving = false;

  const picker = (id, label, value) => `<div class="row"><span class="row-label">${label}</span><span class="row-value"><button type="button" class="picker" id="${id}"><span class="picker-text">${esc(value || 'Not set')}</span>${icon('chevrons', 11)}</button></span></div>`;

  const paint = () => {
    const root = sheet.el.querySelector('#tt-form');
    const n = st.layers.length;
    root.innerHTML = `
      <div class="section"><div class="section-title"><label for="tt-name">Name</label></div><input class="field" id="tt-name" placeholder="Optional, e.g. Ivy over Smoke" value="${esc(st.name)}" maxlength="120"></div>
      ${editing ? '' : `<div class="section">${aiButtonHtml('tt-ai')}</div>`}
      <div class="section"><div class="section-title tt-sec-title"><span>Photos<span class="tt-req" aria-label="required">*</span></span><span class="caption">${st.photos.length}/${MAX_PHOTOS}</span></div>
        <div class="tt-form-photos">
          ${st.photos.map((p, i) => `<span class="tt-photo tt-form-photo" data-sort="${i}">${icon('photo', 18)}${p.existing ? img(p.existing) : `<img src="${p.image.preview}" alt="Photo ${i + 1}">`}
            ${photoXHtml(`Remove photo ${i + 1}`)}</span>`).join('')}
          ${st.photos.length < MAX_PHOTOS ? `<button type="button" class="tt-photo tt-photo-add" id="tt-add-photo" aria-label="Add photo">${icon('camera', 22)}<span>Add Photo</span></button>` : ''}
        </div><div class="section-footer">The feed shows the first photo and swaps to the second on hover. All of them show when the tile is opened.</div></div>
      <div class="section"><div class="section-title tt-sec-title"><span>Glaze Layers</span>
        <button type="button" class="link-btn link-btn--medium" id="tt-add-glaze">${icon('plusCircle', 16)}<span>Add Glaze</span></button></div>
        ${n ? `<div class="group">${st.layers.map((l, i) => `<div class="row"><span class="tt-num">${i + 1}</span><span class="mat-thumb mat-thumb--lg">${icon('flask', 18)}${Images.tag(l.glaze.id ? glazeThumbCached(l.glaze, ctx) : "")}</span><span class="grow tt-layer-main"><strong>${esc(l.glaze.name)}</strong>
            <span>${methodPrefix(l.method || 'Dip')}${esc(layerDetail({ method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats, location: l.location }))}</span>
            ${(l.notes || '').trim() ? `<span class="tt-layer-notes">${esc(l.notes.trim().replace(/\s*\n\s*/g, ' '))}</span>` : ''}</span>
          ${n > 1 ? `<button type="button" class="icon-link muted" data-up="${i}" aria-label="Move layer up" ${i === 0 ? 'disabled' : ''}>${icon('chevronUp', 16)}</button>
          <button type="button" class="icon-link muted" data-down="${i}" aria-label="Move layer down" ${i === n - 1 ? 'disabled' : ''}>${icon('chevronDown', 16)}</button>` : ''}
          <button type="button" class="icon-link muted" data-dup="${i}" aria-label="Duplicate layer ${i + 1}" title="Duplicate">${icon('copy', 18)}</button>
          <button type="button" class="icon-link muted" data-edit="${i}" aria-label="Edit layer ${i + 1}">${icon('pencil', 18)}</button>
          <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove layer">${icon('xCircle', 20)}</button></div>`).join('')}</div>
          ${n > 1 ? '<div class="section-footer">First layer on the bottom, top coat last. Two or more layers also show under Combinations.</div>' : ''}`
    : '<div class="caption">No glazes added yet</div>'}</div>
      <div class="section"><div class="section-title">Clay Body</div><div class="group">
        ${clays.length ? `<div class="row"><span class="row-value"><button type="button" class="picker ${st.clayBody ? 'is-dark' : 'is-placeholder'}" id="tt-clay"><span class="picker-text">${esc(st.clayBody || 'Select…')}</span>${icon('chevrons', 11)}</button></span></div>`
    : `<div class="row"><input class="row-input left" id="tt-clay-text" placeholder="Clay body" value="${esc(st.clayBody)}"></div>
        <div class="row"><button type="button" class="link-btn" id="tt-clay-new">${icon('plusCircle', 16)}<span>Add New Clay Body</span></button></div>`}</div></div>
      <div class="section"><div class="section-title">Firing</div><div class="group">
        ${kilns.length ? picker('tt-kiln', 'Kiln', st.kiln ? `${st.kiln.name} · ${st.kiln.firing_cone_temp}` : 'None')
    : `<div class="row"><span class="row-label">Kiln</span><span class="row-value"><button type="button" class="link-btn" id="tt-kiln-create">Create</button></span></div>`}
        ${picker('tt-cone', 'Cone', st.cone)}${picker('tt-atmo', 'Atmosphere', st.atmosphere)}
        <div class="row"><label class="row-label" for="tt-date">Fired</label><span class="row-value"><input type="date" class="row-input" id="tt-date" value="${esc(st.tested)}"></span></div></div></div>
      <div class="section"><div class="section-title">Rating</div><div class="tt-rate" role="radiogroup" aria-label="Rating">
        ${[1, 2, 3, 4, 5].map((k) => `<button type="button" class="tt-rate-btn ${k <= st.rating ? 'is-on' : ''}" data-rate="${k}" role="radio" aria-checked="${k === st.rating}" aria-label="${k} star${k === 1 ? '' : 's'}">&#9733;</button>`).join('')}
        ${st.rating ? '<button type="button" class="link-btn" id="tt-rate-clear">Clear</button>' : ''}</div></div>
      <div class="section"><div class="section-title"><label for="tt-notes">Notes</label></div><textarea class="textarea" id="tt-notes" rows="3" placeholder="Thickness, breaking, how it moved…">${esc(st.notes)}</textarea></div>
      ${st.photos.length ? '' : `<div class="tt-need-photo">${icon('info', 14)}<span>Add at least one photo to save.</span></div>`}`;

    sheet.setConfirmEnabled(st.photos.length >= 1);
    Images.hydrate(root);
    const $ = (id) => root.querySelector(`#${id}`);
    const ai = $('tt-ai');
    if (ai) ai.onclick = () => fillWithAi();
    $('tt-name').oninput = (e) => { st.name = e.target.value; };
    $('tt-notes').oninput = (e) => { st.notes = e.target.value; };
    $('tt-date').onchange = (e) => { st.tested = e.target.value || st.tested; };
    const clayText = $('tt-clay-text');
    if (clayText) clayText.oninput = (e) => { st.clayBody = e.target.value; };
    // Xóa ảnh: hỏi xác nhận, có Undo đến khi lưu. Kéo thả để đổi thứ tự (ảnh đầu là ảnh hiện ở feed).
    const photoBox = root.querySelector('.tt-form-photos');
    bindPhotoX(photoBox, async (tile) => {
      const idx = +tile.dataset.sort;
      if (!(await askRemovePhoto())) return;
      const [p] = st.photos.splice(idx, 1);
      if (p?.existing) st.removed.push(p.existing);
      paint();
      undoToast('Photo removed', () => {
        if (!root.isConnected) { toast('Already saved. Add the photo again if you need it.'); return; }
        st.photos.splice(Math.min(idx, st.photos.length), 0, p);
        if (p?.existing) st.removed = st.removed.filter((x) => x !== p.existing);
        paint();
      });
    });
    // Bấm vào ảnh (không phải nút X): menu sửa ảnh. Ảnh đã lưu được sửa và lưu ngay, ảnh mới thêm thì sửa trong form.
    photoBox.querySelectorAll('.tt-form-photo').forEach((tile) => {
      tile.addEventListener('click', (e) => {
        if (e.target.closest('[data-ph-x]')) return;
        const pp = st.photos[+tile.dataset.sort];
        openMenu(tile, [{ items: [...(pp && (hasOriginal(pp.existing) || pp.image?.original) ? [{ label: 'Restore original', onSelect: async () => {
          try {
            if (pp.existing) { const nx = await restoreSavedPhoto('photos', pp.existing); if (nx) { pp.existing = nx; toast('Original restored'); } }
            else pp.image = pp.image.original;
            paint();
          } catch (err) { toast(err.message); }
        } }] : []), { label: 'Edit photo (saved right away)', onSelect: async () => {
          const p = st.photos[+tile.dataset.sort];
          if (!p) return;
          try {
            if (p.existing) { const nx = await editSavedPhoto('photos', p.existing); if (nx) { p.existing = nx; toast('Photo updated'); } }
            else { const nu = await editPendingImage(p.image); if (nu) p.image = nu; }
            paint();
          } catch (err) { toast(err.message); }
        } }] }], { align: 'left' });
      });
    });
    enableDragSort(photoBox, { onSort: (keys) => { st.photos = keys.map((k) => st.photos[+k]); paint(); } });
    const addPhoto = $('tt-add-photo');
    if (addPhoto) addPhoto.onclick = () => openMenu(addPhoto, [{ items: [
      { label: 'Photo Library', onSelect: () => choose(false) }, { label: 'Take Photo', onSelect: () => choose(true) },
    ] }], { align: 'left' });
    $('tt-add-glaze').onclick = async () => { await LibrarySheets.glazeLayers({ glazes, pending: st.layers, forTile: true }); paint(); };
    root.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => removeListItem(st.layers, +b.dataset.rm, { what: 'glaze layer', after: paint }); });
    root.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = async () => { await LibrarySheets.glazeLayers({ glazes, pending: st.layers, forTile: true, editIndex: +b.dataset.edit }); paint(); }; });
    // Nhân đôi lớp men ngay dưới lớp gốc (bản sao độc lập, sửa tiếp được).
    root.querySelectorAll('[data-dup]').forEach((b) => { b.onclick = () => { const i = +b.dataset.dup, l = st.layers[i]; if (!l) return; st.layers.splice(i + 1, 0, { ...l, src: l.src ? { ...l.src, id: undefined } : undefined }); paint(); toast(`Layer ${i + 1} duplicated`); }; });
    const swap = (i, j) => { [st.layers[i], st.layers[j]] = [st.layers[j], st.layers[i]]; paint(); };
    root.querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => { const i = +b.dataset.up; if (i > 0) swap(i - 1, i); }; });
    root.querySelectorAll('[data-down]').forEach((b) => { b.onclick = () => { const i = +b.dataset.down; if (i < st.layers.length - 1) swap(i, i + 1); }; });

    const pickClay = (c) => { st.clayBody = c.name; Library.markClayUsed(c); paint(); };
    const newClay = async () => {
      const clay = await LibrarySheets.newClay();
      if (!clay) return;
      clays.push(clay);
      clays.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      pickClay(clay);
    };
    const clayPick = $('tt-clay');
    if (clayPick) clayPick.onclick = () => openMenu(clayPick, Library.clayPickerSections(clays, st.clayBody, { onSelect: pickClay, onAddNew: newClay, onNone: () => { st.clayBody = ''; paint(); } }), { align: 'left' });
    const clayNew = $('tt-clay-new');
    if (clayNew) clayNew.onclick = newClay;
    const kilnBtn = $('tt-kiln');
    if (kilnBtn) kilnBtn.onclick = () => openMenu(kilnBtn, Library.kilnSections(kilns, st.kiln, (k) => { applyKiln(k); paint(); }));
    const kilnCreate = $('tt-kiln-create');
    if (kilnCreate) {
      kilnCreate.onclick = async () => {
        const k = await LibrarySheets.kiln();
        if (!k) return;
        kilns.push(k);
        applyKiln(k);
        paint();
      };
    }
    const cone = $('tt-cone');
    cone.onclick = () => openMenu(cone, [{ items: [{ label: 'Not set', selected: !st.cone, onSelect: () => { st.cone = ''; paint(); } },
      ...CONES.map((c) => ({ label: c, selected: c === st.cone, onSelect: () => { st.cone = c; paint(); } }))] }]);
    const atmo = $('tt-atmo');
    atmo.onclick = () => openMenu(atmo, [{ items: [{ label: 'Not set', selected: !st.atmosphere, onSelect: () => { st.atmosphere = ''; paint(); } },
      ...FIRING_TYPES.map((a) => ({ label: a, selected: a === st.atmosphere, onSelect: () => { st.atmosphere = a; paint(); } }))] }]);
    root.querySelectorAll('[data-rate]').forEach((b) => { b.onclick = () => { const k = +b.dataset.rate; st.rating = st.rating === k ? 0 : k; paint(); }; });
    const clear = $('tt-rate-clear');
    if (clear) clear.onclick = () => { st.rating = 0; paint(); };
  };

  /** Nút Fill with AI: điền các trường từ link, ảnh hoặc ghi chú. Chỉ chạy khi người dùng bấm. */
  const fillWithAi = async () => {
    const r = await openAiImport('tile');
    if (!r) return;
    const f = r.fields;
    let n = 0;
    const name = text(f.name);
    if (name) { st.name = name; n += 1; }
    const clay = text(f.clay_body);
    if (clay) { st.clayBody = (clays.find((c) => (c.name || '').toLowerCase() === clay.toLowerCase()) || { name: clay }).name; n += 1; }
    const cone = oneOf(f.cone_temp, CONES);
    if (cone) { st.cone = cone; n += 1; }
    const atmo = oneOf(f.atmosphere, FIRING_TYPES);
    if (atmo) { st.atmosphere = atmo; n += 1; }
    if (Number.isInteger(f.rating) && f.rating >= 1 && f.rating <= 5) { st.rating = f.rating; n += 1; }
    const notes = text(f.notes);
    if (notes) { st.notes = notes; n += 1; }
    const layers = (f.layers || []).filter((l) => text(l.glaze_name)).slice(0, 8).map((l) => {
      const gname = text(l.glaze_name);
      const known = glazes.find((g) => (g.name || '').toLowerCase() === gname.toLowerCase());
      const method = oneOf(l.method, GLAZE_METHODS) || 'Dip';
      return {
        glaze: known || { id: null, name: gname, brand: text(l.brand) },
        location: oneOf(l.location, GLAZE_LOCATIONS) || '', method,
        dipTimeSeconds: TIMED_METHODS.includes(method) ? Math.max(1, Math.min(60, Number(l.dip_time_seconds) || 3)) : 0,
        coats: Math.max(1, Math.min(10, Number(l.coats) || 1)), notes: text(l.notes),
      };
    });
    if (layers.length) { st.layers = layers; n += 1; }
    if (r.file && st.photos.length < MAX_PHOTOS) {
      try { st.photos.push({ image: await Images.fromFile(r.file, undefined, { edit: false }) }); n += 1; } catch (e) { toast(e.message); }
    }
    paint();
    toast(n ? `Filled ${n} field${n === 1 ? '' : 's'}. Please check them.` : 'The AI found nothing to fill.');
  };

  const choose = async (capture) => {
    const picked = capture ? [await Images.pick({ capture: true })].filter(Boolean) : await Images.pick({ multiple: true });
    const room = MAX_PHOTOS - st.photos.length;
    if (picked.length > room) toast(`A test tile holds up to ${MAX_PHOTOS} photos.`);
    for (const f of picked.slice(0, Math.max(0, room))) {
      try { st.photos.push({ image: await Images.fromFile(f, undefined, { edit: picked.length === 1 }) }); } catch (e) { toast(e.message); }
    }
    paint();
  };

  sheet = openSheet({
    title: editing ? 'Edit Test Tile' : 'New Test Tile', confirmLabel: 'Save', size: 'large', body: '<div id="tt-form"></div>',
    onCancel: () => offPaste(),
    async onConfirm(h) {
      if (!st.photos.length) { toast('Add at least one photo.'); return false; }
      h.setBusy(true);
      saving = true;
      try {
        await saveTile(tile, st, origTested);
        toast(editing ? 'Saved' : 'Test tile added');
        onSaved?.();
        offPaste();
        return true;
      } catch (e) {
        toast(`Could not save: ${e.message}`, 5000);
        saving = false;
        h.setBusy(false);
        return false;
      }
    },
  });
  // Dán ảnh (Ctrl+V / Cmd+V) thì tự thêm vào mục Photos (2026-12-03).
  offPaste = bindPasteImages(sheet.el, async (files) => {
    sheet.setConfirmEnabled(false); // không cho Save giữa lúc đang đọc ảnh
    let n = 0;
    try {
      for (const f of files) {
        if (st.photos.length >= MAX_PHOTOS) break;
        try { st.photos.push({ image: await Images.fromFile(f, undefined, { edit: files.length === 1 }) }); n += 1; } catch (err) { toast(err.message); }
      }
    } finally { paint(); }
    toast(n < files.length ? `Added ${n} of ${files.length} (a test tile holds up to ${MAX_PHOTOS} photos).` : `${n} photo${n === 1 ? '' : 's'} pasted`);
  }, { enabled: () => !saving });
  paint();
}

async function saveTile(tile, st, origTested) {
  const editing = !!tile;
  const testedAt = editing && st.tested === origTested ? tile.tested_at : new Date(`${st.tested}T12:00:00`).toISOString();
  const rec = Records.testTile({
    ...(editing ? tile : {}),
    name: st.name.trim(),
    layers: st.layers.map((l) => ({
      ...(l.src || {}), glaze_id: l.glaze.id || null, glaze_name: l.glaze.name || '', brand: l.glaze.brand || '',
      method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats, location: l.location || '', notes: l.notes || '',
    })),
    clay_body: st.clayBody.trim(), cone_temp: st.cone, atmosphere: st.atmosphere, rating: st.rating || null, notes: st.notes.trim(), tested_at: testedAt,
  });
  await Store.save('test_tiles', rec);
  for (const p of st.removed) await Store.remove('photos', p.id);
  const kept = st.photos.filter((p) => p.existing).map((p) => time(p.existing));
  let base = Math.max(Date.now(), kept.length ? Math.max(...kept) + 1 : 0);
  // Thứ tự: mặc định ảnh mới nằm cuối theo thời gian. Khi đã kéo thả hoặc ảnh mới đứng trước ảnh cũ thì gán sort_order cho cả bộ ảnh.
  const had = st.photos.filter((p) => p.existing);
  const origOrder = (st.origIds || []).filter((id) => had.some((p) => p.existing.id === id));
  const reorder = had.map((p) => p.existing.id).join() !== origOrder.join()
    || st.photos.some((p, i) => !p.existing && st.photos.slice(i + 1).some((x) => x.existing));
  const stampBase = Date.now();
  const stampOf = (i) => stampBase - (st.photos.length - 1 - i) * 1000;
  for (let i = 0; i < st.photos.length; i += 1) {
    const p = st.photos[i];
    if (p.existing) {
      if (reorder) await Store.save('photos', { ...Store.editable(p.existing), sort_order: stampOf(i) });
      continue;
    }
    const photo = Records.photo({ test_tile_id: rec.id, category: 'Finished', captured_at: new Date(base++).toISOString(), sort_order: reorder ? stampOf(i) : null });
    const paths = await Images.save('photo', photo.id, p.image);
    photo.image_path = paths.imagePath;
    photo.thumbnail_path = paths.thumbnailPath;
    await Store.save('photos', photo);
  }
}
