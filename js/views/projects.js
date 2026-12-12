// My Pieces: searchable, filterable list of pieces and collections.
import { esc, debounce } from '../core/dom.js?v=2ec6fe77f2';
import { Store } from '../core/store.js?v=2ec6fe77f2';
import { bindQuickRename } from '../ui/quick-rename.js?v=2ec6fe77f2';
import { Router } from '../core/router.js?v=2ec6fe77f2';
import { Images } from '../core/images.js?v=2ec6fe77f2';
import { CONES, FORMING_METHODS } from '../data/constants.js?v=2ec6fe77f2';
import { Library } from '../data/library.js?v=2ec6fe77f2';
import {
  glazeContext, time, byPhotoOrder, displayPhoto, clayByName, clayImage, glazeThumbCached, layerLabel, projectStage, itemStages, stageChip, sortIndex, stageConfig,
} from '../data/derive.js?v=2ec6fe77f2';
import { icon } from '../ui/icons.js?v=2ec6fe77f2';
import { openMenu, closeMenu, openSheet, toast, confirmDialog } from '../ui/overlay.js?v=2ec6fe77f2';
import { FiringCost } from '../data/firing-cost.js?v=2ec6fe77f2';
import { Records } from '../data/records.js?v=2ec6fe77f2';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js?v=2ec6fe77f2';
import { deleteRecord, deleteSilently, duplicateRecord } from './piece-actions.js?v=2ec6fe77f2';
import { StageSheets } from './stage-sheets.js?v=2ec6fe77f2';
import { openQuickEdit } from './piece-quick-edit.js?v=2ec6fe77f2';
import { openCombineSheet } from './combine-sheet.js?v=2ec6fe77f2';
import { ungroupCollectionById } from './collection-detail.js?v=2ec6fe77f2';
import { thumbImgs, bindAlbumThumbs } from '../ui/album.js?v=2ec6fe77f2';
import { matChip } from '../ui/mat-chips.js?v=2ec6fe77f2';
import { excelButton, openExcelMenu, exportSelected } from '../ui/excel-ui.js?v=2ec6fe77f2';
import { bindMarquee } from '../ui/marquee-select.js?v=2ec6fe77f2';
import { showSelectBar, removeSelectBar } from '../ui/select-bar.js?v=2ec6fe77f2';
import { setSelectionContext, clearSelectionContext } from '../ui/context-menu.js?v=2ec6fe77f2';

const NOT_STARTED = ['Draft', 'Complete', 'Sold', 'Archived'];

import { layoutPref, layoutIcon, layoutChoices } from '../ui/layout-pref.js?v=2ec6fe77f2';
const pjLayout = layoutPref('pp_pieces_layout');
const state = { chip: 'all', search: '', filters: {}, combine: false, selected: new Set(), sort: 'newest' };
const SORTS = [
  { v: 'newest', l: 'Newest first' },
  { v: 'oldest', l: 'Oldest first' },
  { v: 'updated', l: 'Recently updated' },
  { v: 'name', l: 'Name (A–Z)' },
  { v: 'name-desc', l: 'Name (Z–A)' },
];
let host = null;
let ctx = null;
let stages = [];

// ---------- Derived values ----------
const stageOfProject = (p) => projectStage(ctx.stagesByProject[p.id]);
const itemStageList = (c) => itemStages(ctx.itemsByCollection[c.id], ctx.stagesByCollection[c.id]);
const stageConfigOf = (raw) => stageConfig(stages, raw);
const entryStage = (c) => projectStage(ctx.stagesByCollection[c.id]) || 'Project';

/** Collection-level glazes plus every item's own. */
function collectionApps(c) {
  const own = ctx.appsByCollection[c.id] || [];
  const fromItems = (ctx.itemsByCollection[c.id] || []).flatMap((i) => ctx.appsByItem[i.id] || []);
  return [...new Map([...own, ...fromItems].map((a) => [a.id, a])).values()];
}

const glazeNames = (apps) => apps.map((a) => ctx.glazesById[a.glaze_id]?.name).filter(Boolean);

function entries() {
  const rows = [
    ...ctx.projects.map((rec) => ({ kind: 'project', rec })),
    ...ctx.collections.map((rec) => ({ kind: 'collection', rec })),
  ];
  const nm = (e) => String(e.rec.name || '');
  const cmp = {
    oldest: (a, b) => time(a.rec, 'created_at') - time(b.rec, 'created_at'),
    updated: (a, b) => (time(b.rec, 'updated_at') || time(b.rec, 'created_at')) - (time(a.rec, 'updated_at') || time(a.rec, 'created_at')),
    name: (a, b) => nm(a).localeCompare(nm(b), undefined, { sensitivity: 'base' }),
    'name-desc': (a, b) => nm(b).localeCompare(nm(a), undefined, { sensitivity: 'base' }),
  }[state.sort] || ((a, b) => time(b.rec, 'created_at') - time(a.rec, 'created_at'));
  return rows.sort(cmp);
}

