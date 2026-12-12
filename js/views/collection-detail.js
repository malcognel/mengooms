// Collection detail: like a piece, plus per-item cards (stage, glazes, weight, photo, notes, convert to piece).
import { Money } from '../core/money.js?v=8694cf94b6';
import { esc } from '../core/dom.js?v=8694cf94b6';
import { Store } from '../core/store.js?v=8694cf94b6';
import { Router } from '../core/router.js?v=8694cf94b6';
import { Images } from '../core/images.js?v=8694cf94b6';
import { bindPasteImages } from '../ui/photo-tools.js?v=8694cf94b6';
import { editSavedPhoto, hasOriginal, restoreSavedPhoto } from '../ui/photo-editor.js?v=8694cf94b6';
import { FORMING_METHODS } from '../data/constants.js?v=8694cf94b6';
import { Records } from '../data/records.js?v=8694cf94b6';
import { Library } from '../data/library.js?v=8694cf94b6';
import { GlazeUsage } from '../data/glaze-usage.js?v=8694cf94b6';
import { pieceCostLines, costTableHtml } from '../data/piece-cost.js?v=8694cf94b6';
import { FiringCost, FIRING_MODES } from '../data/firing-cost.js?v=8694cf94b6';
import { weightStageRow, dimStageRow, shapeRowsHtml, readShapeRows, bindShapeRows } from '../ui/shape-fields.js?v=8694cf94b6';
import {
  glazeContext, time, byPhotoOrder, projectStage, stageConfig, stageChip, sortIndex, applicationSummary, clayImage, glazeThumbCached,
} from '../data/derive.js?v=8694cf94b6';
import { matThumb } from '../ui/mat-chips.js?v=8694cf94b6';
import { icon } from '../ui/icons.js?v=8694cf94b6';
import { openMenu, closeMenu, alertDialog, confirmDialog, toast } from '../ui/overlay.js?v=8694cf94b6';
import { segmented, bindSegmented, toggle, num, fmtNum } from '../ui/controls.js?v=8694cf94b6';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js?v=8694cf94b6';
import { openLightbox } from '../ui/lightbox.js?v=8694cf94b6';
import { pieceGalleryTiles, pieceGalleryMenu, bindPieceGalleryEdit, bindPiecePaste } from '../ui/album.js?v=8694cf94b6';
import { Crop } from '../ui/crop.js?v=8694cf94b6';
import { mount, loadingHtml, errorHtml } from './support.js?v=8694cf94b6';
import { StageSheets, savePhoto } from './stage-sheets.js?v=8694cf94b6';
import { LibrarySheets } from './library-sheets.js?v=8694cf94b6';
import { methodPrefix } from '../ui/method-icons.js?v=8694cf94b6';
import { deleteRecord, deleteSilently } from './piece-actions.js?v=8694cf94b6';
import {
  timelineHtml, firingHtml, glazeCard, bindGlazeDeletes, bindGlazeSort, dateOf, weightText, dimsText, row,
} from './project-detail.js?v=8694cf94b6';

let host = null;
let st = null;

export const CollectionDetailView = {
  async render(id) {
    host = mount('collection-detail');
    host.innerHTML = loadingHtml();
    try {
      if (!st || st.id !== id) st = { id, editing: false, open: null, glazeItem: null, page: 0 };
      await load();
      if (!st.c) { host.innerHTML = '<div class="empty-state"><div class="empty-state-title">Collection not found</div></div>'; return; }
      draw();
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render(id);
    }
  },
  cleanup() { closeMenu(); },
};

async function load() {
  const [ctx, stages, clays, kilns, costs] = await Promise.all([glazeContext(), Library.stages(), Library.clays(), Library.kilns(), Store.list('material_costs')]);
  Object.assign(st, { ctx, stages, clays, kilns, costs, c: ctx.collectionsById[st.id] || null });
  if (st.c) st.draft = { ...st.c };
}

async function refresh(keepDraft = false) {
  const keep = st.draft;
  await load();
  if (!st.c) { Router.navigate('#projects'); return; }
  if (keepDraft) st.draft = { ...st.draft, ...keep, updated_at: st.draft.updated_at };
  draw();
}

