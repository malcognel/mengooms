// My Pieces: searchable, filterable list of pieces and collections.
import { esc, debounce } from '../core/dom.js?v=521a9f4b49';
import { Store } from '../core/store.js?v=521a9f4b49';
import { bindQuickRename } from '../ui/quick-rename.js?v=521a9f4b49';
import { Router } from '../core/router.js?v=521a9f4b49';
import { Images } from '../core/images.js?v=521a9f4b49';
import { CONES, FORMING_METHODS } from '../data/constants.js?v=521a9f4b49';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js?v=521a9f4b49';
import { Library } from '../data/library.js?v=521a9f4b49';
import {
  glazeContext, time, byPhotoOrder, displayPhoto, clayByName, clayImage, glazeThumbCached, layerLabel, projectStage, itemStages, stageChip, sortIndex, stageConfig,
} from '../data/derive.js?v=521a9f4b49';
import { icon } from '../ui/icons.js?v=521a9f4b49';
import { openMenu, closeMenu, openSheet, toast } from '../ui/overlay.js?v=521a9f4b49';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js?v=521a9f4b49';
import { deleteRecord, duplicateRecord } from './piece-actions.js?v=521a9f4b49';
import { StageSheets } from './stage-sheets.js?v=521a9f4b49';
import { openCombineSheet } from './combine-sheet.js?v=521a9f4b49';
import { thumbImgs, bindAlbumThumbs } from '../ui/album.js?v=521a9f4b49';
import { matChip } from '../ui/mat-chips.js?v=521a9f4b49';
import { excelButton, openExcelMenu } from '../ui/excel-ui.js?v=521a9f4b49';

const NOT_STARTED = ['Draft', 'Complete', 'Sold', 'Archived'];

import { layoutPref, layoutIcon, layoutChoices } from '../ui/layout-pref.js?v=521a9f4b49';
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
    ...(state.combine ? [] : ctx.collections.map((rec) => ({ kind: 'collection', rec }))),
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
    ${state.combine ? `<span class="pj-check ${picked ? 'is-on' : ''}">${icon(picked ? 'check' : 'circle', 16)}</span>` : ''}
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