function matchesChip({ kind, rec }) {
  const chip = state.chip;
  if (kind === 'project') {
    const stage = stageOfProject(rec);
    if (chip === 'all') return stage !== 'Archived';
    if (chip === 'shared') return rec.is_shared_with_me === true;
    if (rec.is_shared_only) return false;
    if (chip === 'progress') return !NOT_STARTED.includes(stage);
    return stage === chip;
  }
  const raws = itemStageList(rec);
  const any = raws.length ? raws : [entryStage(rec)];
  if (chip === 'all') return !raws.length || raws.some((s) => s !== 'Archived');
  if (chip === 'shared') return rec.is_shared_with_me === true;
  if (chip === 'progress') return any.some((s) => !NOT_STARTED.includes(s));
  return any.includes(chip);
}

function matchesSearch({ kind, rec }) {
  const q = state.search.trim().toLowerCase();
  if (!q) return true;
  const glazeBits = (apps) => apps.flatMap((a) => { const g = ctx.glazesById[a.glaze_id] || {}; return [g.name, g.brand, a.notes]; });
  const entryBits = (list) => (list || []).flatMap((e) => [e.stage, e.location, e.notes]);
  const base = [rec.name, rec.clay_body, rec.form, rec.location, rec.studio_name, rec.cone_temp, rec.notes, rec.forming_method];
  const extra = kind === 'project'
    ? [rec.customer_tag, ...glazeBits(ctx.appsByProject[rec.id] || []), ...entryBits(ctx.stagesByProject[rec.id])]
    : [...glazeBits(collectionApps(rec)), ...(ctx.itemsByCollection[rec.id] || []).map((i) => i.notes), ...entryBits(ctx.stagesByCollection[rec.id])];
  return [...base, ...extra].some((v) => (v || '').toLowerCase().includes(q));
}

function matchesFilters({ kind, rec }) {
  const f = state.filters;
  if (f.clay && rec.clay_body !== f.clay) return false;
  if (f.form && rec.form !== f.form) return false;
  if (f.cone && rec.cone_temp !== f.cone) return false;
  if (f.method && rec.forming_method !== f.method) return false;
  if (f.studio && rec.studio_name !== f.studio) return false;
  if (f.glazes?.length) {
    const apps = kind === 'project' ? ctx.appsByProject[rec.id] || [] : collectionApps(rec);
    const names = new Set(glazeNames(apps));
    if (!f.glazes.every((g) => names.has(g))) return false;
  }
  return true;
}

/** Đường dẫn ảnh bìa: thumbnail; ở kiểu Cards lớn dùng ảnh gốc cho nét (thumbnail chỉ 200-300px). */
const pick = (o) => (pjLayout.get() !== 'list' ? o.image_path || o.thumbnail_path : o.thumbnail_path || o.image_path);
function thumbPath({ kind, rec }) {
  if (kind === 'project') {
    const p = displayPhoto(rec, ctx.photosByProject[rec.id]);
    return p && pick(p);
  }
  const ownList = ctx.photosByCollection[rec.id] || [];
  const own = (rec.display_photo_id && ownList.find((p) => p.id === rec.display_photo_id)) || [...ownList].sort(byPhotoOrder)[0];
  if (own) return pick(own);
  const items = [...(ctx.itemsByCollection[rec.id] || [])].sort((a, b) => a.item_index - b.item_index);
  const chosen = rec.display_photo_item_index != null ? items.find((i) => i.item_index === rec.display_photo_item_index) : null;
  const item = chosen?.thumbnail_path || chosen?.image_path ? chosen : items.find((i) => i.thumbnail_path || i.image_path);
  return item && pick(item);
}

/** Ảnh hover của thẻ (2026-12-03): ảnh đã chọn trong trang món (hover_photo_id); chưa chọn thì ảnh kế tiếp sau ảnh bìa. */
function hoverPath(entry) {
  const { kind, rec } = entry;
  const list = (kind === 'project' ? ctx.photosByProject : ctx.photosByCollection)[rec.id] || [];
  const p = rec.hover_photo_id && list.find((x) => x.id === rec.hover_photo_id);
  if (p) return pick(p);
  const cover = thumbPath(entry);
  const next = [...list].sort(byPhotoOrder).find((x) => x.thumbnail_path !== cover && x.image_path !== cover);
  return next ? pick(next) : null;
}

/** Album của thẻ: ảnh bìa trước, rồi các ảnh khác (cũ trước). Collection chưa có ảnh riêng thì dùng ảnh các item. */
function albumOf(entry) {
  const { kind, rec } = entry;
  const list = [...((kind === 'project' ? ctx.photosByProject : ctx.photosByCollection)[rec.id] || [])].sort(byPhotoOrder);
  const full = (p) => p.image_path || p.thumbnail_path;
  const paths = list.map(full);
  if (!paths.length && kind === 'collection') {
    return [...(ctx.itemsByCollection[rec.id] || [])].sort((a, b) => a.item_index - b.item_index).map((i) => i.image_path || i.thumbnail_path).filter(Boolean);
  }
  const cover = thumbPath(entry);
  const ci = list.findIndex((p) => p.thumbnail_path === cover || p.image_path === cover);
  if (ci > 0) paths.unshift(paths.splice(ci, 1)[0]);
  return paths;
}

