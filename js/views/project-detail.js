// Piece detail: photos, about, timeline, firing info, glazes, notes, gallery. Edit mode edits in place.
import { Money } from '../core/money.js';
import { esc } from '../core/dom.js';
import { Store } from '../core/store.js';
import { Router } from '../core/router.js';
import { Images } from '../core/images.js';
import { FORMING_METHODS, STAGE_COLOR_VAR } from '../data/constants.js';
import { Library } from '../data/library.js';
import { GlazeUsage } from '../data/glaze-usage.js';
import {
  glazeContext, time, projectStage, stageConfig, stageChip, applicationSummary,
} from '../data/derive.js';
import { icon } from '../ui/icons.js';
import { openMenu, closeMenu, alertDialog, toast } from '../ui/overlay.js';
import { segmented, bindSegmented, num, fmtNum } from '../ui/controls.js';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js';
import { openLightbox } from '../ui/lightbox.js';
import { Crop } from '../ui/crop.js';
import { mount, loadingHtml, errorHtml } from './support.js';
import { StageSheets, savePhoto } from './stage-sheets.js';
import { LibrarySheets } from './library-sheets.js';
import { deleteRecord } from './piece-actions.js';

export const dateOf = (v, opts = { dateStyle: 'medium' }) => new Date(v).toLocaleDateString(undefined, opts);

export const weightText = (p) => {
  if ((p.weight_unit || 'lb') === 'kg') return p.weight_kg > 0 ? `${p.weight_kg} kg` : '';
  return p.weight_pounds || p.weight_ounces ? `${p.weight_pounds || 0} lb ${p.weight_ounces || 0} oz` : '';
};
export const dimsText = (p) => {
  const v = [p.dim_length, p.dim_width, p.dim_height];
  return v.some((x) => x > 0) ? `${v.map((x) => x || 0).join(' × ')} ${p.dim_unit || 'in'}${p.dim_stage === 'fired' ? ' (fired)' : ''}` : '';
};
const totalOz = (p) => ((p.weight_unit || 'lb') === 'kg' ? (p.weight_kg || 0) * 35.274 : (p.weight_pounds || 0) * 16 + (p.weight_ounces || 0));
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

