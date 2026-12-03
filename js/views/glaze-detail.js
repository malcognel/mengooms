// Glaze detail: header and edit mode, recipe, results photos, test tiles, notes, analytics and usage history.
import { esc, fmtDate } from '../core/dom.js?v=ad1c352e17';
import { Store } from '../core/store.js?v=ad1c352e17';
import { Router } from '../core/router.js?v=ad1c352e17';
import { Images } from '../core/images.js?v=ad1c352e17';
import { Records } from '../data/records.js?v=ad1c352e17';
import { Library } from '../data/library.js?v=ad1c352e17';
import {
  glazeContext, glazeImage, glazeTags, applicationSummary, displayPhoto, latestPhoto, photoPath, time,
  tilesForGlaze, tileTitle, tilePhotos,
} from '../data/derive.js?v=ad1c352e17';
import { CONES, GLAZE_METHODS, RECIPE_UNITS, MATERIAL_CATEGORIES, DEFAULT_MATERIALS } from '../data/constants.js?v=ad1c352e17';
import { icon } from '../ui/icons.js?v=ad1c352e17';
import { Money, Pack } from '../core/money.js?v=ad1c352e17';
import { openSheet, openMenu, closeMenu, confirmDialog, toast } from '../ui/overlay.js?v=ad1c352e17';
import { openLightbox } from '../ui/lightbox.js?v=ad1c352e17';
import { suppliersHtml, suppliersView, bindSuppliers, loadSuppliers, cleanSuppliers } from '../ui/suppliers.js?v=ad1c352e17';
import { segmented, bindSegmented, selectField } from '../ui/controls.js?v=ad1c352e17';
import { openTileDetail } from './test-tiles.js?v=ad1c352e17';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js?v=ad1c352e17';

const GRAMS = { g: 1, kg: 1000, lb: 453.592, oz: 28.3495, 'wt%': 1 };
const toGrams = (c) => (Number(c.amount) || 0) * (GRAMS[c.unit] || 1);

function displayAmount(c, unit, total) {
  let v;
  if (unit === c.unit) v = Number(c.amount) || 0;
  else if (unit === 'wt%') v = total > 0 ? (toGrams(c) / total) * 100 : 0;
  else v = toGrams(c) / (GRAMS[unit] || 1);
  if (v === 0) return '0';
  if (Number.isInteger(v)) return String(v);
  return v < 10 ? v.toFixed(2) : v.toFixed(1);
}

let host = null;
let ctx = null;
let g = null;
let S = null;

const byNewest = (key) => (a, b) => time(b, key) - time(a, key);

function resultEntries() {
  const own = [...(ctx.photosByGlazeResult[g.id] || [])].sort(byNewest('captured_at'))
    .map((p) => ({ photo: p, title: p.notes || 'Test Result', standalone: true }));
  const apps = [...(ctx.appsByGlaze[g.id] || [])].sort(byNewest('created_at'));
  const fromApps = apps.flatMap((a) => (ctx.photosByApp[a.id] || []).map((p) => ({ photo: p, title: ctx.projectsById[a.project_id]?.name || 'Untitled', standalone: false })));
  return [...own, ...fromApps];
}

const featured = () => new Set((g.featured_result_photo_ids_raw || '').split(',').map((s) => s.trim()).filter(Boolean));
const fullPath = (p) => p.image_path || p.thumbnail_path;

async function saveGlaze(patch) {
  Object.assign(g, patch);
  await Store.save('glazes', Store.editable(g));
}

async function reload() {
  ctx = await glazeContext();
  g = ctx.glazesById[S.id];
  draw();
}

// ---------- Sections ----------
function costHtml() {
  const has = Number(g.cost_per_unit) > 0;
  if (S.editing) {
    return `<section class="gd-sec"><div class="gd-sec-head"><span class="gd-label">COST</span></div>
      <div class="cost-line"><span class="unit">₫</span><input class="field" id="gd-cost" inputmode="decimal" placeholder="0" value="${has ? esc(g.cost_price ?? g.cost_per_unit) : ''}">
        <span class="unit">for</span><input class="field" id="gd-cost-pack" inputmode="decimal" placeholder="1" value="${has ? esc(g.cost_pack ?? 1) : 1}" aria-label="Pack size">
        ${selectField('gd-cost-unit', Pack.GLAZE_UNITS, g.cost_pack_unit || g.cost_unit || 'kg')}</div>
      <div class="caption">Price of one pack and its size, for example 120.000 ₫ for 500 g, or 250.000 ₫ for 473 ml.</div></section>`;
  }
  if (!has) return '';
  return `<section class="gd-sec"><div class="gd-sec-head"><span class="gd-label">COST</span></div>
    <p class="gd-notes">${esc(Pack.glazeUnitText(g))}</p>
    ${g.cost_pack && g.cost_price && !(g.cost_pack === 1 && g.cost_pack_unit === g.cost_unit) ? `<div class="caption">${esc(g.cost_pack)} ${esc(g.cost_pack_unit)} = ${Money.vnd(g.cost_price)}</div>` : ''}</section>`;
}