function drawList() {
  const box = host.querySelector('#pj-list');
  const list = entries().filter((e) => matchesChip(e) && matchesSearch(e) && matchesFilters(e));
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

/** Popup sửa nhanh món hoặc collection; chi tiết (kích thước, men, ảnh, giai đoạn) vẫn ở trang riêng qua "Open full page". */
let quickEditOpening = false;
async function quickEdit(kind, rec) {
  if (quickEditOpening) return; // bấm nhanh nhiều lần không mở chồng popup
  quickEditOpening = true;
  const clays = await Library.clays().catch(() => []).finally(() => { quickEditOpening = false; });
  const s = { name: rec.name || '', form: rec.form || '', clayBody: rec.clay_body || '', method: rec.forming_method || '', methodChanged: false };
  const page = `${kind === 'project' ? '#project/' : '#collection/'}${rec.id}`;
  openSheet({
    title: kind === 'project' ? 'Edit Piece' : 'Edit Collection', confirmLabel: 'Save', size: 'large',
    body: `<div class="field-group">
      <div><label class="field-label" for="qe-name">NAME</label><input class="field" id="qe-name" maxlength="120" value="${esc(s.name)}"></div>
      <div><span class="field-label">FORM</span>${formPickerHtml('qe-form', s.form)}</div>
      <div><span class="field-label">CLAY BODY</span>${clays.length
    ? `<button type="button" class="picker ${s.clayBody ? 'is-dark' : 'is-placeholder'}" id="qe-clay"><span class="picker-text">${esc(s.clayBody || 'Select…')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="field" id="qe-clay-text" placeholder="Stoneware…" value="${esc(s.clayBody)}">`}</div>
      <div><span class="field-label">METHOD</span><button type="button" class="picker" id="qe-method"><span class="picker-text">${esc(s.method || 'Select…')}</span>${icon('chevrons', 11)}</button></div>
      <div><label class="field-label" for="qe-loc">LOCATION</label><input class="field" id="qe-loc" placeholder="Studio shelf…" value="${esc(rec.location || '')}"></div>
      <div><label class="field-label" for="qe-notes">NOTES</label><textarea class="textarea" id="qe-notes">${esc(rec.notes || '')}</textarea></div>
      <button type="button" class="link-btn" id="qe-open">Open full page (photos, glazes, stages, size)</button>
    </div>`,
    onMount(el, sheet) {
      const name = el.querySelector('#qe-name');
      name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
      sheet.setConfirmEnabled(!!name.value.trim());
      bindFormPicker(el, 'qe-form', () => s.form, (v) => { s.form = v; });
      const clayBtn = el.querySelector('#qe-clay');
      if (clayBtn) clayBtn.onclick = () => openMenu(clayBtn, Library.claySections(clays, (c) => c.name === s.clayBody, (c) => {
        s.clayBody = c.name;
        Library.markClayUsed(c);
        clayBtn.classList.add('is-dark');
        clayBtn.classList.remove('is-placeholder');
        clayBtn.querySelector('.picker-text').textContent = c.name;
      }));
      const methodBtn = el.querySelector('#qe-method');
      methodBtn.onclick = () => openMenu(methodBtn, [{ items: FORMING_METHODS.map((m) => ({
        label: m, selected: m === s.method, onSelect: () => { s.method = m; s.methodChanged = true; methodBtn.querySelector('.picker-text').textContent = m; },
      })) }]);
      el.querySelector('#qe-open').onclick = async () => { await sheet.requestCancel?.(); if (!sheet.el.isConnected) Router.navigate(page); };
    },
    onConfirm: async (sheet) => {
      sheet.setBusy(true);
      try {
        const el = sheet.el;
        const clayText = el.querySelector('#qe-clay-text');
        const cur = recordOf(kind, rec.id) || rec; // bản mới nhất lúc lưu
        await Store.save(tableOf(kind), {
          ...Store.editable(cur), name: el.querySelector('#qe-name').value.trim(), form: s.form,
          clay_body: clayText ? clayText.value.trim() : s.clayBody, ...(s.methodChanged ? { forming_method: s.method } : {}),
          location: el.querySelector('#qe-loc').value.trim(), notes: el.querySelector('#qe-notes').value,
        });
      } catch (e) {
        toast(`Could not save: ${e.message}`, 5000);
        sheet.setBusy(false);
        return false;
      }
      await reload().catch((e) => toast(`Saved, but could not refresh: ${e.message}`, 5000));
      return true;
    },
  });
}

function toggleSelected(id) {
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
    { items: [{ label: 'Combine into Collection', onSelect: () => { state.combine = true; state.selected = new Set(); draw(); } }] },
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

function endCombine() {
  state.combine = false;
  state.selected = new Set();
  document.getElementById('pj-combine-bar')?.remove();
}

function drawCombineBar() {
  let bar = document.getElementById('pj-combine-bar');
  if (!state.combine) { bar?.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'pj-combine-bar';
    bar.className = 'pj-combine-bar';
    document.body.append(bar);
  }
  const n = state.selected.size;
  bar.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" id="pj-cb-cancel">Cancel</button>
    <span>${n} selected</span>
    <button type="button" class="btn btn-primary btn-sm" id="pj-cb-go" ${n >= 2 ? '' : 'disabled'}>Combine</button>`;
  bar.querySelector('#pj-cb-cancel').onclick = () => { endCombine(); draw(); };
  bar.querySelector('#pj-cb-go').onclick = () => {
    const picked = [...state.selected].map((id) => ctx.projectsById[id]).filter(Boolean);
    openCombineSheet(picked, ctx, stages, () => { endCombine(); });
  };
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
    endCombine();
  },
};