// ---------- Markup ----------
function stageHtml({ kind, rec }) {
  if (kind === 'project') return rec.is_shared_only ? '' : stageChip(stages, stageOfProject(rec));
  const raws = itemStageList(rec);
  const distinct = [...new Set(raws)];
  if (distinct.length > 1) {
    return distinct.sort((a, b) => sortIndex(stages, a) - sortIndex(stages, b))
      .map((s) => stageChip(stages, s, { count: raws.filter((x) => x === s).length })).join('');
  }
  return stageChip(stages, distinct[0] || entryStage(rec));
}

/** Chip đất, men, cone kèm ảnh nhỏ cho thẻ. */
function matsHtml({ kind, rec }) {
  const apps = kind === 'project' ? ctx.appsByProject[rec.id] || [] : collectionApps(rec);
  // Mỗi lớp men một chip (không gộp lớp trùng men), có "3x" khi nhiều lớp phủ như bên Test Tile; hiện đủ, không cắt.
  const layers = [...apps].sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).map((a) => ({ a, g: ctx.glazesById[a.glaze_id] })).filter((x) => x.g);
  const chips = [
    rec.clay_body ? matChip(rec.clay_body, clayImage(clayByName(rec.clay_body, ctx), ctx), 'clay') : '',
    ...layers.map(({ a, g }) => matChip(layerLabel({ glaze_name: g.name, method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats }), glazeThumbCached(g, ctx), 'glaze')),
    rec.cone_temp ? matChip(rec.cone_temp, '', 'plain') : '',
  ].filter(Boolean);
  return chips.join('');
}

function cardHtml(entry) {
  const { kind, rec } = entry;
  const path = thumbPath(entry);
  const sub = rec.form || '';
  const mats = matsHtml(entry);
  const picked = state.combine && state.selected.has(rec.id);
  const name = rec.name || 'Untitled';
  return `<div class="pj-card ${picked ? 'is-selected' : ''}" data-kind="${kind}" data-id="${esc(rec.id)}" role="${state.combine ? 'checkbox' : 'link'}" ${state.combine ? `aria-checked="${picked}"` : ''} tabindex="0" aria-label="${esc(name)}">
    ${state.combine ? `<span class="pj-check ${picked ? 'is-on' : ''}">${icon('check', 14)}</span>` : ''}
    <span class="pj-thumb">
      <span class="pj-fallback">${icon(kind === 'project' ? 'cup' : 'stack', 22)}</span>
      ${path ? thumbImgs(path, hoverPath(entry)) : ''}
      ${kind === 'collection' ? `<span class="pj-qty">×${rec.quantity ?? (ctx.itemsByCollection[rec.id] || []).length}</span>` : ''}
    </span>
    <span class="pj-main">
      <span class="pj-name">${esc(name)}</span>
      ${sub ? `<span class="pj-sub">${esc(sub)}</span>` : ''}
      ${mats ? `<span class="pj-mats">${mats}</span>` : ''}
      <span class="pj-badges">${rec.is_shared_with_me ? `<span class="badge badge--terracotta">${icon('people', 11)}Shared</span>` : ''}${stageHtml(entry)}</span>
    </span>
    ${state.combine || rec.is_shared_only ? '' : `<button type="button" class="pj-next" data-next title="Move to the next stage" aria-label="Next step for ${esc(name)}">Next ${icon('chevronRight', 12)}</button>`}
    ${state.combine ? '' : `<button type="button" class="icon-link pj-more" data-more aria-label="Actions for ${esc(name)}">${icon('dotsRing', 22)}</button>`}
  </div>`;
}

function filterChipsHtml() {
  const f = state.filters;
  const chips = [];
  if (f.clay) chips.push([`Clay: ${f.clay}`, 'clay']);
  if (f.form) chips.push([`Form: ${f.form}`, 'form']);
  if (f.cone) chips.push([`Cone: ${f.cone}`, 'cone']);
  if (f.method) chips.push([`Method: ${f.method}`, 'method']);
  if (f.studio) chips.push([`Studio: ${f.studio}`, 'studio']);
  if (f.glazes?.length) chips.push([`Glazes: ${[...f.glazes].sort().join(', ')}`, 'glazes']);
  if (!chips.length) return '';
  return `<div class="fchips">${chips.map(([label, key]) => `<span class="fchip">${esc(label)}<button type="button" data-rmf="${key}" aria-label="Remove ${esc(label)}">${icon('close', 10)}</button></span>`).join('')}<button type="button" class="fchip-clear" data-clearf>Clear all</button></div>`;
}