/** Bảng nhà cung cấp (2026-12-03): sửa được khi bấm Edit, còn lại chỉ xem kèm nút mở link. */
function suppliersSection() {
  if (S.editing) {
    if (!S.suppliers) S.suppliers = loadSuppliers(g);
    return `<section class="gd-sec">${suppliersHtml('gd-sup')}</section>`;
  }
  const list = cleanSuppliers(g.suppliers);
  if (!list.length) return '';
  return `<section class="gd-sec"><div class="gd-sec-head"><span class="gd-label">SUPPLIERS</span><span class="count">${list.length}</span></div>${suppliersView(list)}</section>`;
}

function recipeHtml() {
  const comps = [...(ctx.componentsByGlaze[g.id] || [])].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  const total = comps.reduce((s, c) => s + toGrams(c), 0);
  return `<section class="gd-sec">
    <button type="button" class="disclosure" id="gd-recipe-toggle" aria-expanded="${S.showRecipe}">
      <span class="gd-label">RECIPE</span>${comps.length ? `<span class="count">${comps.length}</span>` : ''}<span class="grow"></span>${icon(S.showRecipe ? 'chevronDown' : 'chevronRight', 14)}
    </button>
    ${S.showRecipe ? `<div class="gd-recipe">
      ${comps.length ? `<div class="gd-unit-row"><span class="caption">Display as</span>${segmented('gd-unit', RECIPE_UNITS, S.unit)}</div>
        <div class="group">${comps.map((c) => `<div class="row"><span>${esc(c.material_name || 'Unnamed')}</span><span class="grow"></span>
          ${S.editing
    ? `<input class="row-input num" data-amt="${c.id}" inputmode="decimal" value="${c.amount}"><span class="unit">${esc(c.unit)}</span><button type="button" class="icon-link" data-rmc="${c.id}" aria-label="Remove ${esc(c.material_name)}">${icon('minusCircle', 20)}</button>`
    : `<span class="gd-amt">${displayAmount(c, S.unit, total)}</span><span class="unit">${esc(S.unit)}</span>`}</div>`).join('')}</div>
        ${S.editing ? '<button type="button" class="link-btn link-btn--danger" id="gd-clear-recipe">Clear All Components</button>' : ''}`
    : '<div class="caption">No recipe components yet. Tap below to add.</div>'}
      <button type="button" class="link-btn link-btn--medium" id="gd-add-ing">${icon('plusCircle', 16)}<span>Add Ingredient</span></button>
    </div>` : ''}
  </section>`;
}