const photos = () => [...(st.ctx.photosByProject[st.p.id] || [])].sort((a, b) => time(a) - time(b));
const entries = () => [...(st.ctx.stagesByProject[st.p.id] || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
const apps = () => [...(st.ctx.appsByProject[st.p.id] || [])].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
const clayOf = () => st.clays.find((c) => c.name === st.draft.clay_body) || null;
const kilnOf = () => st.kilns.find((k) => k.name === st.draft.studio_name) || null;

/** Cân nặng quai (kg ướt) khi món có quai và đã nhập; cộng vào tiền đất (2026-12-03). */
const handleKg = (p) => (GlazeUsage.hasHandle(p) && p.handle_weight_g > 0 ? p.handle_weight_g / 1000 : 0);

function clayCost(p) {
  const c = st.costs.find((m) => m.category === 'Clay' && m.material_name === p.clay_body);
  if (!c) return 0;
  const lbs = totalOz(p) / 16 + handleKg(p) / 0.453592;
  return c.unit === 'kg' ? c.cost_per_unit * lbs * 0.453592 : c.cost_per_unit * lbs;
}


/**
 * Bảng tiền vật liệu: một dòng đất, một dòng mỗi lớp men, rồi tổng.
 * Mỗi dòng: { label, detail, amount (null khi thiếu giá hoặc số liệu), hint (cần làm gì để có số) }.
 */
function costLines(p) {
  const lines = [];
  const kg = totalOz(p) / 35.274 + handleKg(p);
  const clayRec = st.costs.find((m) => m.category === 'Clay' && m.material_name === p.clay_body);
  if (p.clay_body || kg > 0) {
    const w = kg > 0 ? `${Math.round(kg * 1000) / 1000} kg${handleKg(p) > 0 ? ` (incl. handle ${Math.round(p.handle_weight_g)} g)` : ''}` : '';
    if (!p.clay_body) lines.push({ label: 'Clay', detail: w, amount: null, hint: 'Choose a clay body' });
    else if (!(kg > 0)) lines.push({ label: 'Clay', detail: p.clay_body, amount: null, hint: 'Add the wet weight' });
    else if (!clayRec) lines.push({ label: 'Clay', detail: `${p.clay_body} · ${w}`, amount: null, hint: 'No price: add it in Edit Clay or Clay Costs' });
    else {
      const perKg = clayRec.unit === 'lb' ? clayRec.cost_per_unit / 0.453592 : clayRec.cost_per_unit;
      lines.push({ label: 'Clay', detail: `${p.clay_body} · ${w} × ${Money.vnd(perKg)}/kg`, amount: clayCost(p) });
    }
  }
  const rules = GlazeUsage.rules();
  for (const a of apps()) {
    const g = st.ctx.glazesById[a.glaze_id];
    const e = GlazeUsage.estimate(a, p, g, rules);
    const label = `Glaze #${a.sequence}`;
    const name = `${g ? g.name : 'Unknown Glaze'} · ${applicationSummary(a)}`;
    if (!e) lines.push({ label, detail: name, amount: null, hint: 'Add the dimensions' });
    else if (e.cost == null) lines.push({ label, detail: `${name} · ${GlazeUsage.describe(e)}`, amount: null, hint: 'No price: add it on the glaze page' });
    else lines.push({ label, detail: `${name} · ${GlazeUsage.describe(e)}`, amount: e.cost });
  }
  return lines;
}

function costHtml() {
  const p = st.draft;
  // Làm tròn từng dòng về đồng trước khi cộng, để tổng khớp với các dòng hiện ra.
  const lines = costLines(p).map((l) => (l.amount == null ? l : { ...l, amount: Math.round(l.amount) }));
  if (!lines.length) return '';
  const total = lines.reduce((s, l) => s + (l.amount || 0), 0);
  const missing = lines.filter((l) => l.amount == null).length;
  const profit = p.sale_price > 0 && total > 0 ? p.sale_price - total : null;
  const line = (l) => `<div class="pd-row cost-row"><span class="pd-row-k">${esc(l.label)}</span><span class="pd-row-v"><span>${esc(l.detail)}</span>${l.hint ? `<span class="caption">${esc(l.hint)}</span>` : ''}</span><span class="cost-amt ${l.amount == null ? 'muted' : ''}">${l.amount == null ? '—' : Money.vnd(l.amount)}</span></div>`;
  return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">MATERIAL COST</span></div><div class="pd-card">
    ${lines.map(line).join('')}
    <div class="pd-row cost-row cost-total"><span class="pd-row-k">TOTAL</span><span class="pd-row-v">${missing ? `<span class="caption">${missing} item${missing === 1 ? '' : 's'} without a cost</span>` : ''}</span><span class="cost-amt">${Money.both(total)}</span></div>
    ${p.sale_price > 0 ? `<div class="pd-row cost-row"><span class="pd-row-k">SALE PRICE</span><span class="pd-row-v"></span><span class="cost-amt">${Money.both(p.sale_price)}</span></div>` : ''}
    ${profit !== null ? `<div class="pd-row cost-row ${profit >= 0 ? 'sage' : 'danger'}"><span class="pd-row-k">PROFIT</span><span class="pd-row-v"></span><span class="cost-amt">${Money.both(profit)}</span></div>` : ''}
  </div><div class="caption">Glaze amounts are estimates from the piece size${GlazeUsage.area(p) > 0 ? ` (surface ≈ ${Math.round(GlazeUsage.area(p))} cm²)` : ''} and Settings › Glaze Usage Rules. Clay is the wet weight (plus the handle) × the clay price.</div></section>`;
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
      ${galleryHtml()}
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

function aboutHtml() {
  const p = st.draft;
  const clay = clayOf();
  const kiln = kilnOf();
  const fired = firedEstimate(p);
  if (!st.editing) {
    const kilnHtml = p.studio_name
      ? `<details class="pd-kiln"><summary><span class="pd-row-k">KILN</span><span class="pd-row-v">${esc(p.studio_name)}</span></summary>
        ${kiln ? row('Bisque Cone', esc(kiln.bisque_cone_temp)) + row('Firing Cone', esc(kiln.firing_cone_temp)) + row('Firing Type', esc(kiln.firing_type)) + row('Kiln Type', esc(kiln.default_kiln_type))
    : row('Cone', esc(p.cone_temp))}</details>`
      : row('CONE', esc(p.cone_temp));
    return `<section class="pd-sec"><div class="pd-sec-head"><span class="pd-label">ABOUT</span></div><div class="pd-card">
      ${row('FORM', esc(p.form) || '—')}
      ${row('CLAY BODY', `${esc(p.clay_body || '—')}${clay?.brand ? ` <span class="muted">${esc(clay.brand)}</span>` : ''}`)}
      ${row('METHOD', esc(p.forming_method) || '—')}
      ${row('LOCATION', esc(p.location) || '—')}
      ${row('WET WEIGHT', esc(weightText(p)) || '—')}
      ${row('DIMENSIONS', esc(dimsText(p)) || '—')}
      ${fired}${kilnHtml}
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
      <div class="row"><label class="row-label" for="pd-loc">Location</label><span class="row-value"><input class="row-input" id="pd-loc" placeholder="Studio, shelf…" value="${esc(p.location)}"></span></div>
      <div class="row row-header"><span>Wet Weight</span>${segmented('pd-wunit', ['lb', 'kg'], p.weight_unit || 'lb')}</div>
      <div class="row"><span class="row-value">${lb
    ? `<input class="row-input num" id="pd-lb" inputmode="numeric" placeholder="0" value="${fmtNum(p.weight_pounds)}" aria-label="Pounds"><span class="unit">lb</span><span class="vsep"></span><input class="row-input num" id="pd-oz" inputmode="numeric" placeholder="0" value="${fmtNum(p.weight_ounces)}" aria-label="Ounces"><span class="unit">oz</span>`
    : `<input class="row-input num" id="pd-kg" inputmode="decimal" placeholder="0" value="${fmtNum(p.weight_kg)}" aria-label="Kilograms"><span class="unit">kg</span>`}</span></div>
      <div class="row row-header"><span>Dimensions</span>${segmented('pd-dunit', ['in', 'cm'], p.dim_unit || 'in')}</div>
      <div class="row"><span class="grow">Measured</span>${segmented('pd-dstage', [{ value: 'wet', label: 'Wet' }, { value: 'fired', label: 'Fired' }], p.dim_stage === 'fired' ? 'fired' : 'wet')}</div>
      <div class="row"><span class="row-value">
        <span class="unit">L</span><input class="row-input num" id="pd-l" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_length)}" aria-label="Length"><span class="vsep"></span>
        <span class="unit">W</span><input class="row-input num" id="pd-w" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_width)}" aria-label="Width"><span class="vsep"></span>
        <span class="unit">H</span><input class="row-input num" id="pd-h" inputmode="decimal" placeholder="0" value="${fmtNum(p.dim_height)}" aria-label="Height"></span></div>
      <div class="row"><label class="row-label" for="pd-garea">Glaze area</label><span class="row-value"><input class="row-input num" id="pd-garea" inputmode="decimal" placeholder="${Math.round(GlazeUsage.area({ ...p, glaze_area_cm2: null })) || 'auto'}" value="${fmtNum(p.glaze_area_cm2)}" aria-label="Glaze area in square centimetres"><span class="unit">cm²</span></span></div>
      ${fired}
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
  return `<button type="button" class="ga-card" data-app="${a.id}">
    <div class="ga-head"><span class="ga-seq">#${a.sequence}</span>
      <span class="ga-name"><strong>${esc(g ? g.name : 'Unknown Glaze')}</strong>${g?.brand ? `<span>${esc(g.brand)}</span>` : ''}</span>
      <span class="caption">${dateOf(a.created_at, { month: 'short', day: 'numeric' })}</span></div>
    <div class="ga-summary">${esc(applicationSummary(a))}</div>
    ${use ? `<div class="ga-summary ga-use">${esc(GlazeUsage.describe(use))}${use.cost != null ? ` · ${Money.vnd(use.cost)}` : ''}</div>` : ''}
    ${a.notes ? `<div class="ga-notes">${esc(a.notes)}</div>` : ''}
    ${a.result ? `<div class="ga-result">&#9733; ${esc(a.result)}</div>` : ''}
    ${shots.length ? `<div class="result-row">${shots.map((ph) => `<span class="result-img">${Images.tag(ph.thumbnail_path)}</span>`).join('')}</div>` : ''}
  </button>`;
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
    ${e ? '<div class="caption">Tap a photo to set it as the display picture.</div>' : ''}
    <div class="pd-gallery">${list.map((ph) => {
    const chosen = e && st.draft.display_photo_id === ph.id;
    return `<button type="button" class="pd-gthumb ${chosen ? 'is-display' : ''}" data-gphoto="${ph.id}">${Images.tag(ph.thumbnail_path)}${chosen ? '<span class="pd-star">&#9733;</span>' : ''}</button>`;
  }).join('')}</div></section>`;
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