// ---------- Derived ----------
const items = () => [...(st.ctx.itemsByCollection[st.c.id] || [])].sort((a, b) => a.item_index - b.item_index);
const entries = () => [...(st.ctx.stagesByCollection[st.c.id] || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
const photos = () => [...(st.ctx.photosByCollection[st.c.id] || [])].sort(byPhotoOrder);
const entryStage = () => projectStage(entries()) || 'Project';
const itemStage = (i) => i.stage || entryStage();
const sharedApps = () => (st.ctx.appsByCollection[st.c.id] || []).filter((a) => !a.collection_item_id).sort((a, b) => a.sequence - b.sequence);
const itemApps = (i) => [...(st.ctx.appsByItem[i.id] || [])].sort((a, b) => a.sequence - b.sequence);
const anyItemGlazes = () => items().some((i) => itemApps(i).length);
const effectiveApps = (i) => { const own = itemApps(i); return own.length ? own : anyItemGlazes() ? [] : sharedApps(); };
const kilnOf = () => st.kilns.find((k) => k.name === st.draft.studio_name) || null;
const varies = (field) => new Set(items().map((i) => i[field] ?? st.c[field])).size > 1;

function itemWeight(i) {
  const c = st.draft;
  if ((c.weight_unit || 'lb') === 'kg') { const kg = i.weight_kg ?? c.weight_kg; return kg > 0 ? `${kg} kg` : ''; }
  const lb = i.weight_pounds ?? c.weight_pounds;
  const oz = i.weight_ounces ?? c.weight_ounces;
  return lb || oz ? `${lb || 0} lb ${oz || 0} oz` : '';
}
function itemDims(i) {
  const c = st.draft;
  const v = [i.dim_length ?? c.dim_length, i.dim_width ?? c.dim_width, i.dim_height ?? c.dim_height];
  return v.some((x) => x > 0) ? `${v.map((x) => x || 0).join(' × ')} ${c.dim_unit || 'in'}${c.dim_stage === 'fired' ? ' (fired)' : ''}` : '';
}

// ---------- Material cost (2026-12-03) ----------
const WEIGHT_FIELDS = ['weight_pounds', 'weight_ounces', 'weight_kg'];
const DIM_FIELDS = ['dim_length', 'dim_width', 'dim_height'];

/**
 * Một item như một món: số của collection; item có form, đất riêng thì dùng của item;
 * cân và kích thước lấy của item khi tắt "All … the same" (item chưa nhập thì là 0).
 */
function itemPiece(i) {
  const c = st.draft;
  const p = { ...c };
  for (const k of ['form', 'clay_body', 'firing_provider_id']) if (i[k]) p[k] = i[k];
  if (typeof i.single_fire === 'boolean') p.single_fire = i.single_fire; // Single firing riêng của item (2026-12-12)
  if (!c.all_weights_same) for (const k of WEIGHT_FIELDS) p[k] = i[k] ?? 0;
  if (!c.all_dimensions_same) for (const k of DIM_FIELDS) p[k] = i[k] ?? 0;
  return p;
}

/** Độ co của đất đang chọn (%), lưu vào collection để quy kích thước sau nung về ướt. */
function syncShrink(d) {
  const clay = st.clays.find((x) => x.name === d.clay_body);
  const n = clay ? Library.shrinkagePercent(clay) : 0;
  d.fired_shrink_pct = n > 0 ? n : null;
}

/**
 * MATERIAL COST của cả collection: tính từng item như một món rồi gộp các dòng giống nhau
 * (cùng nhãn, cùng mô tả), ghi "× N" và số item khi không phải mọi item.
 */
function costHtml() {
  const list = items();
  if (!list.length) return '';
  const rules = GlazeUsage.rules();
  const groups = new Map();
  const add = (l, nums) => {
    const key = `${l.label}|${l.detail}|${l.hint || ''}`;
    const g = groups.get(key) || { ...l, amount: 0, items: [], missing: false };
    g.items.push(...nums);
    if (l.amount == null) g.missing = true; else g.amount += Math.round(l.amount);
    groups.set(key, g);
  };
  list.forEach((i) => {
    for (const l of pieceCostLines(itemPiece(i), effectiveApps(i), { glazesById: st.ctx.glazesById, costs: st.costs, rules, firing: false })) add(l, [i.item_index + 1]);
  });
  // Phí nung tính cho cả bộ theo cách nung đã chọn (2026-12-03): nung lẻ, đủ vỉ, nguyên lò.
  const mode = st.c.firing_mode || 'piece';
  for (const l of FiringCost.collection(list.map((i) => ({ piece: itemPiece(i), n: i.item_index + 1 })), mode, !!st.c.firing_self_load)) add(l, l.items);
  // Dòng Clay trước, rồi Glaze theo số thứ tự, rồi phí nung; giữ thứ tự item trong mỗi nhóm.
  const order = (l) => (l.label === 'Clay' ? 0 : / firing$/.test(l.label) ? 2 : 1);
  const lines = [...groups.values()].sort((a, b) => order(a) - order(b) || a.label.localeCompare(b.label, undefined, { numeric: true })).map((g) => ({
    label: g.label,
    detail: `${g.detail}${g.items.length > 1 && !g.whole ? ` · × ${g.items.length}` : ''}${g.items.length < list.length ? ` (item${g.items.length > 1 ? 's' : ''} ${g.items.join(', ')})` : ''}`,
    hint: g.hint, amount: g.missing ? null : g.amount,
  }));
  const total = lines.reduce((s, l) => s + (l.amount || 0), 0);
  const sold = list.reduce((sum, i) => sum + (Number(i.sale_price) || 0), 0);
  const per = list.length > 1 && total > 0 ? `<div class="pd-row cost-row"><span class="pd-row-k">PER ITEM</span><span class="pd-row-v"><span class="caption">average of ${list.length} items</span></span><span class="cost-amt">${Money.both(total / list.length)}</span></div>` : '';
  const area = GlazeUsage.area(itemPiece(list[0]));
  const kiln = mode.startsWith('kiln-');
  const firingRow = `<div class="pd-row cost-row cd-firing"><span class="pd-row-k">FIRING</span><span class="pd-row-v">
      <select class="field" id="cd-firing-mode" aria-label="How this collection is fired">${FIRING_MODES.map((o) => `<option value="${o.value}" ${o.value === mode ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
      ${kiln ? `<span class="cd-self-load"><span class="caption">I load the kiln myself</span>${toggle('cd-self-load', !!st.c.firing_self_load)}</span>` : ''}</span><span class="cost-amt"></span></div>
    <div class="pd-row cost-row"><span class="pd-row-k">SINGLE FIRING</span><span class="pd-row-v"><span class="caption">Glaze fired on raw clay, no bisque firing in the cost</span>${toggle('cd-single', FiringCost.isSingle(st.c))}</span><span class="cost-amt"></span></div>`;
  return costTableHtml(lines, {
    esc, sale: sold, saleLabel: 'TOTAL SOLD', extra: per, top: firingRow,
    caption: `Each item is costed like a piece${area > 0 ? ` (item 1 surface ≈ ${Math.round(area)} cm²)` : ''}, using Settings › Glaze Usage Rules. Clay is the wet weight (plus the handle) × the clay price. Firing is the rented-kiln price from Settings › Firing Costs.`,
  });
}

// ---------- Markup ----------
function draw() {
  const c = st.draft;
  const e = st.editing;
  const list = items();
  const raws = list.map(itemStage);
  const distinct = [...new Set(raws)].sort((a, b) => sortIndex(st.stages, a) - sortIndex(st.stages, b));
  const sold = list.reduce((sum, i) => sum + (Number(i.sale_price) || 0), 0);
  host.innerHTML = `
    <div class="detail-header">
      <button type="button" class="btn-back" id="cd-back">&larr; My Pieces</button>
      <span class="page-actions"><button type="button" class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="cd-edit">${e ? 'Done' : 'Edit'}</button></span>
    </div>
    <div class="pd">
      ${heroHtml()}
      ${e ? galleryHtml() : ''}
      <div class="pd-title-row pd-title-row--split">
        <div style="flex:1;min-width:0">
          ${e ? `<input class="field pd-name-input" id="cd-name" placeholder="Collection Name" value="${esc(c.name)}">` : `<h1 class="pd-title">${esc(c.name || 'Untitled Collection')}</h1>`}
          <div class="pd-date">${dateOf(c.created_at, { dateStyle: 'long' })}</div>
        </div>
        <span class="pd-qty">${e ? `<button type="button" class="stepper-btn minus" id="cd-qty-minus" aria-label="Remove item" ${list.length <= 1 ? 'disabled' : ''}>${icon('minusCircle', 22)}</button>` : ''}×${c.quantity}${e ? `<button type="button" class="stepper-btn plus" id="cd-qty-plus" aria-label="Add item">${icon('plusCircle', 22)}</button>` : ''}</span>
      </div>
      <div class="pd-stage-row">
        ${distinct.length > 1 ? `<span class="pd-label">STAGES</span> ${distinct.map((s) => stageChip(st.stages, s, { count: raws.filter((x) => x === s).length })).join('')}` : stageChip(st.stages, distinct[0] || entryStage())}
        <button type="button" class="btn btn-primary btn-sm" id="cd-next" style="margin-left:auto">Next Step ${icon('chevronRight', 12)}</button>
      </div>
      ${aboutHtml(sold)}${timelineHtml(entries(), st)}${firingHtml(entries(), st)}${glazesHtml()}
      <section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">NOTES</span></div>
        ${e ? `<textarea class="textarea" id="cd-notes" style="min-height:100px">${esc(c.notes)}</textarea>` : `<p class="pd-notes ${c.notes ? '' : 'muted'}">${esc(c.notes || 'No notes')}</p>`}</section>
      ${e ? '' : galleryHtml()}${itemsHtml()}
      ${e ? '<button type="button" class="btn btn-full" id="cd-ungroup" style="margin-bottom:8px">Ungroup Collection</button><button type="button" class="btn btn-full pd-delete" id="cd-delete">Delete Collection</button>' : ''}
    </div>`;
  Images.hydrate(host);
  bind();
}

function heroHtml() {
  const list = photos();
  if (!list.length) {
    return `<div class="pd-hero pd-hero-empty">${icon('stack', 34)}<span class="caption">Collection · ${st.c.quantity} pieces</span>
      <div class="pd-hero-actions"><button type="button" data-addphoto="lib">${icon('photo', 16)}<span>Library</span></button><button type="button" data-addphoto="cam">${icon('camera', 16)}<span>Camera</span></button></div></div>`;
  }
  return `<div class="pd-hero"><div class="pd-hero-track" id="cd-track">${list.map((ph, i) => `<button type="button" class="pd-slide" data-i="${i}" style="border:0;padding:0;cursor:zoom-in">${Images.tag(ph.image_path || ph.thumbnail_path)}</button>`).join('')}</div>
    ${list.length > 1 ? `<span class="pd-counter" id="cd-counter">1/${list.length}</span><div class="pd-dots">${list.map((_, i) => `<span class="pd-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
    ${st.editing ? `<button type="button" class="pd-round-btn pd-round-btn--add" id="cd-addphoto" aria-label="Add photo">${icon('plus', 18)}</button><button type="button" class="pd-round-btn pd-round-btn--crop" id="cd-crop" aria-label="Reposition photo">${icon('crop', 16)}</button>` : ''}</div>`;
}

function aboutHtml(sold) {
  const c = st.draft;
  const list = items();
  const kiln = kilnOf();
  const clay = st.clays.find((x) => x.name === c.clay_body);
  const multi = list.length > 1;
  if (!st.editing) {
    const byItem = (f, v) => (varies(f) ? '<span class="muted">Varies by item</span>' : v || '—');
    const weight = !c.all_weights_same && multi ? '<span class="muted">Varies by item</span>' : esc(weightText(c));
    const dims = !c.all_dimensions_same && multi ? '<span class="muted">Varies by item</span>' : esc(dimsText(c));
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ABOUT</span></div><div class="pd-card">
      ${row('FORM', byItem('form', esc(c.form)))}
      ${row('CLAY BODY', byItem('clay_body', `${c.clay_body ? matThumb(clayImage(clay, st.ctx), 'clay', false) + ' ' : ''}${esc(c.clay_body || '—')}${clay?.brand ? ` <span class="muted">${esc(clay.brand)}</span>` : ''}`))}
      ${row('METHOD', byItem('forming_method', esc(c.forming_method)))}
      ${row('LOCATION', esc(c.location) || '—')}
      ${c.studio_name ? row('KILN', `${esc(c.studio_name)}${kiln ? ` <span class="muted">${esc(kiln.firing_cone_temp)}</span>` : ''}`) : row('CONE', esc(c.cone_temp))}
      ${weight ? row('WEIGHT', weight) : ''}${dims ? row('DIMENSIONS', dims) : ''}
      ${sold > 0 ? row('TOTAL SOLD', Money.both(sold), 'sage') : ''}</div></section>${costHtml()}`;
  }
  const lb = (c.weight_unit || 'lb') === 'lb';
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ABOUT</span></div><div class="group">
    <div class="row"><span class="row-label">Form</span><span class="row-value">${formPickerHtml('cd-form', c.form)}</span></div>
    <div class="row"><span class="row-label">Clay Body</span><span class="row-value">
      ${st.clays.length ? `<button type="button" class="picker ${c.clay_body ? 'is-dark' : 'is-placeholder'}" id="cd-clay"><span class="picker-text">${esc(c.clay_body || 'Select…')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="row-input" id="cd-clay-text" placeholder="Stoneware…" value="${esc(c.clay_body || '')}" aria-label="Clay body">`}
      <button type="button" class="icon-link" id="cd-clay-new" aria-label="New clay">${icon('plusCircle', 22)}</button></span></div>
    <div class="row"><span class="row-label">Method</span><span class="row-value"><button type="button" class="picker" id="cd-method"><span class="picker-text">${esc(c.forming_method)}</span>${icon('chevrons', 11)}</button></span></div>
    <div class="row"><label class="row-label" for="cd-loc">Location</label><span class="row-value"><input class="row-input" id="cd-loc" placeholder="Studio, Home…" value="${esc(c.location)}"></span></div>
    <div class="row"><span class="row-label">Kiln</span><span class="row-value">${st.kilns.length
    ? `<button type="button" class="picker" id="cd-kiln"><span class="picker-text">${esc(c.studio_name ? `${c.studio_name} · ${c.cone_temp}` : 'None')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="row-input" id="cd-kiln-text" placeholder="Kiln name…" value="${esc(c.studio_name)}">`}</span></div>
    <div class="row row-header"><span>Weight</span>${segmented('cd-wunit', ['kg', 'lb'], c.weight_unit || 'lb')}</div>
    ${weightStageRow('cd', c)}
    ${multi ? `<div class="row"><span class="grow">All weights the same</span>${toggle('cd-wsame', c.all_weights_same)}</div>` : ''}
    ${c.all_weights_same || !multi ? `<div class="row"><span class="row-value">${lb
    ? `<input class="row-input num" id="cd-lb" inputmode="numeric" placeholder="0" value="${fmtNum(c.weight_pounds)}" aria-label="Pounds"><span class="unit">lb</span><span class="vsep"></span><input class="row-input num" id="cd-oz" inputmode="numeric" placeholder="0" value="${fmtNum(c.weight_ounces)}" aria-label="Ounces"><span class="unit">oz</span>`
    : `<input class="row-input num" id="cd-kg" inputmode="decimal" placeholder="0" value="${fmtNum(c.weight_kg)}" aria-label="Kilograms"><span class="unit">kg</span>`}</span></div>` : '<div class="row"><span class="caption">Set per-item weights below</span></div>'}
    <div class="row row-header"><span>Dimensions</span>${segmented('cd-dunit', ['cm', 'in'], c.dim_unit || 'in')}</div>
    ${multi ? `<div class="row"><span class="grow">All dimensions the same</span>${toggle('cd-dsame', c.all_dimensions_same)}</div>` : ''}
    ${dimStageRow('cd', c)}
    ${c.all_dimensions_same || !multi ? `<div class="row"><span class="row-value">
      <span class="unit">L</span><input class="row-input num" id="cd-l" inputmode="decimal" placeholder="0" value="${fmtNum(c.dim_length)}" aria-label="Length"><span class="vsep"></span>
      <span class="unit">W</span><input class="row-input num" id="cd-w" inputmode="decimal" placeholder="0" value="${fmtNum(c.dim_width)}" aria-label="Width"><span class="vsep"></span>
      <span class="unit">H</span><input class="row-input num" id="cd-h" inputmode="decimal" placeholder="0" value="${fmtNum(c.dim_height)}" aria-label="Height"></span></div>` : '<div class="row"><span class="caption">Set per-item dimensions below</span></div>'}
    <div class="row"><label class="row-label" for="cd-garea">Glaze area</label><span class="row-value"><input class="row-input num" id="cd-garea" inputmode="decimal" placeholder="${list.length ? Math.round(GlazeUsage.area({ ...itemPiece(list[0]), glaze_area_cm2: null })) || 'auto' : 'auto'}" value="${fmtNum(c.glaze_area_cm2)}" aria-label="Glaze area per item in square centimetres"><span class="unit">cm²</span></span></div>
    ${shapeRowsHtml('cd', c)}
  </div></section>`;
}

function glazesHtml() {
  let body;
  if (anyItemGlazes()) {
    const withGlazes = items().filter((i) => itemApps(i).length);
    const sel = withGlazes.find((i) => i.id === st.glazeItem) || withGlazes[0];
    body = `<div class="badge badge--cobalt" style="align-self:flex-start">Glazes vary by item</div>
      <div class="chips">${withGlazes.map((i) => `<button type="button" class="chip ${i === sel ? 'active' : ''}" style="${i === sel ? 'background:var(--cobalt)' : ''}" data-gitem="${i.id}">Item ${i.item_index + 1}</button>`).join('')}</div>
      <div class="ga-list">${itemApps(sel).map((a) => glazeCard(a, st.ctx)).join('')}</div>`;
  } else {
    const apps = sharedApps();
    body = apps.length ? `<div class="ga-list">${apps.map((a) => glazeCard(a, st.ctx)).join('')}</div>` : '<div class="caption">No glazes applied yet</div>';
  }
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">GLAZES</span>
    <button type="button" class="icon-link" id="cd-add-glaze" aria-label="Add glaze" style="margin-left:auto">${icon('plusCircle', 22)}</button></div>${body}</section>`;
}

function galleryHtml() {
  const list = [...photos()].reverse();
  if (list.length <= 1 && !st.editing) return '';
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">PHOTOS</span></div>
    ${st.editing && list.length ? '<div class="caption">Tap a photo to set the cover (shown on the card) or the hover photo (shown when the pointer is over the card).</div>' : ''}
    <div class="pd-gallery">${pieceGalleryTiles(list, st.draft, st.editing)}</div></section>`;
}

function itemsHtml() {
  const c = st.draft;
  const list = items();
  const lb = (c.weight_unit || 'lb') === 'lb';
  const input = (key, i, v, extra = '') => `<input class="row-input num" data-iw="${key}" data-item="${i.id}" inputmode="decimal" placeholder="0" value="${fmtNum(v)}" ${extra}>`;
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ITEMS (${list.length})</span></div>
    <div class="ci-list">${list.map((i) => {
    const open = st.open === i.id;
    const own = itemApps(i);
    const apps = effectiveApps(i);
    const editW = st.editing && !c.all_weights_same;
    const editD = st.editing && !c.all_dimensions_same;
    const bits = ['form', 'clay_body', 'forming_method'].filter(varies).map((f) => i[f] ?? c[f]).filter(Boolean);
    const path = i.thumbnail_path || i.image_path;
    return `<div class="ci ${open ? 'is-open' : ''}">
      <button type="button" class="ci-head" data-open="${i.id}" aria-expanded="${open}">
        <span class="pj-thumb ci-thumb"><span class="pj-fallback">${i.item_index + 1}</span>${Images.tag(path)}</span>
        <span class="pj-main"><span class="pj-name">Item ${i.item_index + 1}</span>
          <span class="pj-badges">${stageChip(st.stages, itemStage(i))}${own.length ? `<span class="badge badge--cobalt">${own.length} glaze${own.length === 1 ? '' : 's'}</span>` : ''}${i.sale_price ? `<span class="badge badge--sage">$${Number(i.sale_price).toFixed(2)}</span>` : ''}</span>
          ${i.notes ? `<span class="pj-sub">${esc(i.notes)}</span>` : ''}</span>
        ${icon(open ? 'chevronDown' : 'chevronRight', 14)}
      </button>
      ${open ? `<div class="ci-body">
        <div class="ci-photo">${path ? `<span class="ci-photo-img">${Images.tag(i.image_path || i.thumbnail_path)}</span>` : ''}
          <button type="button" class="link-btn" data-itemphoto="${i.id}">${path ? 'Change Photo' : 'Add Photo'}</button></div>
        ${bits.length ? `<div class="pj-sub">${bits.map(esc).join(' · ')}</div>` : ''}
        ${editW ? `<div class="item-sub"><span class="caption">Weight</span>${lb
    ? `${input('weight_pounds', i, i.weight_pounds)}<span class="unit">lb</span>${input('weight_ounces', i, i.weight_ounces)}<span class="unit">oz</span>`
    : `${input('weight_kg', i, i.weight_kg)}<span class="unit">kg</span>`}</div>`
    : itemWeight(i) ? row('WEIGHT', esc(itemWeight(i))) : ''}
        ${editD ? `<div class="item-sub"><span class="caption">Dims</span>${['dim_length', 'dim_width', 'dim_height'].map((k, n) => `<span class="unit">${'LWH'[n]}</span>${input(k, i, i[k])}`).join('')}<span class="unit">${c.dim_unit || 'in'}</span></div>`
    : itemDims(i) ? row('DIMENSIONS', esc(itemDims(i))) : ''}
        ${i.sale_price ? row('SOLD FOR', Money.both(i.sale_price), 'sage') : ''}
        ${FiringCost.providers().length > 1 ? `<div class="row"><span class="row-label">Firing provider</span><span class="row-value"><button type="button" class="picker" data-iprov="${i.id}"><span class="picker-text">${esc(FiringCost.provider(i.firing_provider_id || c.firing_provider_id).name)}</span>${icon('chevrons', 11)}</button></span></div>` : ''}
        <div class="row"><span class="grow"><span>Single firing</span><span class="caption">Only this item${typeof i.single_fire === 'boolean' ? '' : ' (follows the collection)'}</span></span>${toggle(`isf-${i.id}`, FiringCost.isSingle(typeof i.single_fire === 'boolean' ? i : c, FiringCost.rules(i.firing_provider_id || c.firing_provider_id)))}</div>
        <div class="pd-label">GLAZES${!own.length && apps.length ? ' · shared' : ''}</div>
        ${apps.map((a, n) => `<button type="button" class="ci-glaze" data-app="${a.id}">${st.ctx.glazesById[a.glaze_id] ? matThumb(glazeThumbCached(st.ctx.glazesById[a.glaze_id], st.ctx), 'glaze', false) + ' ' : ''}#${n + 1} <strong>${esc(st.ctx.glazesById[a.glaze_id]?.name || 'Unknown Glaze')}</strong> · ${methodPrefix(a.method || 'Dip')}${esc(applicationSummary(a))}</button>`).join('') || '<div class="caption">No glazes</div>'}
        <button type="button" class="link-btn link-btn--medium" data-itemglaze="${i.id}">${icon('plusCircle', 16)}<span>Add Glaze</span></button>
        <textarea class="textarea" data-inotes="${i.id}" placeholder="Notes for this item…">${esc(i.notes)}</textarea>
        ${st.editing ? `<button type="button" class="link-btn link-btn--danger" data-convert="${i.id}">Remove &amp; Convert to Project</button>` : ''}
      </div>` : ''}
    </div>`;
  }).join('')}</div></section>`;
}

// ---------- Editing ----------
function collectEdits() {
  const d = st.draft;
  const v = (id) => host.querySelector(`#${id}`);
  if (v('cd-name')) d.name = v('cd-name').value.trim() || d.name;
  if (v('cd-loc')) d.location = v('cd-loc').value;
  if (v('cd-clay-text')) d.clay_body = v('cd-clay-text').value;
  if (v('cd-kiln-text')) d.studio_name = v('cd-kiln-text').value;
  if (v('cd-notes')) d.notes = v('cd-notes').value;
  syncShrink(d);
  readShapeRows(host, 'cd', d);
  if (v('cd-garea')) { const n = num(v('cd-garea').value); d.glaze_area_cm2 = n > 0 ? n : null; }
  for (const [id, key, whole] of [['cd-lb', 'weight_pounds', true], ['cd-oz', 'weight_ounces', true], ['cd-kg', 'weight_kg'], ['cd-l', 'dim_length'], ['cd-w', 'dim_width'], ['cd-h', 'dim_height']]) {
    const input = v(id);
    if (!input) continue;
    const n = num(input.value);
    d[key] = n === null ? 0 : whole ? Math.trunc(n) : n;
  }
}

async function saveEdits() {
  collectEdits();
  await Store.save('collections', Store.editable(st.draft));
  const changes = {};
  host.querySelectorAll('[data-iw]').forEach((inp) => {
    const n = num(inp.value);
    const whole = inp.dataset.iw === 'weight_pounds' || inp.dataset.iw === 'weight_ounces';
    (changes[inp.dataset.item] ||= {})[inp.dataset.iw] = n === null ? null : whole ? Math.trunc(n) : n;
  });
  for (const [id, patch] of Object.entries(changes)) {
    const it = st.ctx.itemsById[id];
    if (it) await Store.save('collection_items', { ...Store.editable(it), ...patch });
  }
  for (const en of entries()) {
    const date = host.querySelector(`[data-en-date="${en.id}"]`);
    if (!date) continue;
    const loc = host.querySelector(`[data-en-loc="${en.id}"]`).value;
    const notes = host.querySelector(`[data-en-notes="${en.id}"]`).value;
    if ((date.value && date.value !== (en.date || '').slice(0, 10)) || loc !== en.location || notes !== en.notes) {
      await Store.save('stage_entries', { ...Store.editable(en), date: date.value ? new Date(`${date.value}T12:00:00`).toISOString() : en.date, location: loc, notes });
    }
  }
}

bindPiecePaste(() => host, () => !!st?.editing && !!st?.c && !st?.open, (f, edit) => addPhoto(false, f, edit)); // có mục đang mở thì ảnh dán vào mục đó

async function addPhoto(capture, given, edit = true) {
  const f = given || await Images.pick({ capture });
  if (!f) return;
  try {
    if (st.editing) collectEdits();
    await savePhoto(await Images.fromFile(f, 200, { edit }), { collection_id: st.c.id, category: 'Process' });
    st.draft.display_photo_item_index = null;
    await Store.save('collections', Store.editable(st.draft));
    await refresh(true);
    return true;
  } catch (e) { toast(e.message); return false; }
}

async function itemPhoto(itemId, capture, file) {
  const f = file || await Images.pick({ capture });
  if (!f) return;
  try {
    if (st.editing) collectEdits(); // giữ phần đang gõ trước khi vẽ lại
    const it = st.ctx.itemsById[itemId];
    const paths = await Images.save('item', it.id, await Images.fromFile(f, 200));
    await Store.save('collection_items', { ...Store.editable(it), image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath });
    await refresh(st.editing);
  } catch (e) { toast(e.message); }
}

/** Tạo project lẻ từ một món của collection rồi xóa món đó (không đánh lại số thứ tự, không vẽ lại trang). */
async function separateItem(it) {
  const c = st.c;
  const ip = itemPiece(it); // cân, kích thước theo đúng quy tắc "All … the same" của collection
  const piece = Records.project({
    name: `${c.name} #${it.item_index + 1}`, form: it.form ?? c.form, clay_body: it.clay_body ?? c.clay_body,
    forming_method: it.forming_method ?? c.forming_method, location: c.location,
    weight_pounds: ip.weight_pounds, weight_ounces: ip.weight_ounces,
    weight_kg: ip.weight_kg, weight_unit: c.weight_unit,
    dim_length: ip.dim_length, dim_width: ip.dim_width, dim_height: ip.dim_height,
    dim_unit: c.dim_unit, notes: `${it.notes || ''}\n\n---\nFrom collection: ${c.name}`.trim(),
    studio_name: c.studio_name, cone_temp: it.cone_temp ?? c.cone_temp, sale_price: it.sale_price,
    single_fire: it.single_fire ?? c.single_fire, firing_provider_id: it.firing_provider_id ?? c.firing_provider_id,
    glaze_area_cm2: c.glaze_area_cm2, wall_cm: c.wall_cm, base_cm: c.base_cm, has_handle: c.has_handle,
    handle_l_cm: c.handle_l_cm, handle_w_cm: c.handle_w_cm, handle_t_cm: c.handle_t_cm,
  });
  await Store.save('projects', piece);
  await Store.save('stage_entries', Records.stageEntry({ project_id: piece.id, stage: itemStage(it), notes: `Separated from collection: ${c.name}` }));
  if (it.image_path || it.thumbnail_path) {
    await Store.save('photos', Records.photo({ project_id: piece.id, category: 'Process', image_path: it.image_path, thumbnail_path: it.thumbnail_path }));
  }
  for (const a of effectiveApps(it)) {
    await Store.save('glaze_applications', {
      ...Records.glazeApplication({ project_id: piece.id, glaze_id: a.glaze_id, sequence: a.sequence, glaze_location: a.glaze_location, method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats, notes: a.notes }),
      result: a.result || '',
    });
  }
  for (const a of itemApps(it)) await Store.remove('glaze_applications', a.id);
  await Store.remove('collection_items', it.id);
}

/** Ungroup (2026-12-12, không có ở bản gốc): tách mọi món thành project lẻ rồi xóa collection. */
let ungrouping = false;
async function ungroupAll(onDone) {
  if (st.editing) { try { await saveEdits(); await refresh(true); } catch (e) { toast(`Could not save: ${e.message}`); return; } } // lưu chữ đang gõ trước khi tách
  const c = st.c, list = items();
  if (!list.length) { // collection đã hết món (lần Ungroup trước lỗi giữa chừng): chỉ còn xóa vỏ
    if (!(await confirmDialog('Delete empty collection?', 'This collection has no items left.', 'Delete', true))) return;
    try { await deleteSilently('collection', c); if (onDone) await onDone(); else Router.navigate('#projects'); } catch (e) { toast(e.message || 'Could not delete'); }
    return;
  }
  alertDialog({
    title: 'Ungroup Collection?',
    message: `All ${list.length} item${list.length === 1 ? '' : 's'} will become standalone projects, and the collection will be deleted. The collection's own photos, notes and stage history are not copied. This cannot be undone.`,
    buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Ungroup', role: 'destructive', onClick: async () => {
      if (ungrouping) return; // chặn bấm đúp
      ungrouping = true;
      let done = 0;
      try {
        for (const it of list) { await separateItem(it); done += 1; if (list.length > 1) toast(`Ungrouping ${done}/${list.length}…`, 60000); }
        await deleteSilently('collection', c);
        toast(`Created ${done} project${done === 1 ? '' : 's'}`);
        if (onDone) await onDone(); else Router.navigate('#projects');
      } catch (e) {
        toast(`Ungrouped ${done} of ${list.length}, then failed: ${e.message || 'error'}`, 6000);
        try { if (!onDone) await refresh(); else await onDone(); } catch { /* đã báo lỗi ở trên */ }
      } finally { ungrouping = false; }
    } }],
  });
}