function resultsHtml() {
  const entries = resultEntries();
  const feat = featured();
  let shown;
  if (S.viewAll) shown = entries;
  else if (!feat.size) shown = entries.slice(0, 3);
  else shown = entries.filter((x) => feat.has(x.photo.id)).concat(entries.filter((x) => !feat.has(x.photo.id))).slice(0, 3);
  const tile = (x) => `<div class="gd-result ${feat.has(x.photo.id) ? 'is-featured' : ''}">
    <button type="button" class="gd-result-img" data-view="${x.photo.id}" aria-label="View ${esc(x.title)}">${icon('photo', 18)}${Images.tag(photoPath(x.photo))}</button>
    <span class="gd-result-title">${esc(x.title)}</span>
    ${S.viewAll ? `<button type="button" class="gd-star ${feat.has(x.photo.id) ? 'is-on' : ''}" data-feature="${x.photo.id}" aria-label="Feature">&#9733;</button>` : ''}
    ${S.editing && x.standalone ? `<button type="button" class="gd-result-x" data-rmphoto="${x.photo.id}" aria-label="Delete result photo">${icon('xCircle', 18)}</button>` : ''}
  </div>`;
  const add = S.addResult;
  return `<section class="gd-sec">
    <button type="button" class="disclosure" id="gd-results-toggle" aria-expanded="${S.showResults}">
      <span class="gd-label">RESULTS</span>${entries.length ? `<span class="count">${entries.length}</span>` : ''}<span class="grow"></span>${icon(S.showResults ? 'chevronDown' : 'chevronRight', 14)}
    </button>
    ${S.showResults ? `
      ${entries.length ? `<div class="gd-results">${shown.map(tile).join('')}</div>` : '<div class="caption">No result photos yet. Tap below to add one.</div>'}
      ${entries.length > 3 ? `<button type="button" class="link-btn" id="gd-viewall">${S.viewAll ? 'Show Less' : `View All (${entries.length})`}</button>` : ''}
      ${add ? `<div class="gd-add-result">
          ${add.image
    ? `<img src="${add.image.preview}" alt="" class="gd-add-preview"><input class="field" id="gd-result-title" placeholder="Title (e.g. Cone 6 Test)"><button type="button" class="btn btn-primary btn-sm" id="gd-result-save">Add</button>`
    : `<button type="button" class="photo-btn" id="gd-result-lib">${icon('photo', 16)}<span>Library</span></button><button type="button" class="photo-btn" id="gd-result-cam">${icon('camera', 16)}<span>Camera</span></button>`}
          <button type="button" class="link-btn" id="gd-result-cancel">Cancel</button></div>`
    : `<button type="button" class="link-btn link-btn--medium" id="gd-add-result">${icon('plusCircle', 16)}<span>Add Result Photo</span></button>`}` : ''}
  </section>`;
}

function tilesHtml() {
  const tiles = tilesForGlaze(g, ctx);
  return `<section class="gd-sec"><div class="gd-sec-head"><span class="gd-label">TEST TILES</span>${tiles.length ? `<span class="count">${tiles.length}</span>` : ''}</div>
    ${tiles.length ? `<div class="gd-results">${tiles.map((t) => {
    const path = photoPath(tilePhotos(t, ctx)[0]);
    return `<div class="gd-result"><button type="button" class="gd-result-img" data-tt-open="${esc(t.id)}" aria-label="Open ${esc(tileTitle(t))}">${icon('grid', 18)}${path ? Images.tag(path) : ''}</button><span class="gd-result-title">${esc(tileTitle(t))}</span></div>`;
  }).join('')}</div>` : '<div class="caption">No test tiles use this glaze yet. Add one from Glazes › Test Tiles.</div>'}
  </section>`;
}

function analyticsHtml(apps) {
  const bars = (counts, color) => {
    const max = Math.max(1, ...Object.values(counts));
    return Object.entries(counts).map(([k, v]) => `<div class="gd-bar-row"><span class="gd-bar-label">${esc(k)}</span>
      <span class="gd-bar-track"><span class="gd-bar" style="width:${(v / max) * 100}%;background:${color}"></span></span><span class="gd-bar-val">${v}</span></div>`).join('');
  };
  const dips = {};
  apps.filter((a) => a.dip_time_seconds > 0).sort((a, b) => a.dip_time_seconds - b.dip_time_seconds)
    .forEach((a) => { const k = `${a.dip_time_seconds}s`; dips[k] = (dips[k] || 0) + 1; });
  const methods = {};
  GLAZE_METHODS.forEach((m) => { const n = apps.filter((a) => a.method === m).length; if (n) methods[m] = n; });
  return `<section class="gd-sec">
    <button type="button" class="disclosure" id="gd-analytics-toggle" aria-expanded="${S.showAnalytics}">
      <span class="gd-label">ANALYTICS</span><span class="grow"></span>${icon(S.showAnalytics ? 'chevronDown' : 'chevronRight', 14)}</button>
    ${S.showAnalytics ? `${Object.keys(dips).length ? `<div class="gd-chart"><div class="caption">Dip Time Distribution</div>${bars(dips, 'var(--cobalt)')}</div>` : ''}
      <div class="gd-chart"><div class="caption">Method Distribution</div>${bars(methods, 'var(--terracotta)')}</div>` : ''}
  </section>`;
}

function usageHtml(apps) {
  return `<section class="gd-sec">
    <div class="gd-sec-head"><span class="gd-label">USAGE HISTORY</span>${apps.length ? `<span class="count">${apps.length}</span>` : ''}</div>
    ${apps.length ? `<div class="gd-usage">${apps.map((a) => {
    const colId = a.collection_id || ctx.itemsById[a.collection_item_id]?.collection_id;
    const p = ctx.projectsById[a.project_id] || ctx.collectionsById[colId];
    const latest = p ? latestPhoto(ctx.photosByProject[p.id] || ctx.photosByCollection[p.id]) : null;
    const open = S.expanded === a.id;
    const rp = ctx.photosByApp[a.id] || [];
    return `<div class="gd-use">
      <button type="button" class="gd-use-head" data-expand="${a.id}" aria-expanded="${open}">
        <span class="pj-thumb" style="width:44px;height:44px">${icon('cup', 16)}${latest ? Images.tag(photoPath(latest)) : ''}</span>
        <span class="pj-main"><span class="pj-name">${esc(p?.name || 'Untitled')}</span><span class="pj-sub">${esc(applicationSummary(a))}</span>
          ${a.result ? `<span class="gd-use-result">&#9733; ${esc(a.result)}</span>` : ''}</span>
        <span class="pj-sub">${fmtDate(a.created_at)}</span>
      </button>
      ${open ? `<div class="gd-use-body">
        ${a.notes ? `<div class="gd-use-notes">${esc(a.notes)}</div>` : ''}
        ${rp.length ? `<div class="gd-results">${rp.map((ph) => `<button type="button" class="gd-result-img sm" data-view="${ph.id}">${Images.tag(photoPath(ph))}</button>`).join('')}</div>` : ''}
        ${p ? `<button type="button" class="link-btn" data-goto="${a.project_id ? '#project/' : '#collection/'}${p.id}">Go to ${a.project_id ? 'Project' : 'Collection'} &rarr;</button>` : ''}
      </div>` : ''}</div>`;
  }).join('')}</div>` : "<div class=\"caption\">This glaze hasn't been used on any pieces yet.</div>"}
  </section>`;
}

// ---------- Draw ----------
function draw() {
  const path = glazeImage(g, ctx, 'full');
  const tags = glazeTags(g);
  const matching = ctx.studios.filter((k) => k.firing_cone_temp === g.cone_temp);
  const apps = [...(ctx.appsByGlaze[g.id] || [])].sort(byNewest('created_at'));
  const e = S.editing;
  host.innerHTML = `
    <div class="detail-header">
      <button type="button" class="btn-back" id="gd-back">&larr; Glazes</button>
      <button type="button" class="btn ${e ? 'btn-primary' : 'btn-secondary'} btn-sm" id="gd-edit">${e ? 'Done' : 'Edit'}</button>
    </div>
    <div class="gd">
      <div class="gd-head">
        <button type="button" class="gd-img ${e ? 'is-edit' : ''}" id="gd-img" aria-label="${e ? 'Change glaze photo' : 'View photo'}">
          ${icon('photo', 22)}${Images.tag(path)}${e ? `<span class="gd-img-edit">${icon('camera', 16)}</span>` : ''}</button>
        <div class="gd-head-main">
          ${e ? `<input class="field" id="gd-name" placeholder="Glaze Name" value="${esc(g.name)}">
            <div class="field-row"><input class="field" id="gd-brand" placeholder="Brand" value="${esc(g.brand)}"><input class="field" id="gd-code" placeholder="Glaze Code" value="${esc(g.code || '')}"></div>
            <div class="field-row">${selectField('gd-cone', CONES, g.cone_temp)}<input class="field" id="gd-range" placeholder="Range (e.g. Cone 06–6)" value="${esc(g.firing_range)}"></div>`
    : `<h1 class="gd-title">${esc(g.name || 'Unnamed Glaze')}</h1>
            ${[g.brand, g.code].filter(Boolean).length ? `<div class="gd-sub">${esc([g.brand, g.code].filter(Boolean).join(' · '))}</div>` : ''}
            <div class="gd-fire">${esc(g.firing_range || g.cone_temp || '')}</div>`}
        </div>
      </div>
      <div class="gd-chips">
        <span class="badge badge--muted">${icon('flame', 11)}${esc(g.firing_range || g.cone_temp)}</span>
        <button type="button" class="badge ${g.is_food_safe ? 'badge--sage' : 'badge--muted'}" id="gd-food" ${e ? '' : 'disabled'}>${icon(g.is_food_safe ? 'check' : 'close', 11)}${g.is_food_safe ? 'Food Safe' : 'Not Food Safe'}</button>
        ${matching.map((k) => `<span class="badge badge--sage">${icon('house', 11)}${esc(k.name)}</span>`).join('')}
        ${ctx.studios.length && !matching.length ? `<span class="badge badge--danger">${icon('info', 11)}No matching studio cone</span>` : ''}
      </div>
      ${tags.length || e ? `<div class="tags">${tags.map((t) => `<span class="tag">${esc(t)}${e ? `<button type="button" data-untag="${esc(t)}" aria-label="Remove ${esc(t)}">${icon('close', 9)}</button>` : ''}</span>`).join('')}
        ${e ? `<span class="tag-input"><input class="field" id="gd-tag" placeholder="Add tag…"><button type="button" class="icon-link" id="gd-tag-btn" aria-label="Add tag">${icon('plusCircle', 20)}</button></span>` : ''}</div>` : ''}
      ${costHtml()}
      ${suppliersSection()}
      ${recipeHtml()}
      ${resultsHtml()}
      ${tilesHtml()}
      <section class="gd-sec">
        <div class="gd-sec-head"><span class="gd-label">NOTES</span>${!e && g.notes ? `<button type="button" class="icon-link" id="gd-notes-edit" aria-label="Edit notes">${icon('chevronRight', 14)}</button>` : ''}</div>
        ${e ? `<textarea class="textarea" id="gd-notes">${esc(g.notes)}</textarea>` : `<p class="gd-notes ${g.notes ? '' : 'muted'}">${esc(g.notes || 'Tap Edit to add notes…')}</p>`}
      </section>
      ${apps.length ? analyticsHtml(apps) : ''}
      ${usageHtml(apps)}
    </div>`;
  Images.hydrate(host);
  bind();
}

function bind() {
  const $ = (id) => host.querySelector(`#${id}`);
  const guard = (work) => async (...a) => { try { await work(...a); } catch (err) { toast(`Something went wrong: ${err.message}`, 5000); } };
  $('gd-back').onclick = () => Router.navigate('#glazes');
  $('gd-edit').onclick = guard(async () => {
    if (S.editing) {
      const v = (id) => ($(id) ? $(id).value.trim() : undefined);
      await saveGlaze({
        name: v('gd-name') || g.name, brand: v('gd-brand') ?? g.brand, code: v('gd-code') || null,
        cone_temp: v('gd-cone') || g.cone_temp, firing_range: v('gd-range') ?? g.firing_range,
        notes: $('gd-notes') ? $('gd-notes').value : g.notes,
        ...(S.suppliers ? { suppliers: cleanSuppliers(S.suppliers) } : {}),
        ...($('gd-cost') ? (() => {
          const f = Pack.fields($('gd-cost').value, $('gd-cost-pack').value, $('gd-cost-unit').value);
          return f ? { cost_per_unit: f.cost_per_unit, cost_unit: f.unit, cost_price: f.pack_price, cost_pack: f.pack_size, cost_pack_unit: f.pack_unit }
            : { cost_per_unit: null, cost_unit: null, cost_price: null, cost_pack: null, cost_pack_unit: null };
        })() : {}),
      });
      for (const inp of host.querySelectorAll('[data-amt]')) {
        const c = (ctx.componentsByGlaze[g.id] || []).find((x) => x.id === inp.dataset.amt);
        const n = parseFloat(inp.value);
        if (c && Number.isFinite(n) && n !== c.amount) { c.amount = n; await Store.save('glaze_recipe_components', Store.editable(c)); }
      }
    }
    S.editing = !S.editing;
    S.suppliers = null;
    draw();
  });
  const food = $('gd-food');
  if (food && S.editing) food.onclick = guard(async () => { await saveGlaze({ is_food_safe: !g.is_food_safe }); draw(); });

  const addTag = guard(async () => {
    const t = ($('gd-tag').value || '').trim().toLowerCase();
    const tags = glazeTags(g);
    if (!t || tags.includes(t)) return;
    await saveGlaze({ tags_raw: [...tags, t].join(',') });
    draw();
    $('gd-tag').focus();
  });
  if ($('gd-tag-btn')) { $('gd-tag-btn').onclick = addTag; $('gd-tag').onkeydown = (e) => { if (e.key === 'Enter') addTag(); }; }
  host.querySelectorAll('[data-untag]').forEach((b) => {
    b.onclick = guard(async () => {
      const tags = glazeTags(g).filter((t) => t !== b.dataset.untag);
      await saveGlaze({ tags_raw: tags.length ? tags.join(',') : null });
      draw();
    });
  });

  $('gd-img').onclick = () => {
    if (S.editing) { photoSheet(); return; }
    const path = glazeImage(g, ctx, 'full');
    if (path) openLightbox([path], 0);
  };

  if ($('gd-sup')) bindSuppliers(host, 'gd-sup', S.suppliers, Pack.GLAZE_UNITS);
  $('gd-recipe-toggle').onclick = () => { S.showRecipe = !S.showRecipe; draw(); };
  bindSegmented(host, 'gd-unit', (u) => { S.unit = u; draw(); });
  if ($('gd-add-ing')) $('gd-add-ing').onclick = addIngredient;
  host.querySelectorAll('[data-rmc]').forEach((b) => { b.onclick = guard(async () => { await Store.remove('glaze_recipe_components', b.dataset.rmc); await reload(); }); });
  if ($('gd-clear-recipe')) {
    $('gd-clear-recipe').onclick = guard(async () => {
      if (!(await confirmDialog('Clear All Components?', 'This removes every recipe component from this glaze.', 'Clear', true))) return;
      for (const c of ctx.componentsByGlaze[g.id] || []) await Store.remove('glaze_recipe_components', c.id);
      await reload();
    });
  }

  $('gd-results-toggle').onclick = () => { S.showResults = !S.showResults; draw(); };
  if ($('gd-viewall')) $('gd-viewall').onclick = () => { S.viewAll = !S.viewAll; draw(); };
  host.querySelectorAll('[data-feature]').forEach((b) => {
    b.onclick = guard(async () => {
      const f = [...featured()];
      const id = b.dataset.feature;
      let next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      if (next.length > 3) next = next.slice(next.length - 3);
      await saveGlaze({ featured_result_photo_ids_raw: next.length ? next.join(',') : null });
      draw();
    });
  });
  host.querySelectorAll('[data-view]').forEach((b) => {
    b.onclick = () => {
      const photos = resultEntries().map((x) => x.photo).concat(ctx.photos.filter((p) => p.id === b.dataset.view));
      const list = [...new Map(photos.map((p) => [p.id, p])).values()].filter(fullPath);
      const at = Math.max(0, list.findIndex((p) => p.id === b.dataset.view));
      if (list.length) openLightbox(list.map(fullPath), at);
    };
  });
  host.querySelectorAll('[data-rmphoto]').forEach((b) => {
    b.onclick = guard(async () => {
      await Store.remove('photos', b.dataset.rmphoto);
      const f = [...featured()].filter((x) => x !== b.dataset.rmphoto);
      await saveGlaze({ featured_result_photo_ids_raw: f.length ? f.join(',') : null });
      await reload();
    });
  });
  if ($('gd-add-result')) $('gd-add-result').onclick = () => { S.addResult = { image: null }; draw(); };
  if ($('gd-result-cancel')) $('gd-result-cancel').onclick = () => { S.addResult = null; draw(); };
  const pickResult = async (capture) => {
    const f = await Images.pick({ capture });
    if (!f) return;
    try { S.addResult.image = await Images.fromFile(f); draw(); } catch (err) { toast(err.message); }
  };
  if ($('gd-result-lib')) $('gd-result-lib').onclick = () => pickResult(false);
  if ($('gd-result-cam')) $('gd-result-cam').onclick = () => pickResult(true);
  if ($('gd-result-save')) {
    $('gd-result-save').onclick = guard(async () => {
      const rec = Records.photo({ category: 'Finished', glaze_result_id: g.id, notes: $('gd-result-title').value.trim() });
      const paths = await Images.save('photo', rec.id, S.addResult.image);
      rec.image_path = paths.imagePath;
      rec.thumbnail_path = paths.thumbnailPath;
      await Store.save('photos', rec);
      S.addResult = null;
      await reload();
    });
  }

  host.querySelectorAll('[data-tt-open]').forEach((b) => {
    b.onclick = () => { const t = ctx.test_tiles.find((x) => x.id === b.dataset.ttOpen); if (t) openTileDetail(t, ctx, reload, draw); };
  });
  if ($('gd-analytics-toggle')) $('gd-analytics-toggle').onclick = () => { S.showAnalytics = !S.showAnalytics; draw(); };
  host.querySelectorAll('[data-expand]').forEach((b) => { b.onclick = () => { S.expanded = S.expanded === b.dataset.expand ? null : b.dataset.expand; draw(); }; });
  host.querySelectorAll('[data-goto]').forEach((b) => { b.onclick = () => Router.navigate(b.dataset.goto); });
  if ($('gd-notes-edit')) $('gd-notes-edit').onclick = () => { S.editing = true; draw(); $('gd-notes').focus(); };
}

