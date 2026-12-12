// Piece detail: photos, about, timeline, firing info, glazes, notes, gallery. Edit mode edits in place.
import { Money } from '../core/money.js?v=96b37ac3d3';
import { esc, fmtDate } from '../core/dom.js?v=96b37ac3d3';
import { Store } from '../core/store.js?v=96b37ac3d3';
import { Router } from '../core/router.js?v=96b37ac3d3';
import { Images } from '../core/images.js?v=96b37ac3d3';
import { FORMING_METHODS, STAGE_COLOR_VAR } from '../data/constants.js?v=96b37ac3d3';
import { Library } from '../data/library.js?v=96b37ac3d3';
import { GlazeUsage } from '../data/glaze-usage.js?v=96b37ac3d3';
import { FiringCost } from '../data/firing-cost.js?v=96b37ac3d3';
import { pieceCostLines, costTableHtml } from '../data/piece-cost.js?v=96b37ac3d3';
import { weightStageRow, dimStageRow, shapeRowsHtml, readShapeRows, bindShapeRows } from '../ui/shape-fields.js?v=96b37ac3d3';
import {
  glazeContext, time, byPhotoOrder, projectStage, stageConfig, stageChip, applicationSummary, glazeImage, clayImage,
} from '../data/derive.js?v=96b37ac3d3';
import { matThumb } from '../ui/mat-chips.js?v=96b37ac3d3';
import { icon } from '../ui/icons.js?v=96b37ac3d3';
import { methodPrefix } from '../ui/method-icons.js?v=96b37ac3d3';
import { openMenu, closeMenu, alertDialog, confirmDialog, toast } from '../ui/overlay.js?v=96b37ac3d3';
import { undoToast, enableDragSort } from '../ui/photo-tools.js?v=96b37ac3d3';
import { segmented, bindSegmented, toggle, num, fmtNum } from '../ui/controls.js?v=96b37ac3d3';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js?v=96b37ac3d3';
import { openLightbox } from '../ui/lightbox.js?v=96b37ac3d3';
import { pieceGalleryTiles, pieceGalleryMenu, bindPieceGalleryEdit, bindPiecePaste } from '../ui/album.js?v=96b37ac3d3';
import { Crop } from '../ui/crop.js?v=96b37ac3d3';
import { mount, loadingHtml, errorHtml } from './support.js?v=96b37ac3d3';
import { StageSheets, savePhoto } from './stage-sheets.js?v=96b37ac3d3';
import { LibrarySheets } from './library-sheets.js?v=96b37ac3d3';
import { deleteRecord } from './piece-actions.js?v=96b37ac3d3';

// Mọi ngày hiện dạng dd/mm/yyyy (2026-12-03); tham số thứ hai giữ cho chỗ gọi cũ, không còn dùng.
export const dateOf = (v) => fmtDate(v);

export const weightText = (p) => {
  const f = p.weight_stage === 'fired' ? ' (fired)' : '';
  if ((p.weight_unit || 'lb') === 'kg') return p.weight_kg > 0 ? `${p.weight_kg} kg${f}` : '';
  return p.weight_pounds || p.weight_ounces ? `${p.weight_pounds || 0} lb ${p.weight_ounces || 0} oz${f}` : '';
};
export const dimsText = (p) => {
  const v = [p.dim_length, p.dim_width, p.dim_height];
  return v.some((x) => x > 0) ? `${v.map((x) => x || 0).join(' × ')} ${p.dim_unit || 'in'}${p.dim_stage === 'fired' ? ' (fired)' : ''}` : '';
};
export const row = (label, value, cls = '') => (value ? `<div class="pd-row ${cls}"><span class="pd-row-k">${label}</span><span class="pd-row-v">${value}</span></div>` : '');

let host = null;
let st = null; // loaded data + view state