/** Ungroup từ menu ⋯ của thẻ ở My Pieces: nạp collection rồi chạy cùng luồng; onDone vẽ lại danh sách. */
export async function ungroupCollectionById(id, onDone) {
  st = { id, editing: false, open: null, glazeItem: null, page: 0 };
  try { await load(); } catch (e) { toast(e.message || 'Could not load'); return; }
  if (!st.c) { toast('Collection not found'); return; }
  await ungroupAll(onDone);
}

function convertItem(it) {
  const c = st.c;
  alertDialog({
    title: 'Remove from Collection?',
    message: "This item will be removed from the collection and converted to a standalone project. The collection's form, clay body, method, location, and studio will be copied to the new project.",
    buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove & Create Project', role: 'destructive', onClick: async () => {
      try {
        await separateItem(it);
        const rest = items().filter((x) => x.id !== it.id);
        for (let n = 0; n < rest.length; n++) {
          if (rest[n].item_index !== n) await Store.save('collection_items', { ...Store.editable(rest[n]), item_index: n });
        }
        await Store.save('collections', { ...Store.editable(c), quantity: rest.length });
        toast('Converted to project');
        await refresh();
      } catch (e) { toast(`Could not convert: ${e.message}`); }
    } }],
  });
}

function bind() {
  const $ = (id) => host.querySelector(`#${id}`);
  const d = st.draft;
  const done = () => refresh(st.editing);
  $('cd-back').onclick = () => Router.navigate('#projects');
  // Cách nung của collection (2026-12-03): lưu ngay, không cần bấm Edit.
  const saveFiring = async (patch) => {
    if (st.editing) collectEdits(); // giữ chữ đang gõ khi vẽ lại
    Object.assign(st.c, patch);
    Object.assign(d, patch);
    await Store.save('collections', Store.editable({ ...st.c }));
    draw();
  };
  const fm = $('cd-firing-mode');
  if (fm) fm.onchange = () => saveFiring({ firing_mode: fm.value }).catch((e) => toast(`Could not save: ${e.message}`));
  const sf = $('cd-single');
  if (sf) sf.onchange = () => saveFiring({ single_fire: sf.checked }).catch((e) => toast(`Could not save: ${e.message}`));
  host.querySelectorAll('[id^="isf-"]').forEach((t) => {
    t.onchange = async () => {
      const it = st.ctx.itemsById[t.id.slice(4)];
      try { if (st.editing) collectEdits(); await Store.save('collection_items', { ...Store.editable(it), single_fire: t.checked }); it.single_fire = t.checked; await done(); } catch (e) { toast(`Could not save: ${e.message}`); }
    };
  });
  const sl = $('cd-self-load');
  if (sl) sl.onchange = () => saveFiring({ firing_self_load: sl.checked }).catch((e) => toast(`Could not save: ${e.message}`));
  $('cd-edit').onclick = async () => {
    if (st.editing) {
      try { await saveEdits(); } catch (e) { toast(`Could not save: ${e.message}`); return; }
      st.editing = false;
      await refresh();
    } else { st.editing = true; draw(); }
  };
  $('cd-next').onclick = () => StageSheets.advanceCollection(st.c, done);
  $('pd-add-stage').onclick = () => StageSheets.addStage({ collection_id: st.c.id }, done);
  $('cd-add-glaze').onclick = () => StageSheets.addCollectionGlaze(st.c, {}, done);
  host.querySelectorAll('[data-app]').forEach((b) => { b.onclick = () => StageSheets.editGlaze(st.ctx.glaze_applications.find((a) => a.id === b.dataset.app), done); });
  bindGlazeDeletes(host, st.ctx, done, () => { if (st.editing) collectEdits(); });
  bindGlazeSort(host, st.ctx, done, () => { if (st.editing) collectEdits(); });
  host.querySelectorAll('[data-gitem]').forEach((b) => { b.onclick = () => { st.glazeItem = b.dataset.gitem; draw(); }; });
  host.querySelectorAll('[data-addphoto]').forEach((b) => { b.onclick = () => addPhoto(b.dataset.addphoto === 'cam'); });
  const ap = $('cd-addphoto');
  if (ap) ap.onclick = () => openMenu(ap, [{ items: [{ label: 'Photo Library', onSelect: () => addPhoto(false) }, { label: 'Take Photo', onSelect: () => addPhoto(true) }] }]);
  const track = $('cd-track');
  if (track) {
    const list = photos();
    const dots = host.querySelectorAll('.pd-dot');
    track.addEventListener('scroll', () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      st.page = i;
      dots.forEach((x, k) => x.classList.toggle('is-on', k === i));
      const ctr = $('cd-counter');
      if (ctr) ctr.textContent = `${i + 1}/${list.length}`;
    }, { passive: true });
    Crop.apply(track, list);
    const cropBtn = $('cd-crop');
    if (cropBtn) cropBtn.onclick = () => {
      const i = Math.min(st.page, list.length - 1);
      Crop.start(host.querySelector('.pd-hero'), track, track.querySelectorAll('.pd-slide')[i], list[i], async (patch) => {
        await Store.save('photos', { ...Store.editable(list[i]), ...patch });
        Object.assign(list[i], patch);
      });
    };
    track.onclick = (ev) => {
      if (host.querySelector('.pd-hero.is-cropping')) return;
      const slide = ev.target.closest('.pd-slide');
      if (slide) openLightbox(list.map((ph) => ph.image_path || ph.thumbnail_path), +slide.dataset.i);
    };
  }
  host.querySelectorAll('[data-gphoto]').forEach((b) => {
    b.onclick = () => {
      const list = [...photos()].reverse();
      // Khi sửa: chọn ảnh bìa, ảnh hover (2026-12-03).
      if (st.editing) { collectEdits(); pieceGalleryMenu(b, list, st.draft, draw, () => { collectEdits(); return refresh(true); }); return; }
      openLightbox(list.map((ph) => ph.image_path || ph.thumbnail_path), Math.max(0, list.findIndex((p) => p.id === b.dataset.gphoto)));
    };
  });

  if (st.editing) bindPieceGalleryEdit(host, { shown: () => [...photos()].reverse(), reload: () => { collectEdits(); return refresh(true); } });

  // items
  host.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => { if (st.editing) collectEdits(); st.open = st.open === b.dataset.open ? null : b.dataset.open; draw(); }; });
  host.querySelectorAll('[data-itemglaze]').forEach((b) => { b.onclick = () => StageSheets.addCollectionGlaze(st.c, { item: st.ctx.itemsById[b.dataset.itemglaze] }, done); });
  host.querySelectorAll('[data-iprov]').forEach((b) => {
    const it = st.ctx.itemsById[b.dataset.iprov];
    b.onclick = () => openMenu(b, [{ items: FiringCost.providers().map((x) => ({
      label: x.name, selected: x.id === FiringCost.provider(it.firing_provider_id || st.c.firing_provider_id).id,
      onSelect: async () => {
        try { if (st.editing) collectEdits(); await Store.save('collection_items', { ...Store.editable(it), firing_provider_id: x.id }); it.firing_provider_id = x.id; await done(); } catch (e) { toast(`Could not save: ${e.message}`); }
      },
    })) }]);
  });
  host.querySelectorAll('[data-inotes]').forEach((t) => {
    t.onchange = async () => {
      const it = st.ctx.itemsById[t.dataset.inotes];
      try { await Store.save('collection_items', { ...Store.editable(it), notes: t.value }); it.notes = t.value; } catch (e) { toast(`Could not save: ${e.message}`); }
    };
  });
  host.querySelectorAll('[data-itemphoto]').forEach((b) => {
    b.onclick = () => openMenu(b, [{ items: [
      { label: 'Photo Library', onSelect: () => itemPhoto(b.dataset.itemphoto, false) },
      { label: 'Take Photo', onSelect: () => itemPhoto(b.dataset.itemphoto, true) },
      ...(hasOriginal(st.ctx.itemsById[b.dataset.itemphoto]) ? [{ label: 'Restore Original Photo', onSelect: async () => {
        try { if (st.editing) collectEdits(); if (await restoreSavedPhoto('collection_items', st.ctx.itemsById[b.dataset.itemphoto])) await refresh(st.editing); } catch (e) { toast(e.message); }
      } }] : []),
      ...(st.ctx.itemsById[b.dataset.itemphoto]?.image_path || st.ctx.itemsById[b.dataset.itemphoto]?.thumbnail_path ? [{ label: 'Edit Photo', onSelect: async () => {
        try { if (st.editing) collectEdits(); if (await editSavedPhoto('collection_items', st.ctx.itemsById[b.dataset.itemphoto], 'item')) await refresh(st.editing); } catch (e) { toast(e.message); }
      } }] : []),
    ] }]);
  });
  // Dán ảnh Ctrl+V vào mục đang mở (chỉ mục mở mới có ô ảnh).
  bindPasteImages(host, (files) => itemPhoto(st.open, false, files[0]), { enabled: () => !!st.open && !!st.ctx.itemsById[st.open] });
  host.querySelectorAll('[data-convert]').forEach((b) => { b.onclick = () => convertItem(st.ctx.itemsById[b.dataset.convert]); });

  if (!st.editing) return;
  $('cd-qty-plus').onclick = async () => {
    collectEdits();
    const list = items();
    const next = list.reduce((m, i) => Math.max(m, i.item_index), -1) + 1;
    await Store.save('collection_items', Records.collectionItem({ collection_id: st.c.id, item_index: next, stage: entryStage() }));
    d.quantity = list.length + 1;
    await Store.save('collections', Store.editable(d));
    await refresh(true);
  };
  const minus = $('cd-qty-minus');
  if (minus) minus.onclick = async () => {
    const list = items();
    if (list.length <= 1) return;
    if (!(await confirmDialog('Remove the last item?', 'The last item and its glaze layers are deleted from this collection.', 'Remove', true))) return;
    collectEdits();
    const last = list[list.length - 1];
    for (const a of itemApps(last)) await Store.remove('glaze_applications', a.id);
    await Store.remove('collection_items', last.id);
    d.quantity = list.length - 1;
    await Store.save('collections', Store.editable(d));
    await refresh(true);
  };
  const pickClay = (c) => { collectEdits(); d.clay_body = c.name; Library.markClayUsed(c); draw(); };
  const clayBtn = $('cd-clay');
  if (clayBtn) clayBtn.onclick = () => openMenu(clayBtn, Library.claySections(st.clays, (c) => d.clay_body === c.name, pickClay));
  $('cd-clay-new').onclick = async () => {
    const c = await LibrarySheets.newClay();
    if (!c) return;
    st.clays.push(c);
    st.clays.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    pickClay(c);
  };
  bindFormPicker(host, 'cd-form', () => d.form, (v) => { collectEdits(); d.form = v; draw(); });
  $('cd-method').onclick = () => openMenu($('cd-method'), [{ items: FORMING_METHODS.map((m) => ({ label: m, selected: m === d.forming_method, onSelect: () => { collectEdits(); d.forming_method = m; draw(); } })) }]);
  const kb = $('cd-kiln');
  if (kb) kb.onclick = () => openMenu(kb, Library.kilnSections(st.kilns, kilnOf(), (k) => {
    collectEdits();
    d.studio_name = k ? k.name : '';
    if (k) d.cone_temp = k.firing_cone_temp;
    draw();
  }));
  bindSegmented(host, 'cd-wunit', (u) => { collectEdits(); d.weight_unit = u; draw(); });
  bindSegmented(host, 'cd-dunit', (u) => { collectEdits(); d.dim_unit = u; draw(); });
  bindShapeRows(host, 'cd', d, collectEdits, draw);
  const ws = $('cd-wsame');
  if (ws) ws.onchange = () => { collectEdits(); d.all_weights_same = ws.checked; draw(); };
  const ds = $('cd-dsame');
  if (ds) ds.onchange = () => { collectEdits(); d.all_dimensions_same = ds.checked; draw(); };
  host.querySelectorAll('[data-en-rm]').forEach((b) => {
    b.onclick = () => {
      const en = entries().find((x) => x.id === b.dataset.enRm);
      const cfg = stageConfig(st.stages, en.stage);
      alertDialog({
        title: 'Remove Stage?', message: `This will remove the ${cfg.display_name} stage and revert the collection to the previous stage.`,
        buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove', role: 'destructive', onClick: async () => {
          collectEdits();
          await Store.remove('stage_entries', en.id);
          const isSale = cfg.stage_type === 'sale';
          const revert = projectStage(entries().filter((x) => x.id !== en.id)) || (isSale ? 'Complete' : 'Project');
          for (const it of items()) {
            if (it.stage === en.stage) await Store.save('collection_items', { ...Store.editable(it), stage: revert, ...(isSale ? { sale_price: null } : {}) });
          }
          await refresh(true);
        } }],
      });
    };
  });
  $('cd-ungroup').onclick = () => ungroupAll();
  $('cd-delete').onclick = async () => { if (await deleteRecord('collection', st.c)) Router.navigate('#projects'); };
}