// ---------- Sheets ----------
async function addIngredient() {
  const materials = (await Library.materials()).filter((m) => m.is_enabled !== false);
  const st = { custom: false, material: null, unit: 'g', added: 0 };
  let sheet;
  const materialSections = () => MATERIAL_CATEGORIES.map((cat) => ({
    title: cat,
    items: materials.filter((m) => (m.category || 'Other') === cat).map((m) => ({ label: m.name, selected: st.material === m.name, onSelect: () => { st.material = m.name; paint(); } })),
  })).filter((s) => s.items.length);
  const paint = () => {
    const r = sheet.el.querySelector('#ai-root');
    r.innerHTML = `<div class="field-group">
      <div><span class="field-label">MATERIAL</span>
        <div class="recipe-line">
          ${st.custom ? '<input class="field" id="ai-custom" placeholder="Material name…">'
    : `<button type="button" class="field menu-field" id="ai-mat">${esc(st.material || 'Select material…')} ${icon('chevronDown', 12)}</button>`}
          <button type="button" class="link-btn" id="ai-mode">${st.custom ? 'List' : 'Custom'}</button>
        </div></div>
      <div class="field-row">
        <div><label class="field-label" for="ai-amt">AMOUNT</label><input class="field" id="ai-amt" inputmode="decimal" placeholder="0"></div>
        <div><label class="field-label" for="ai-unit">UNIT</label>${selectField('ai-unit', RECIPE_UNITS, st.unit)}</div>
      </div>
      <button type="button" class="btn btn-primary" id="ai-add" disabled>Add Ingredient</button>
      ${st.added ? `<div class="caption">${st.added} ingredient${st.added === 1 ? '' : 's'} added.</div>` : ''}
    </div>`;
    const name = () => (st.custom ? (r.querySelector('#ai-custom').value || '').trim() : st.material || '');
    const amt = r.querySelector('#ai-amt');
    const add = r.querySelector('#ai-add');
    const sync = () => { add.disabled = !name() || !(parseFloat(amt.value) > 0); };
    amt.oninput = sync;
    const custom = r.querySelector('#ai-custom');
    if (custom) custom.oninput = sync;
    r.querySelector('#ai-unit').onchange = (e) => { st.unit = e.target.value; };
    r.querySelector('#ai-mode').onclick = () => { st.custom = !st.custom; st.material = null; paint(); };
    const mat = r.querySelector('#ai-mat');
    if (mat) {
      mat.onclick = () => {
        const sections = materialSections();
        if (!sections.length) { toast('No enabled materials. Turn some on in Settings › Glaze Components, or use Custom.'); return; }
        openMenu(mat, sections, { align: 'left' });
      };
    }
    add.onclick = async () => {
      const n = name();
      const a = parseFloat(amt.value);
      if (!n || !(a > 0)) return;
      add.disabled = true;
      try {
        const comps = (await Store.list('glaze_recipe_components')).filter((c) => c.glaze_id === g.id);
        const seq = comps.reduce((m, c) => Math.max(m, c.sequence || 0), -1) + 1;
        await Store.save('glaze_recipe_components', Records.recipeComponent({ glaze_id: g.id, material_name: n, amount: a, unit: st.unit, sequence: seq }));
        if (!materials.some((m) => (m.name || '').toLowerCase() === n.toLowerCase())) {
          const created = Records.componentMaterial({ name: n, category: 'Other', sort_order: materials.filter((m) => !m.virtual).reduce((m, x) => Math.max(m, x.sort_order || 0), DEFAULT_MATERIALS.length) + 1 });
          await Store.save('glaze_component_materials', created);
          materials.push(created);
        }
        st.added++;
        st.material = null;
        paint();
      } catch (err) {
        toast(`Could not add ingredient: ${err.message}`, 5000);
        add.disabled = false;
      }
    };
    sync();
  };
  sheet = openSheet({
    title: 'Add Ingredient', confirmLabel: 'Done', body: '<div id="ai-root"></div>',
    onCancel: () => { if (st.added) reload(); },
    onConfirm: async () => { S.showRecipe = true; await reload(); return true; },
  });
  paint();
}