function activeFilterCount() {
  return Object.values(state.filters).filter((v) => (Array.isArray(v) ? v.length : v)).length;
}

function draw() {
  const chips = [{ v: 'all', l: 'All' }, { v: 'progress', l: 'In Progress' }, { v: 'shared', l: 'Shared' },
    ...stages.filter((s) => s.is_visible !== false).map((s) => ({ v: s.base_name, l: s.display_name }))];
  const n = activeFilterCount();
  host.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">My Pieces</h1>
      <span class="head-actions">
        ${excelButton('pj-xl')}
        <button type="button" class="icon-btn" id="pj-layout" aria-label="Change view" title="Change view" aria-haspopup="menu">${icon(layoutIcon(pjLayout.get()), 17)}</button>
        <button type="button" class="gz-add-btn" id="pj-add" aria-label="Add" aria-haspopup="menu">${icon('plus', 18)}</button>
      </span>
    </div>
    <div class="search-row">
      <div class="search search--2">
        ${icon('search', 16)}
        <input type="text" id="pj-q" placeholder="Search by name, glaze, clay, studio..." value="${esc(state.search)}" aria-label="Search pieces">
        <button type="button" class="search-clear" id="pj-q-clear" aria-label="Clear search" ${state.search ? '' : 'hidden'}>${icon('xCircle', 16)}</button>
        <button type="button" class="filter-btn filter-btn--2 ${n ? 'is-active' : ''}" id="pj-filter" aria-label="Filters" title="Filters">${icon('filter', 18)}</button>
        <button type="button" class="filter-btn ${state.sort !== 'newest' ? 'is-active' : ''}" id="pj-sort" aria-label="Sort: ${esc(SORTS.find((s) => s.v === state.sort)?.l || '')}" title="Sort">${icon('list', 18)}</button>
      </div>
    </div>
    ${filterChipsHtml()}
    <div class="chips pj-chips" role="radiogroup" aria-label="Stage filter">
      ${chips.map((c) => `<button type="button" class="pj-chip ${state.chip === c.v ? 'is-on' : ''}" role="radio" aria-checked="${state.chip === c.v}" data-chip="${esc(c.v)}">${esc(c.l)}</button>`).join('')}
    </div>
    <div id="pj-list"></div>`;
  drawList();
  bind();
}

/** Thẻ đang hiện theo chip, tìm kiếm và bộ lọc. */
const visibleEntries = () => entries().filter((e) => matchesChip(e) && matchesSearch(e) && matchesFilters(e));

let marqueeOff = null; // gỡ bộ nghe kéo khung khi rời trang
function drawList() {
  const box = host.querySelector('#pj-list');
  const list = visibleEntries();
  if (state.combine) { // bộ lọc hoặc tìm kiếm đổi thì bỏ các thẻ đang ẩn khỏi lựa chọn
    const vis = new Set(list.map((e) => e.rec.id));
    state.selected = new Set([...state.selected].filter((id) => vis.has(id)));
  }
  const filtered = state.search || activeFilterCount() || state.chip !== 'all';
  box.innerHTML = list.length
    ? `<div class="pj-grid ${pjLayout.get() !== 'list' ? 'pj-grid--big' : ''} ${pjLayout.get() === 'feed' ? 'pj-grid--feed' : ''}">${list.map(cardHtml).join('')}</div>`
    : emptyHtml(filtered
      ? { icon: 'search', title: 'No matching pieces', text: 'Try a different search or clear the filters.' }
      : { icon: 'cup', title: 'No pieces yet', text: 'Tap + to track your first piece' });
  Images.hydrate(box);
  bindQuickRename(box, {
    sel: '.pj-name', enabled: (el) => !state.combine && !recordOf(el.closest('.pj-card').dataset.kind, el.closest('.pj-card').dataset.id)?.is_shared_with_me,
    current: (el) => recordOf(el.closest('.pj-card').dataset.kind, el.closest('.pj-card').dataset.id)?.name || '',
    save: async (el, v) => {
      const card = el.closest('.pj-card'), kind = card.dataset.kind, rec = recordOf(kind, card.dataset.id);
      await Store.save(tableOf(kind), { ...Store.editable(rec), name: v });
      rec.name = v;
      card.setAttribute('aria-label', v);
      return v;
    },
  });
  // Kéo khung chọn nhiều thẻ (2026-12-06): kéo xong tự vào chế độ chọn nhiều, bản chia sẻ của người khác bị bỏ qua.
  marqueeOff = bindMarquee(box, {
    cardSel: '.pj-card', idOf: (c) => c.dataset.id,
    canSelect: (c) => !isShared(recordOf(c.dataset.kind, c.dataset.id)),
    getSelected: () => state.selected,
    onCommit: (ids) => {
      if (!ids.size && !state.combine) return;
      state.combine = true; state.selected = new Set(ids);
      drawList(); drawCombineBar();
    },
  });
  box.querySelectorAll('.pj-card').forEach((card) => {
    const open = () => {
      if (state.combine) { toggleSelected(card.dataset.id); return; }
      const rec = recordOf(card.dataset.kind, card.dataset.id);
      // Bấm thẻ mở popup sửa nhanh (2026-12-05); bản của người khác chia sẻ thì chỉ xem, vào thẳng trang chi tiết.
      if (rec && !rec.is_shared_with_me && !rec.is_shared_only) { quickEdit(card.dataset.kind, rec); return; }
      Router.navigate(`${card.dataset.kind === 'project' ? '#project/' : '#collection/'}${card.dataset.id}`);
    };
    card.onclick = (e) => { if (!e.target.closest('[data-more],[data-next]')) open(); };
    card.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('[data-more],[data-next]')) open(); };
    const next = card.querySelector('[data-next]');
    if (next) next.onclick = (e) => { e.stopPropagation(); advance(card.dataset.kind, card.dataset.id); };
    const more = card.querySelector('[data-more]');
    if (more) more.onclick = (e) => { e.stopPropagation(); rowMenu(more, card.dataset.kind, card.dataset.id); };
  });
  // Bấm ảnh trên thẻ mở album (2026-12-03); khi đang chọn để gộp thì bấm ảnh vẫn là chọn thẻ.
  if (!state.combine) {
    bindAlbumThumbs(box, (card) => {
      const kind = card.dataset.kind;
      const rec = (kind === 'project' ? ctx.projectsById : ctx.collectionsById)?.[card.dataset.id];
      return rec ? albumOf({ kind, rec }) : [];
    });
  }
}

/** Bấm thẻ mở popup sửa nhanh (js/views/piece-quick-edit.js). */
function quickEdit(kind, rec) {
  return openQuickEdit({ kind, rec, getCtx: () => ctx, reload, table: tableOf(kind) });
}

const isShared = (rec) => !!(rec?.is_shared_with_me || rec?.is_shared_only);

function toggleSelected(id) {
  const rec = ctx.projectsById[id] || ctx.collectionsById[id];
  if (isShared(rec)) { toast('Shared pieces cannot be changed in bulk'); return; }
  if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
  drawList();
  drawCombineBar();
  host.querySelector(`.pj-card[data-id="${CSS.escape(id)}"]`)?.focus();
}

// ---------- Actions ----------
const recordOf = (kind, id) => (kind === 'project' ? ctx.projectsById[id] : ctx.collectionsById[id]);
const tableOf = (kind) => (kind === 'project' ? 'projects' : 'collections');

async function attempt(work) {
  try { if (await work()) await reload(); } catch (e) { toast(e.message || 'Something went wrong'); }
}

function advance(kind, id) {
  const rec = recordOf(kind, id);
  return kind === 'project' ? StageSheets.advanceProject(rec, reload) : StageSheets.advanceCollection(rec, reload);
}

function rowMenu(anchor, kind, id) {
  const rec = recordOf(kind, id);
  const setShared = (flag) => attempt(async () => { await Store.save(tableOf(kind), { ...Store.editable(rec), is_shared_only: flag }); return true; });
  const items = [{ label: 'View Details', onSelect: () => Router.navigate(`${kind === 'project' ? '#project/' : '#collection/'}${id}`) }]; // bấm thẻ giờ mở popup sửa nhanh nên cần lối vào trang chi tiết
  if (rec.is_shared_only) {
    items.push({ label: 'Start Tracking', onSelect: () => setShared(false) });
  } else {
    if (rec.is_shared_with_me) items.push({ label: 'Shared Only', onSelect: () => setShared(true) });
    const glazing = kind === 'project'
      ? stageConfigOf(stageOfProject(rec)).stage_type === 'glazing'
      : [entryStage(rec), ...itemStageList(rec)].some((x) => stageConfigOf(x).stage_type === 'glazing');
    if (glazing) {
      items.push({ label: 'Add Glaze', onSelect: () => (kind === 'project' ? StageSheets.addGlaze(rec, reload) : StageSheets.addCollectionGlaze(rec, {}, reload)) });
    }
    items.push({ label: 'Next Step', onSelect: () => advance(kind, id) });
  }
  if (!rec.is_shared_with_me && !rec.is_shared_only) {
    // Single firing riêng của món hoặc cả collection (2026-12-12)
    const single = FiringCost.isSingle(rec);
    items.push({ label: single ? 'Single firing: on (turn off)' : 'Single firing: off (turn on)', onSelect: () => attempt(async () => { await Store.save(tableOf(kind), { ...Store.editable(rec), single_fire: !single });
      if (kind === 'collection') for (const it of ctx.itemsByCollection?.[id] || []) if (typeof it.single_fire === 'boolean') await Store.save('collection_items', { ...Store.editable(it), single_fire: null }); // bỏ cài riêng của item để theo collection
      toast(single ? 'Bisque + glaze firing' : 'Single firing on'); return true; }) });
    if (kind === 'collection') items.push({ label: 'Ungroup', onSelect: () => ungroupCollectionById(id, reload) });
  }
  if (!rec.is_shared_with_me && !rec.is_shared_only) items.push({ label: 'Duplicate', onSelect: () => attempt(async () => { await duplicateRecord(kind, rec); toast('Duplicated'); return true; }) });
  items.push({ label: 'Delete', destructive: true, onSelect: () => attempt(() => deleteRecord(kind, rec)) });
  openMenu(anchor, [{ items }]);
}

function bind() {
  const q = host.querySelector('#pj-q');
  const clear = host.querySelector('#pj-q-clear');
  const refresh = debounce(drawList, 80);
  q.oninput = () => { state.search = q.value; clear.hidden = !q.value; refresh(); };
  clear.onclick = () => { state.search = ''; q.value = ''; clear.hidden = true; drawList(); q.focus(); };
  host.querySelectorAll('[data-chip]').forEach((b) => {
    b.onclick = () => { state.chip = state.chip === b.dataset.chip ? 'all' : b.dataset.chip; draw(); };
  });
  const add = host.querySelector('#pj-add');
  add.onclick = () => openMenu(add, [
    { items: [
      { label: 'New Piece', onSelect: () => Router.navigate('#new-project') },
      { label: 'New Collection', onSelect: () => Router.navigate('#new-collection') },
    ] },
    { items: [{ label: 'Select Multiple', onSelect: () => { state.combine = true; state.selected = new Set(); draw(); } }] },
  ]);
  drawCombineBar();
  host.querySelector('#pj-filter').onclick = filterSheet;
  host.querySelector('#pj-xl').onclick = (e) => { e.stopPropagation(); openExcelMenu(e.currentTarget, 'pieces', () => ProjectsView.render()); };
  const layoutBtn = host.querySelector('#pj-layout');
  layoutBtn.onclick = () => openMenu(layoutBtn, [{ items: layoutChoices().map((v) => ({
    label: { cards: 'Cards', feed: 'Large', list: 'List' }[v], selected: pjLayout.get() === v, onSelect: () => { pjLayout.set(v); draw(); },
  })) }]);
  const sortBtn = host.querySelector('#pj-sort');
  sortBtn.onclick = () => openMenu(sortBtn, [{ title: 'Sort by', items: SORTS.map((s) => ({ label: s.l, selected: state.sort === s.v, onSelect: () => { state.sort = s.v; draw(); } })) }]);
  host.querySelectorAll('[data-rmf]').forEach((b) => { b.onclick = () => { delete state.filters[b.dataset.rmf]; draw(); }; });
  const all = host.querySelector('[data-clearf]');
  if (all) all.onclick = () => { state.filters = {}; draw(); };
}

// Esc thoát chế độ chọn nhiều (overlay.js phát 'app:escape' khi không còn menu, hộp thoại hay sheet).
document.addEventListener('app:escape', () => { if (state.combine && host?.isConnected && host.offsetParent) { endCombine(); draw(); } });

function endCombine() {
  state.combine = false;
  state.selected = new Set();
  removeSelectBar();
  clearSelectionContext(ctxSel);
}

// Chuột phải khi đang chọn: menu Actions tại con trỏ (js/ui/context-menu.js).
const ctxSel = {
  get box() { return host?.querySelector('#pj-list'); }, cardSel: '.pj-card', count: () => state.selected.size,
  selectOnly: (card) => {
    const id = card.dataset.id;
    if (state.selected.has(id) || isShared(ctx.projectsById[id] || ctx.collectionsById[id])) return;
    state.selected = new Set([id]); drawList(); drawCombineBar();
  },
  openActions: (anchor) => bulkMenu(anchor),
};

function drawCombineBar() {
  if (!state.combine) { removeSelectBar(); clearSelectionContext(ctxSel); return; }
  setSelectionContext(ctxSel);
  const n = state.selected.size;
  const ids = () => visibleEntries().filter((e) => !isShared(e.rec)).map((e) => e.rec.id);
  showSelectBar(host.querySelector('#pj-list'), {
    count: n, allOn: n > 0 && n >= ids().length,
    onCancel: () => { endCombine(); draw(); },
    onAll: () => { const all = ids(); state.selected = state.selected.size >= all.length ? new Set() : new Set(all); drawList(); drawCombineBar(); },
    onActions: (anchor) => bulkMenu(anchor),
  });
}

// ---------- Thao tác hàng loạt (2026-12-05) ----------
/** Các món và collection đang chọn mà cậu sửa được (bản chia sẻ của người khác thì bỏ). */
function pickedEntries() {
  return [...state.selected].map((id) => (ctx.projectsById[id] ? { kind: 'project', rec: ctx.projectsById[id] } : ctx.collectionsById[id] ? { kind: 'collection', rec: ctx.collectionsById[id] } : null))
    .filter((x) => x && !x.rec.is_shared_with_me && !x.rec.is_shared_only);
}

/** Báo tiến độ thao tác hàng loạt (toast giữ lâu, toast kết quả sẽ thay thế). */
function progress(verb, done, total) { if (total > 1) toast(`${verb} ${done}/${total}…`, 60000); }

async function bulkPatch(patch, label) {
  const list = pickedEntries();
  if (!list.length) { toast('Nothing to change'); return; }
  let done = 0;
  try {
    for (const { kind, rec } of list) { await Store.save(tableOf(kind), { ...Store.editable(rec), ...patch }); done += 1; progress('Updating', done, list.length); }
    toast(`${label}: ${done} item${done === 1 ? '' : 's'}`);
  } catch (e) { toast(`Changed ${done} of ${list.length}, then failed: ${e.message || 'error'}`, 5000); }
  await reload();
}

async function bulkDelete() {
  const list = pickedEntries();
  if (!list.length) return;
  if (!(await confirmDialog(`Delete ${list.length} item${list.length === 1 ? '' : 's'}?`, 'Each piece or collection and all its photos, glazes, and stage history will be permanently deleted. This cannot be undone.', 'Delete', true))) return;
  let done = 0;
  try { for (const { kind, rec } of list) { await deleteSilently(kind, rec); done += 1; progress('Deleting', done, list.length); } toast(`Deleted ${done}`); } catch (e) { toast(`Deleted ${done} of ${list.length}, then failed: ${e.message || 'error'}`, 5000); }
  endCombine();
  await reload();
}

/**
 * Thêm men cho cả nhóm: mở sheet Add Glaze cho món đầu tiên, rồi chép các lớp mới sang những món còn lại.
 * Collection chép vào men cấp collection.
 */
const tkey = (t) => (t.kind === 'project' ? 'project_id' : 'collection_id');

async function bulkAddGlaze() {
  const list = pickedEntries();
  if (!list.length) return;
  const [first, ...rest] = list;
  const key = first.kind === 'project' ? 'project_id' : 'collection_id';
  const layersOf = async (rec) => (await Store.list('glaze_applications')).filter((a) => a[key] === rec.id && !a.collection_item_id);
  const before = new Set((await layersOf(first.rec)).map((a) => a.id));
  const copied = new Set(); // "<đích>|<lớp>" đã chép xong, để gọi onDone lần nữa không chép trùng
  const glazingIdx = sortIndex(stages, 'Glazing');
  const onDone = async () => {
    try {
      const fresh = (await layersOf(first.rec)).filter((a) => !before.has(a.id)).sort((a, b) => a.sequence - b.sequence);
      let n = 0;
      for (const t of rest) {
        const tk = t.kind === 'project' ? 'project_id' : 'collection_id';
        let seq = (await Store.list('glaze_applications')).filter((a) => a[tk] === t.rec.id && !a.collection_item_id).reduce((m, a) => Math.max(m, a.sequence || 0), 0);
        for (const a of fresh) {
          const key = `${t.rec.id}|${a.id}`;
          if (copied.has(key)) continue;
          seq += 1;
          await Store.save('glaze_applications', Records.glazeApplication({ ...a, result: '', project_id: t.kind === 'project' ? t.rec.id : null, collection_id: t.kind === 'collection' ? t.rec.id : null, collection_item_id: null, sequence: seq }));
          copied.add(key);
          n += 1;
        }
        // Như Add Glaze: món chưa tới Glazing thì chuyển sang Glazing.
        if (fresh.length) {
          const cur = t.kind === 'project' ? stageOfProject(t.rec) : entryStage(t.rec);
          if (sortIndex(stages, cur || 'Project') < glazingIdx) await Store.save('stage_entries', Records.stageEntry({ [tkey(t)]: t.rec.id, stage: 'Glazing' }));
        }
      }
      if (n) toast(`Glaze copied to ${rest.length} more item${rest.length === 1 ? '' : 's'}`);
    } catch (e) { toast(`Could not copy to the others: ${e.message || 'error'}`, 5000); }
    await reload();
  };
  if (first.kind === 'project') await StageSheets.addGlaze(first.rec, onDone); else await StageSheets.addCollectionGlaze(first.rec, {}, onDone);
}

/** Chuyển cả nhóm sang một giai đoạn: thêm một mục lịch sử giai đoạn cho từng món/collection (bỏ qua món đã ở giai đoạn đó). */
async function bulkStage(base, label) {
  const list = pickedEntries();
  if (!list.length) { toast('Nothing to change'); return; }
  const todo = list.filter((t) => (t.kind === 'project' ? stageOfProject(t.rec) : entryStage(t.rec)) !== base);
  let done = 0;
  try {
    for (const t of todo) { await Store.save('stage_entries', Records.stageEntry({ [tkey(t)]: t.rec.id, stage: base })); done += 1; progress('Moving', done, todo.length); }
    toast(done ? `Moved ${done} item${done === 1 ? '' : 's'} to ${label}` : `Already at ${label}`);
  } catch (e) { toast(`Moved ${done} of ${todo.length}, then failed: ${e.message || 'error'}`, 5000); }
  await reload();
}

function stageMenu(anchor) {
  const items = stages.filter((s) => s.is_visible !== false).map((s) => ({ label: s.display_name || s.base_name, onSelect: () => bulkStage(s.base_name, s.display_name || s.base_name) }));
  openMenu(anchor, [{ title: 'Move to stage', items }]);
}

function bulkMenu(anchor) {
  const list = pickedEntries();
  const providers = FiringCost.providers();
  const projects = list.filter((x) => x.kind === 'project').map((x) => x.rec);
  const sections = [
    { title: 'Firing', items: [
      { label: 'Single firing (glaze only)', onSelect: () => bulkPatch({ single_fire: true }, 'Single firing on') },
      { label: 'Bisque + glaze firing', onSelect: () => bulkPatch({ single_fire: false }, 'Two firings on') },
      ...(providers.length > 1 ? providers.map((p) => ({ label: `Provider: ${p.name}`, onSelect: () => bulkPatch({ firing_provider_id: p.id }, `Provider ${p.name}`) })) : []),
    ] },
    { items: [{ label: 'Change stage…', onSelect: () => setTimeout(() => stageMenu(anchor), 0) }, { label: 'Add Glaze to all', onSelect: bulkAddGlaze }, { label: 'Export selected (.xlsx)', onSelect: () => exportSelected('pieces', new Set(list.map((x) => x.rec.id))) }] },
    ...(projects.length >= 2 ? [{ items: [{ label: 'Combine into Collection', onSelect: () => openCombineSheet(projects, ctx, stages, () => { endCombine(); draw(); }) }] }] : []),
    { items: [{ label: 'Delete', destructive: true, onSelect: bulkDelete }] },
  ];
  openMenu(anchor, sections);
}

function filterSheet() {
  const all = [...ctx.projects, ...ctx.collections];
  const uniq = (k) => [...new Set(all.map((r) => r[k]).filter(Boolean))].sort();
  const f = { ...state.filters, glazes: [...(state.filters.glazes || [])] };
  const names = [...new Set(ctx.glazes.map((g) => g.name).filter(Boolean))].sort();
  const select = (key, label, options) => `<div class="row"><label class="row-label" for="pf-${key}">${label}</label><span class="row-value">
    <select class="select-inline" id="pf-${key}" data-key="${key}"><option value="">Any</option>${options.map((o) => `<option ${f[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></span></div>`;
  openSheet({
    title: 'Filter Pieces', confirmLabel: 'Apply', confirmDiscard: false, size: 'large',
    body: `<div class="group">
        ${select('clay', 'Clay Body', uniq('clay_body'))}
        ${select('form', 'Form', uniq('form'))}
        ${select('cone', 'Cone', CONES)}
        ${select('method', 'Method', FORMING_METHODS)}
        ${select('studio', 'Studio', uniq('studio_name'))}
      </div>
      <div class="section"><div class="section-title">Glazes</div>
        <div class="group group-pad"><div class="chips chips--wrap">${names.map((n) => `<button type="button" class="chip ${f.glazes.includes(n) ? 'active' : ''}" style="${f.glazes.includes(n) ? 'background:var(--cobalt)' : ''}" data-glaze="${esc(n)}">${esc(n)}</button>`).join('') || '<span class="caption">No glazes in your library yet.</span>'}</div></div></div>
      <button type="button" class="link-btn link-btn--danger" id="pf-reset">Reset All</button>`,
    onMount(el, sheet) {
      el.querySelectorAll('select[data-key]').forEach((s) => { s.onchange = () => { f[s.dataset.key] = s.value || undefined; }; });
      el.querySelectorAll('[data-glaze]').forEach((b) => {
        b.onclick = () => {
          const n = b.dataset.glaze;
          f.glazes = f.glazes.includes(n) ? f.glazes.filter((g) => g !== n) : [...f.glazes, n];
          b.classList.toggle('active', f.glazes.includes(n));
          b.style.background = f.glazes.includes(n) ? 'var(--cobalt)' : '';
        };
      });
      el.querySelector('#pf-reset').onclick = () => { state.filters = {}; sheet.close(); draw(); };
    },
    onConfirm() {
      state.filters = Object.fromEntries(Object.entries(f).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
      draw();
    },
  });
}

// ---------- View ----------
async function load() {
  [ctx, stages] = await Promise.all([glazeContext(), Library.stages()]);
}

async function reload() {
  await load();
  draw();
}

export const ProjectsView = {
  async render() {
    host = mount('projects');
    host.innerHTML = loadingHtml();
    try {
      await load();
      draw();
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render();
    }
  },
  cleanup() {
    closeMenu();
    marqueeOff?.(); marqueeOff = null;
    endCombine();
  },
};