async function addPhoto(capture) {
  const file = await Images.pick({ capture });
  if (!file) return;
  try {
    const image = await Images.fromFile(file, 200);
    if (st.editing) collectEdits();
    await savePhoto(image, { project_id: st.p.id, category: 'Process' });
    await (st.editing ? refreshKeepingDraft() : refresh());
  } catch (e) { toast(e.message); }
}

function convertWeight(d, to) {
  if (to === 'kg' && d.weight_unit !== 'kg') {
    const oz = (d.weight_pounds || 0) * 16 + (d.weight_ounces || 0);
    if (oz > 0) d.weight_kg = Math.round(oz * 0.0283495 * 10) / 10;
  } else if (to === 'lb' && d.weight_unit === 'kg' && d.weight_kg > 0) {
    const oz = d.weight_kg * 35.274;
    d.weight_pounds = Math.floor(Math.trunc(oz) / 16);
    d.weight_ounces = Math.round(oz) % 16;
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
    b.onclick = () => { collectEdits(); d.display_photo_id = d.display_photo_id === b.dataset.gphoto ? null : b.dataset.gphoto; draw(); };
  });
  const ga = $('pd-gallery-add');
  if (ga) ga.onclick = () => addPhoto(false);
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
  const kb = $('pd-kiln');
  if (kb) kb.onclick = () => openMenu(kb, Library.kilnSections(st.kilns, kilnOf(), (k) => {
    collectEdits();
    d.studio_name = k ? k.name : '';
    if (k) d.cone_temp = k.firing_cone_temp;
    draw();
  }));
  bindSegmented(host, 'pd-wunit', (u) => { collectEdits(); convertWeight(d, u); d.weight_unit = u; draw(); });
  bindSegmented(host, 'pd-dstage', (v) => { collectEdits(); d.dim_stage = v; draw(); });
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