/** "Glaze Photo" sheet: upload, reuse a result photo, or point at one of the pieces it was used on. */
function photoSheet() {
  const results = resultEntries();
  const seen = new Set();
  const projects = (ctx.appsByGlaze[g.id] || []).map((a) => ctx.projectsById[a.project_id])
    .filter((p) => p && !seen.has(p.id) && seen.add(p.id))
    .sort(byNewest('created_at'))
    .map((p) => ({ p, ph: displayPhoto(p, ctx.photosByProject[p.id]) })).filter((x) => x.ph);
  const hasCustom = g.display_image_path || g.display_thumbnail_path || g.display_photo_project_id;
  openSheet({
    title: 'Glaze Photo', size: 'large', cancelLabel: 'Close',
    body: `
      <div class="section"><div class="section-title">Add Photo</div>
        <div class="photo-buttons"><button type="button" class="photo-btn" id="gp-lib">${icon('photo', 16)}<span>Library</span></button><button type="button" class="photo-btn" id="gp-cam">${icon('camera', 16)}<span>Camera</span></button></div></div>
      ${results.length ? `<div class="section"><div class="section-title">Select from Results</div><div class="gp-grid">${results.map((x) => `<button type="button" class="gp-tile" data-result="${x.photo.id}">${Images.tag(photoPath(x.photo))}</button>`).join('')}</div></div>` : ''}
      ${projects.length ? `<div class="section"><div class="section-title">Or Select from Projects</div><div class="gp-grid">${projects.map((x) => `<button type="button" class="gp-tile ${g.display_photo_project_id === x.p.id ? 'is-on' : ''}" data-project="${x.p.id}" title="${esc(x.p.name)}">${Images.tag(photoPath(x.ph))}</button>`).join('')}</div></div>` : ''}
      ${hasCustom ? '<button type="button" class="link-btn link-btn--danger" id="gp-remove">Remove Photo</button>' : ''}`,
    onMount(el, sheet) {
      Images.hydrate(el);
      const apply = async (patch, failMsg) => {
        try { await saveGlaze(patch); sheet.close(); await reload(); } catch (err) { toast(`${failMsg}: ${err.message}`, 5000); }
      };
      const upload = async (capture) => {
        const f = await Images.pick({ capture });
        if (!f) return;
        try {
          const image = await Images.fromFile(f);
          const paths = await Images.save('glaze', g.id, image);
          await apply({ display_image_path: paths.imagePath, display_thumbnail_path: paths.thumbnailPath, display_photo_project_id: null }, 'Could not save photo');
        } catch (err) { toast(err.message); }
      };
      el.querySelector('#gp-lib').onclick = () => upload(false);
      el.querySelector('#gp-cam').onclick = () => upload(true);
      el.querySelectorAll('[data-result]').forEach((b) => {
        b.onclick = () => {
          const ph = ctx.photos.find((p) => p.id === b.dataset.result);
          if (ph) apply({ display_image_path: ph.image_path, display_thumbnail_path: ph.thumbnail_path, display_photo_project_id: null }, 'Could not use that photo');
        };
      });
      el.querySelectorAll('[data-project]').forEach((b) => {
        b.onclick = () => apply({ display_image_path: null, display_thumbnail_path: null, display_photo_project_id: b.dataset.project }, 'Could not use that photo');
      });
      const rm = el.querySelector('#gp-remove');
      if (rm) rm.onclick = () => apply({ display_image_path: null, display_thumbnail_path: null, display_photo_project_id: null }, 'Could not remove photo');
    },
  });
}

export const GlazeDetailView = {
  async render(id) {
    host = mount('glaze-detail');
    host.innerHTML = loadingHtml();
    try {
      ctx = await glazeContext();
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render(id);
      return;
    }
    g = ctx.glazesById[id];
    if (!g) {
      host.innerHTML = emptyHtml({ icon: 'photo', title: 'Glaze not found', text: 'It may have been deleted.', action: '<button type="button" class="btn btn-primary btn-sm" data-act="home">Back to Glazes</button>' });
      host.querySelector('[data-act="home"]').onclick = () => Router.navigate('#glazes');
      return;
    }
    if (!S || S.id !== id) S = { id, editing: false, showRecipe: false, showResults: true, showAnalytics: false, viewAll: false, unit: 'g', expanded: null, addResult: null };
    draw();
  },
  cleanup() { closeMenu(); host = null; },
};