export const ProjectDetailView = {
  async render(id) {
    host = mount('project-detail');
    host.innerHTML = loadingHtml();
    try {
      if (!st || st.id !== id) st = { id, editing: false, page: 0 };
      await load();
      if (!st.p) { host.innerHTML = '<div class="empty-state"><div class="empty-state-title">Project not found</div></div>'; return; }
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
  Object.assign(st, { ctx, stages, clays, kilns, costs, p: ctx.projectsById[st.id] || null });
  if (st.p) st.draft = { ...st.p };
}

async function refresh() {
  await load();
  if (!st.p) { Router.navigate('#projects'); return; }
  draw();
}

/** Reload but keep unsaved edits visible. */
async function refreshKeepingDraft() {
  const keep = { ...st.draft };
  await load();
  st.draft = { ...st.draft, ...keep, updated_at: st.p.updated_at };
  draw();
}

const photos = () => [...(st.ctx.photosByProject[st.p.id] || [])].sort(byPhotoOrder);
const entries = () => [...(st.ctx.stagesByProject[st.p.id] || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
const apps = () => [...(st.ctx.appsByProject[st.p.id] || [])].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
const clayOf = () => st.clays.find((c) => c.name === st.draft.clay_body) || null;
const kilnOf = () => st.kilns.find((k) => k.name === st.draft.studio_name) || null;

/** Bảng tiền vật liệu: một dòng đất, một dòng mỗi lớp men, rồi tổng (js/data/piece-cost.js). */
function costHtml() {
  const p = st.draft;
  const lines = pieceCostLines(p, apps(), { glazesById: st.ctx.glazesById, costs: st.costs });
  const area = GlazeUsage.area(p);
  return costTableHtml(lines, {
    esc, sale: p.sale_price > 0 ? p.sale_price : 0,
    caption: `Glaze amounts are estimates from the piece size${area > 0 ? ` (surface ≈ ${Math.round(area)} cm²)` : ''} and Settings › Glaze Usage Rules. Clay is the wet weight (plus the handle) × the clay price. Firing is the rented-kiln price from Settings › Firing Costs.`,
  });
}

// ---------- Markup ----------
function draw() {
  const p = st.draft;
  const e = st.editing;
  const current = projectStage(entries());
  host.innerHTML = `
    <div class="detail-header">
      <button type="button" class="btn-back" id="pd-back">&larr; My Pieces</button>
      <span class="page-actions"><button type="button" class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="pd-edit">${e ? 'Done' : 'Edit'}</button></span>
    </div>
    <div class="pd">
      ${heroHtml()}
      ${e ? galleryHtml() : ''}
      <div class="pd-title-row">
        ${e ? `<input class="field pd-name-input" id="pd-name" placeholder="Piece Name" value="${esc(p.name)}">` : `<h1 class="pd-title">${esc(p.name || 'Untitled')}</h1>`}
        <div class="pd-date">${dateOf(p.created_at, { dateStyle: 'long' })}</div>
      </div>
      <div class="pd-stage-row">${stageChip(st.stages, current)}
        <button type="button" class="btn btn-primary btn-sm" id="pd-next" style="margin-left:auto">Next Step ${icon('chevronRight', 12)}</button>
      </div>
      ${aboutHtml()}${timelineHtml(entries(), st)}${firingHtml(entries(), st)}${glazesHtml()}
      <section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">NOTES</span></div>
        ${e ? `<textarea class="textarea" id="pd-notes" style="min-height:100px">${esc(p.notes)}</textarea>`
    : `<p class="pd-notes ${p.notes ? '' : 'muted'}">${esc(p.notes || 'Tap Edit to add notes…')}</p>`}
      </section>
      ${e ? '' : galleryHtml()}
      ${e ? '<button type="button" class="btn btn-full pd-delete" id="pd-delete">Delete Project</button>' : ''}
    </div>`;
  Images.hydrate(host);
  bind();
}

function heroHtml() {
  const list = photos();
  if (!list.length) {
    return `<div class="pd-hero pd-hero-empty">${icon('camera', 34)}
      <div class="pd-hero-actions"><button type="button" data-addphoto="lib">${icon('photo', 16)}<span>Library</span></button><button type="button" data-addphoto="cam">${icon('camera', 16)}<span>Camera</span></button></div></div>`;
  }
  return `<div class="pd-hero">
    <div class="pd-hero-track" id="pd-track">${list.map((ph, i) => `<button type="button" class="pd-slide" data-i="${i}" aria-label="Open photo ${i + 1}" style="border:0;padding:0;cursor:zoom-in">${Images.tag(ph.image_path || ph.thumbnail_path)}</button>`).join('')}</div>
    ${list.length > 1 ? `<span class="pd-counter" id="pd-counter">${Math.min(st.page, list.length - 1) + 1}/${list.length}</span>
      <button type="button" class="pd-hero-nav prev" aria-label="Previous photo">${icon('chevronRight', 18)}</button>
      <button type="button" class="pd-hero-nav next" aria-label="Next photo">${icon('chevronRight', 18)}</button>
      <div class="pd-dots">${list.map((_, i) => `<span class="pd-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
    ${st.editing ? `<button type="button" class="pd-round-btn pd-round-btn--add" id="pd-addphoto" aria-label="Add photo">${icon('plus', 18)}</button><button type="button" class="pd-round-btn pd-round-btn--crop" id="pd-crop" aria-label="Reposition photo">${icon('crop', 16)}</button>` : ''}
  </div>`;
}

/** Độ co của đất đang chọn (%), hoặc null. Lưu vào món (fired_shrink_pct) để quy kích thước sau nung về ướt. */
function syncShrink(d) {
  const n = clayOf() ? Library.shrinkagePercent(clayOf()) : 0;
  d.fired_shrink_pct = n > 0 ? n : null;
}

function firedEstimate(p) {
  const dims = [p.dim_length, p.dim_width, p.dim_height];
  if (p.dim_stage === 'fired') {
    if (!dims.some((x) => x > 0)) return '';
    const sh = GlazeUsage.firedShrink(p);
    const wet = dims.map((v) => Math.round((v || 0) / (1 - sh / 100) * 10) / 10).filter((v) => v > 0);
    return `<div class="fired-estimate">${icon('flame', 12)}<span>Est. wet: ${wet.join(' × ')} ${p.dim_unit || 'in'}</span><span class="muted">(${Math.round(sh)}%${p.fired_shrink_pct > 0 ? '' : ', clay has none set'})</span></div>`;
  }
  const shrink = clayOf() ? Library.shrinkagePercent(clayOf()) : 0;
  if (shrink <= 0 || !dims.some((x) => x > 0)) return '';
  const parts = dims.map((v) => Math.round((v || 0) * (1 - shrink / 100) * 10) / 10).filter((v) => v > 0);
  return `<div class="fired-estimate">${icon('flame', 12)}<span>Est. fired: ${parts.join(' × ')} ${p.dim_unit || 'in'}</span><span class="muted">(${Math.round(shrink)}%)</span></div>`;
}

function capacityEstimate(p) {
  const ml = GlazeUsage.capacityMl(p);
  if (!(ml >= 1)) return '';
  const r = ml >= 100 ? Math.round(ml / 10) * 10 : Math.round(ml);
  return `<div class="fired-estimate">${icon('flame', 12)}<span>Est. capacity: ~${r} ml (${Math.round(ml / 29.57 * 10) / 10} fl oz)</span><span class="muted">(inner, fired${p.fired_shrink_pct > 0 ? '' : ', clay has none set: 12% assumed'})</span></div>`;
}

function aboutHtml() {
  const p = st.draft;
  const clay = clayOf();
  const kiln = kilnOf();
  const fired = firedEstimate(p) + capacityEstimate(p);
  if (!st.editing) {
    const kilnHtml = p.studio_name
      ? `<details class="pd-kiln"><summary><span class="pd-row-k">KILN</span><span class="pd-row-v">${esc(p.studio_name)}</span></summary>
        ${kiln ? row('Bisque Cone', esc(kiln.bisque_cone_temp)) + row('Firing Cone', esc(kiln.firing_cone_temp)) + row('Firing Type', esc(kiln.firing_type)) + row('Kiln Type', esc(kiln.default_kiln_type))
    : row('Cone', esc(p.cone_temp))}</details>`
      : row('CONE', esc(p.cone_temp));
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ABOUT</span></div><div class="pd-card">
      ${row('FORM', esc(p.form) || '—')}
      ${row('CLAY BODY', `${p.clay_body ? matThumb(clayImage(clay, st.ctx), 'clay', false) + ' ' : ''}${esc(p.clay_body || '—')}${clay?.brand ? ` <span class="muted">${esc(clay.brand)}</span>` : ''}`)}
      ${row('METHOD', esc(p.forming_method) || '—')}
      ${row('LOCATION', esc(p.location) || '—')}
      ${row('WEIGHT', esc(weightText(p)) || '—')}
      ${row('DIMENSIONS', esc(dimsText(p)) || '—')}
      ${fired}${kilnHtml}
      ${row('FIRING', esc(`${FiringCost.providers().length > 1 ? `${FiringCost.provider(p.firing_provider_id).name} · ` : ''}${FiringCost.isSingle(p) ? 'Glaze firing only' : 'Bisque + glaze firing'}`))}
      ${row('CUSTOMER', esc(p.customer_tag))}${row('ORDER #', esc(p.order_number))}
    </div></section>${costHtml()}`;
  }
  const lb = (p.weight_unit || 'lb') === 'lb';
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ABOUT</span></div>
    <div class="group">
      <div class="row"><span class="row-label">Form</span><span class="row-value">${formPickerHtml('pd-form', p.form)}</span></div>
      <div class="row"><span class="row-label">Clay Body</span><span class="row-value">
        ${st.clays.length ? `<button type="button" class="picker ${clay ? 'is-dark' : 'is-placeholder'}" id="pd-clay"><span class="picker-text">${esc(p.clay_body || 'Select…')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="row-input" id="pd-clay-text" placeholder="Stoneware…" value="${esc(p.clay_body)}">`}
        <button type="button" class="icon-link" id="pd-clay-new" aria-label="New clay">${icon('plusCircle', 22)}</button></span></div>
      <div class="row"><span class="row-label">Method</span><span class="row-value"><button type="button" class="picker" id="pd-method"><span class="picker-text">${esc(p.forming_method)}</span>${icon('chevrons', 11)}</button></span></div>
      ${FiringCost.providers().length > 1 ? `<div class="row"><span class="row-label">Firing provider</span><span class="row-value"><button type="button" class="picker" id="pd-fprov"><span class="picker-text">${esc(FiringCost.provider(p.firing_provider_id).name)}</span>${icon('chevrons', 11)}</button></span></div>` : ''}
      <div class="row"><span class="grow"><span>Single firing</span><span class="caption">Glaze fired on raw clay, no bisque firing in the cost</span></span>${toggle('pd-single', FiringCost.isSingle(p))}</div>
      <div class="row"><label class="row-label" for="pd-loc">Location</label><span class="row-value"><input class="row-input" id="pd-loc" placeholder="Studio, shelf…" value="${esc(p.location)}"></span></div>
      <div class="row row-header"><span>Weight</span>${segmented('pd-wunit', ['kg', 'lb'], p.weight_unit || 'lb')}</div>
      ${weightStageRow('pd', p)}
      <div class="row"><span class="row-value">${lb
    ? `<input class="row-input num" id="pd-lb" inputmode="numeric" placeholder="0" value="${fmtNum(p.weight_pounds)}" aria-label="Pounds"><span class="unit">lb</span><span class="vsep"></span><input class="row-input num" id="pd-oz" inputmode="numeric" placeholder="0" value="${fmtNum(p.weight_ounces)}" aria-label="Ounces"><span class="unit">oz</span>`
    : `<input class="row-input num" id="pd-kg" inputmode="decimal" placeholder="0" value="${fmtNum(p.weight_kg)}" aria-label="Kilograms"><span class="unit">kg</span>`}</span></div>
      <div class="row row-header"><span>Dimensions</span>${segmented('pd-dunit', ['cm', 'in'], p.dim_unit || 'in')}</div>
      ${dimStageRow('pd', p)}
      <div class="row"><span class="row-value">
        <span class="unit">L</span><input class="row-input num" id="pd-l" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_length)}" aria-label="Length"><span class="vsep"></span>
        <span class="unit">W</span><input class="row-input num" id="pd-w" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_width)}" aria-label="Width"><span class="vsep"></span>
        <span class="unit">H</span><input class="row-input num" id="pd-h" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_height)}" aria-label="Height"></span></div>
      <div class="row"><label class="row-label" for="pd-garea">Glaze area</label><span class="row-value"><input class="row-input num" id="pd-garea" inputmode="decimal" placeholder="${Math.round(GlazeUsage.area({ ...p, glaze_area_cm2: null })) || 'auto'}" value="${fmtNum(p.glaze_area_cm2)}" aria-label="Glaze area in square centimetres"><span class="unit">cm²</span></span></div>
      ${fired}
      ${shapeRowsHtml('pd', p)}
      <div class="row"><span class="row-label">Kiln</span><span class="row-value">
        ${st.kilns.length ? `<button type="button" class="picker" id="pd-kiln"><span class="picker-text">${esc(kilnOf() ? `${p.studio_name} · ${p.cone_temp}` : p.studio_name || 'None')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="row-input" id="pd-kiln-text" placeholder="Kiln name…" value="${esc(p.studio_name)}">`}</span></div>
    </div></section>`;
}

export function timelineHtml(list, v) {
  const oldest = list[list.length - 1];
  const e = v.editing;
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">TIMELINE</span>
      <button type="button" class="icon-link" id="pd-add-stage" aria-label="Add stage" style="margin-left:auto">${icon('plusCircle', 22)}</button></div>
    ${list.length ? `<ol class="rail">${list.map((en, i) => {
    const cfg = stageConfig(v.stages, en.stage);
    const color = i === 0 ? STAGE_COLOR_VAR[cfg.color_category] || 'var(--cobalt)' : 'var(--fill-strong)';
    return `<li class="rail-item"><span class="rail-dot" style="background:${color}"></span><div class="rail-body">
      <div class="rail-head"><span class="rail-name ${i === 0 ? 'is-current' : ''}">${esc(cfg.display_name || en.stage)}</span>
        ${e ? `<input type="date" class="row-input rail-date-input" data-en-date="${en.id}" value="${(en.date || '').slice(0, 10)}">` : `<span class="rail-date">${dateOf(en.date)}</span>`}
        ${e && en !== oldest ? `<button type="button" class="icon-link" style="color:var(--danger)" data-en-rm="${en.id}" aria-label="Remove stage">${icon('trash', 16)}</button>` : ''}</div>
      ${e ? `<input class="row-input left" data-en-loc="${en.id}" placeholder="Location…" value="${esc(en.location)}"><input class="row-input left" data-en-notes="${en.id}" placeholder="Notes…" value="${esc(en.notes)}">`
    : `${en.location ? `<div class="rail-meta">${esc(en.location)}</div>` : ''}${en.notes ? `<div class="rail-meta">${esc(en.notes)}</div>` : ''}`}
    </div></li>`;
  }).join('')}</ol>` : '<div class="caption">No stages recorded yet</div>'}</section>`;
}

export function firingHtml(list, v) {
  const kiln = list.filter((en) => /bisque|firing|kiln/i.test(en.stage) && (en.firing_cone || en.kiln_type));
  if (!kiln.length) return '';
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">FIRING INFO</span></div>
    <div class="pd-firing">${kiln.map((en) => `<div class="pd-card pd-fire-card"><strong>${esc(stageConfig(v.stages, en.stage).display_name)}</strong>
      ${en.firing_cone ? `<span>${icon('flame', 12)} ${esc(en.firing_cone)}</span>` : ''}${en.kiln_type ? `<span>${esc(en.kiln_type)}</span>` : ''}
      ${en.location ? `<span class="muted">${esc(en.location)}</span>` : ''}</div>`).join('')}</div></section>`;
}

export function glazeCard(a, ctx, piece = null) {
  const g = ctx.glazesById[a.glaze_id];
  const shots = ctx.photosByApp[a.id] || [];
  const use = piece ? GlazeUsage.estimate(a, piece, g) : null;
  let thumb = '';
  try { thumb = g && ctx.appsByGlaze ? glazeImage(g, ctx, 'thumb') : ''; } catch { thumb = ''; }
  return `<div class="ga-wrap" data-sort="${a.id}"><button type="button" class="ga-card" data-app="${a.id}">
    <div class="ga-head"><span class="ga-seq">#${a.sequence}</span>
      ${thumb ? `<span class="ga-thumb">${Images.tag(thumb)}</span>` : ''}
      <span class="ga-name"><strong>${esc(g ? g.name : 'Unknown Glaze')}</strong>${g?.brand ? `<span>${esc(g.brand)}</span>` : ''}</span></div>
    <div class="ga-summary">${methodPrefix(a.method || 'Dip')}${esc(applicationSummary(a))}</div>
    ${use ? `<div class="ga-summary ga-use">${esc(GlazeUsage.describe(use))}${use.cost != null ? ` · ${Money.vnd(use.cost)}` : ''}</div>` : ''}
    ${a.notes ? `<div class="ga-notes">${esc(a.notes)}</div>` : ''}
    ${a.result ? `<div class="ga-result">&#9733; ${esc(a.result)}</div>` : ''}
    ${shots.length ? `<div class="result-row">${shots.map((ph) => `<span class="result-img">${Images.tag(ph.thumbnail_path)}</span>`).join('')}</div>` : ''}
    <div class="ga-date">${dateOf(a.created_at)}</div>
  </button><button type="button" class="icon-link ga-del" data-del-app="${a.id}" aria-label="Delete glaze layer">${icon('trash', 16)}</button></div>`;
}

/** Xóa một lớp men khỏi món hoặc collection sau khi xác nhận (xóa luôn ảnh kết quả của lớp đó). Có Undo. */
export async function deleteGlazeApp(app, ctx, onDone) {
  const g = ctx.glazesById[app.glaze_id];
  const ok = await confirmDialog('Delete glaze layer?', `${g ? g.name : 'This glaze'} (layer #${app.sequence}) and its result photos will be removed.`, 'Delete', true);
  if (!ok) return;
  const shots = ctx.photosByApp[app.id] || [];
  const gone = [];
  try {
    for (const p of shots) { await Store.remove('photos', p.id); gone.push(p); }
    await Store.remove('glaze_applications', app.id);
  } catch (e) {
    for (const p of gone) await Store.restore('photos', p.id).catch(() => {});
    toast(`Could not delete: ${e.message}`, 5000);
    onDone?.();
    return;
  }
  onDone?.();
  undoToast('Glaze layer deleted', async () => {
    await Store.restore('glaze_applications', app.id);
    for (const p of shots) await Store.restore('photos', p.id);
    onDone?.();
  });
}

/** Gắn nút xóa trên các thẻ men trong root. */
export function bindGlazeDeletes(root, ctx, onDone, beforeDelete) {
  root.querySelectorAll('[data-del-app]').forEach((b) => {
    b.onclick = (ev) => {
      ev.stopPropagation();
      const app = ctx.glaze_applications.find((a) => a.id === b.dataset.delApp);
      if (!app) return;
      beforeDelete?.(); // giữ chữ đang gõ ở chế độ Edit
      deleteGlazeApp(app, ctx, onDone);
    };
  });
}

/**
 * Kéo thả đổi thứ tự các thẻ men trong root: giữ nguyên tập số thứ tự (#) của các thẻ, gán lại theo vị trí mới.
 * Không vẽ lại trang (khỏi mất chữ đang gõ ở ô khác): chỉ đổi số # trên thẻ và số trong bộ nhớ. Lỗi thì khôi phục số cũ rồi onDone() vẽ lại.
 */
export function bindGlazeSort(root, ctx, onDone, beforeSort) {
  let chain = Promise.resolve(); // các lần thả nối đuôi nhau, không ghi song song
  root.querySelectorAll('.ga-list').forEach((box) => {
    enableDragSort(box, {
      item: '.ga-wrap[data-sort]',
      onSort: (ids) => {
        chain = chain.then(async () => {
          const recs = ids.map((id) => ctx.glaze_applications.find((a) => a.id === id));
          if (recs.some((r) => !r)) { toast('Could not reorder: a glaze layer is missing. Reloading.', 5000); onDone?.(); return; }
          const old = recs.map((r) => r.sequence || 0);
          const slots = [...old].sort((x, y) => x - y);
          const saved = [];
          try {
            for (let i = 0; i < recs.length; i++) {
              if (old[i] !== slots[i]) { await Store.save('glaze_applications', { ...Store.editable(recs[i]), sequence: slots[i] }); saved.push(i); }
            }
            recs.forEach((r, i) => { r.sequence = slots[i]; });
            [...box.querySelectorAll('.ga-wrap[data-sort] .ga-seq')].forEach((el, i) => { el.textContent = `#${slots[i]}`; });
          } catch (e) {
            for (const i of saved) await Store.save('glaze_applications', { ...Store.editable(recs[i]), sequence: old[i] }).catch(() => {});
            toast(`Could not reorder: ${e.message}`, 5000);
            onDone?.();
          }
        });
        return chain;
      },
    });
  });
}

function glazesHtml() {
  const list = apps();
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">GLAZES</span>
      <button type="button" class="icon-link" id="pd-add-glaze" aria-label="Add glaze" style="margin-left:auto">${icon('plusCircle', 22)}</button></div>
    ${list.length ? `<div class="ga-list">${list.map((a) => glazeCard(a, st.ctx, st.draft)).join('')}</div>` : '<div class="caption">No glazes applied yet</div>'}
    ${list.length && !(GlazeUsage.area(st.draft) > 0) ? '<div class="caption">Add the dimensions to estimate how much glaze each layer uses.</div>' : ''}</section>`;
}

function galleryHtml() {
  const list = [...photos()].reverse();
  const e = st.editing;
  if (list.length <= 1 && !e) return '';
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">PHOTOS</span>
      ${e ? `<button type="button" class="icon-link" id="pd-gallery-add" aria-label="Add photo" style="margin-left:auto">${icon('plusCircle', 22)}</button>` : ''}</div>
    ${e ? '<div class="caption">Tap a photo to set the cover (shown on the card) or the hover photo (shown when the pointer is over the card).</div>' : ''}
    <div class="pd-gallery">${pieceGalleryTiles(list, st.draft, e)}</div></section>`;
}

// ---------- Editing ----------
function collectEdits() {
  const d = st.draft;
  const v = (id) => host.querySelector(`#${id}`);
  if (v('pd-name')) d.name = v('pd-name').value.trim() || d.name;
  if (v('pd-clay-text')) d.clay_body = v('pd-clay-text').value;
  if (v('pd-loc')) d.location = v('pd-loc').value;
  if (v('pd-kiln-text')) d.studio_name = v('pd-kiln-text').value;
  if (v('pd-notes')) d.notes = v('pd-notes').value;
  syncShrink(d);
  readShapeRows(host, 'pd', d);
  for (const [id, key, whole] of [['pd-lb', 'weight_pounds', true], ['pd-oz', 'weight_ounces', true], ['pd-kg', 'weight_kg'], ['pd-l', 'dim_length'], ['pd-w', 'dim_width'], ['pd-h', 'dim_height'], ['pd-garea', 'glaze_area_cm2']]) {
    const input = v(id);
    if (!input) continue;
    const n = num(input.value);
    d[key] = n === null ? 0 : whole ? Math.trunc(n) : n;
  }
}

async function saveEdits() {
  collectEdits();
  await Store.save('projects', Store.editable(st.draft));
  for (const en of entries()) {
    const date = host.querySelector(`[data-en-date="${en.id}"]`);
    if (!date) continue;
    const loc = host.querySelector(`[data-en-loc="${en.id}"]`).value;
    const notes = host.querySelector(`[data-en-notes="${en.id}"]`).value;
    const changed = (date.value && date.value !== (en.date || '').slice(0, 10)) || loc !== en.location || notes !== en.notes;
    if (changed) {
      const nd = date.value ? new Date(`${date.value}T12:00:00`).toISOString() : en.date;
      await Store.save('stage_entries', { ...Store.editable(en), date: nd, location: loc, notes });
    }
  }
}

bindPiecePaste(() => host, () => !!st?.editing && !!st?.p, (f, edit) => addPhoto(false, f, edit));

async function addPhoto(capture, given, edit = true) {
  const file = given || await Images.pick({ capture });
  if (!file) return;
  try {
    const image = await Images.fromFile(file, 200, { edit });
    if (st.editing) collectEdits();
    await savePhoto(image, { project_id: st.p.id, category: 'Process' });
    await (st.editing ? refreshKeepingDraft() : refresh());
    return true;
  } catch (e) { toast(e.message); return false; }
}

export function convertWeight(d, to) {
  if (to === 'kg' && d.weight_unit !== 'kg') {
    const oz = (d.weight_pounds || 0) * 16 + (d.weight_ounces || 0);
    if (oz > 0) d.weight_kg = Math.round(oz * 0.0283495 * 10) / 10;
  } else if (to === 'lb' && d.weight_unit === 'kg' && d.weight_kg > 0) {
    const oz = d.weight_kg * 35.274;
    const t = Math.round(oz); // làm tròn một lần để lb và oz khớp nhau (trước lệch 1 lb khi oz sát 16)
    d.weight_pounds = Math.floor(t / 16);
    d.weight_ounces = t % 16;
  }
}

function bind() {
  const $ = (id) => host.querySelector(`#${id}`);
  const d = st.draft;
  $('pd-back').onclick = () => Router.navigate('#projects');
  $('pd-edit').onclick = async () => {
    if (st.editing) {
      try { await saveEdits(); } catch (e) { toast(`Could not save: ${e.message}`); return; }
      st.editing = false;
      await refresh();
    } else { st.editing = true; draw(); }
  };
  $('pd-next').onclick = () => StageSheets.advanceProject(st.p, refresh);
  $('pd-add-stage').onclick = () => StageSheets.addStage({ project_id: st.p.id }, refresh);
  $('pd-add-glaze').onclick = () => StageSheets.addGlaze(st.p, refresh);
  host.querySelectorAll('[data-app]').forEach((b) => {
    b.onclick = () => StageSheets.editGlaze(st.ctx.glaze_applications.find((a) => a.id === b.dataset.app), refresh);
  });
  bindGlazeDeletes(host, st.ctx, () => (st.editing ? refreshKeepingDraft() : refresh()), () => { if (st.editing) collectEdits(); });
  bindGlazeSort(host, st.ctx, () => (st.editing ? refreshKeepingDraft() : refresh()), () => { if (st.editing) collectEdits(); });

  // photos
  host.querySelectorAll('[data-addphoto]').forEach((b) => { b.onclick = () => addPhoto(b.dataset.addphoto === 'cam'); });
  const add = $('pd-addphoto');
  if (add) add.onclick = () => openMenu(add, [{ items: [
    { label: 'Photo Library', onSelect: () => addPhoto(false) },
    { label: 'Take Photo', onSelect: () => addPhoto(true) },
  ] }]);
  const track = $('pd-track');
  if (track) {
    const list = photos();
    const dots = host.querySelectorAll('.pd-dot');
    track.addEventListener('scroll', () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      st.page = i;
      dots.forEach((x, k) => x.classList.toggle('is-on', k === i));
      const counter = $('pd-counter');
      if (counter) counter.textContent = `${i + 1}/${list.length}`;
    }, { passive: true });
    Crop.apply(track, list);
    const cropBtn = $('pd-crop');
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
    const go = (dir) => track.scrollTo({ left: Math.max(0, st.page + dir) * track.clientWidth, behavior: 'smooth' });
    host.querySelector('.pd-hero-nav.prev')?.addEventListener('click', () => go(-1));
    host.querySelector('.pd-hero-nav.next')?.addEventListener('click', () => go(1));
  }

  if (!st.editing) {
    host.querySelectorAll('[data-gphoto]').forEach((b) => {
      b.onclick = () => {
        const list = [...photos()].reverse();
        openLightbox(list.map((ph) => ph.image_path || ph.thumbnail_path), Math.max(0, list.findIndex((ph) => ph.id === b.dataset.gphoto)));
      };
    });
    return;
  }

  // edit mode
  host.querySelectorAll('[data-gphoto]').forEach((b) => {
    b.onclick = () => { collectEdits(); pieceGalleryMenu(b, [...photos()].reverse(), d, draw, () => { collectEdits(); return refreshKeepingDraft(); }); };
  });
  const ga = $('pd-gallery-add');
  if (ga) ga.onclick = () => addPhoto(false);
  bindPieceGalleryEdit(host, { shown: () => [...photos()].reverse(), reload: () => { collectEdits(); return refreshKeepingDraft(); } });
  const clayBtn = $('pd-clay');
  if (clayBtn) clayBtn.onclick = () => openMenu(clayBtn, Library.claySections(st.clays, (c) => d.clay_body === c.name, (c) => {
    collectEdits();
    d.clay_body = c.name;
    Library.markClayUsed(c);
    syncShrink(d);
    draw();
  }));
  $('pd-clay-new').onclick = async () => {
    const c = await LibrarySheets.newClay();
    if (!c) return;
    collectEdits();
    st.clays.push(c);
    d.clay_body = c.name;
    syncShrink(d);
    draw();
  };
  bindFormPicker(host, 'pd-form', () => d.form, (v) => { collectEdits(); d.form = v; draw(); });
  $('pd-method').onclick = () => openMenu($('pd-method'), [{ items: FORMING_METHODS.map((m) => ({ label: m, selected: m === d.forming_method, onSelect: () => { collectEdits(); d.forming_method = m; draw(); } })) }]);
  const fpb = $('pd-fprov');
  if (fpb) fpb.onclick = () => openMenu(fpb, [{ items: FiringCost.providers().map((x) => ({ label: x.name, selected: x.id === FiringCost.provider(d.firing_provider_id).id, onSelect: () => { collectEdits(); d.firing_provider_id = x.id; draw(); } })) }]);
  $('pd-single').onchange = (e) => { d.single_fire = e.target.checked; };
  const kb = $('pd-kiln');
  if (kb) kb.onclick = () => openMenu(kb, Library.kilnSections(st.kilns, kilnOf(), (k) => {
    collectEdits();
    d.studio_name = k ? k.name : '';
    if (k) d.cone_temp = k.firing_cone_temp;
    draw();
  }));
  bindSegmented(host, 'pd-wunit', (u) => { collectEdits(); convertWeight(d, u); d.weight_unit = u; draw(); });
  bindShapeRows(host, 'pd', d, collectEdits, draw);
  bindSegmented(host, 'pd-dunit', (u) => {
    collectEdits();
    if (u !== (d.dim_unit || 'in')) {
      const conv = (v) => (v > 0 ? Math.round((u === 'cm' ? v * 2.54 : v / 2.54) * 10) / 10 : v);
      d.dim_length = conv(d.dim_length); d.dim_width = conv(d.dim_width); d.dim_height = conv(d.dim_height);
    }
    d.dim_unit = u;
    draw();
  });
  ['pd-l', 'pd-w', 'pd-h'].forEach((id) => { const i = $(id); if (i) i.onchange = () => { collectEdits(); draw(); }; });
  host.querySelectorAll('[data-en-rm]').forEach((b) => {
    b.onclick = () => {
      const en = entries().find((x) => x.id === b.dataset.enRm);
      const cfg = stageConfig(st.stages, en.stage);
      alertDialog({
        title: 'Remove Stage?',
        message: `This will remove the ${cfg.display_name} stage and revert the project to the previous stage.`,
        buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Remove', role: 'destructive', onClick: async () => {
          collectEdits();
          await Store.remove('stage_entries', en.id);
          if (cfg.stage_type === 'sale') { d.sale_price = null; await Store.save('projects', Store.editable(d)); }
          await refreshKeepingDraft();
        } }],
      });
    };
  });
  $('pd-delete').onclick = async () => { if (await deleteRecord('project', st.p, { title: 'Delete Project', projectMessage: 'Are you sure you want to delete this project? This action cannot be undone.' })) Router.navigate('#projects'); };
}
