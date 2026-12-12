// Glaze Library: Individual glazes, Combinations and Test Tiles tabs.
// The Test Tiles tab is a read-only list until the test-tile screens are ported.
import { esc } from '../core/dom.js?v=fd020b9f24';
import { Pack } from '../core/money.js?v=fd020b9f24';
import { openTileImport, canImportTiles } from './test-tile-import.js?v=fd020b9f24';
import { Store } from '../core/store.js?v=fd020b9f24';
import { bindQuickRename } from '../ui/quick-rename.js?v=fd020b9f24';
import { cascadeGlazeRename } from '../data/rename-cascade.js?v=fd020b9f24';
import { duplicateGlaze } from './piece-actions.js?v=fd020b9f24';
import { layoutPref, layoutIcon, layoutFix, layoutChoices } from '../ui/layout-pref.js?v=fd020b9f24';
import { Router } from '../core/router.js?v=fd020b9f24';
import { Images } from '../core/images.js?v=fd020b9f24';
import { CONES } from '../data/constants.js?v=fd020b9f24';
import { Records } from '../data/records.js?v=fd020b9f24';
import {
  glazeContext, glazeImage, glazeTags, combinations, comboImage, applicationSummary, displayPhoto, projectStage,
  tileTitle, photoPath, tilePhotos, glazeThumbCached,
} from '../data/derive.js?v=fd020b9f24';
import { matThumb } from '../ui/mat-chips.js?v=fd020b9f24';
import { icon } from '../ui/icons.js?v=fd020b9f24';
import { methodPrefix } from '../ui/method-icons.js?v=fd020b9f24';
import { openMenu, closeMenu, openSheet, alertDialog, confirmDialog, toast } from '../ui/overlay.js?v=fd020b9f24';
import { excelButton, openExcelMenu } from '../ui/excel-ui.js?v=fd020b9f24';
import { createMultiSelect } from '../ui/multi-select.js?v=fd020b9f24';
import { toggle } from '../ui/controls.js?v=fd020b9f24';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js?v=fd020b9f24';
import { LibrarySheets } from './library-sheets.js?v=fd020b9f24';
import { thumbImgs, albumHover, bindAlbumThumbs, albumPaths } from '../ui/album.js?v=fd020b9f24';
import {
  startTileSelect, endTileSelect, TileState, TILE_SORTS, tileLayout, setTileLayout, tileFilterCount, tileChipsHtml, tileListHtml, bindTileList, openTileFilter, addTile,
} from './test-tiles.js?v=fd020b9f24';

const HIDDEN_KEY = 'pp_hidden_combo_ids';
const state = { tab: 'individual', search: '', filters: {}, sort: { individual: 'name', combinations: 'default' } };
const GLAZE_SORTS = [
  { v: 'name', l: 'Name (A–Z)' },
  { v: 'name-desc', l: 'Name (Z–A)' },
  { v: 'brand', l: 'Brand (A–Z)' },
  { v: 'cone', l: 'Firing temperature: low to high' },
  { v: 'used', l: 'Most used' },
  { v: 'price-asc', l: 'Price: low to high' },
  { v: 'price-desc', l: 'Price: high to low' },
];
const COMBO_SORTS = [
  { v: 'default', l: 'Default order' },
  { v: 'used', l: 'Most used' },
  { v: 'name', l: 'Name (A–Z)' },
  { v: 'name-desc', l: 'Name (Z–A)' },
];
const sortsOf = () => (state.tab === 'tiles' ? TILE_SORTS : state.tab === 'combinations' ? COMBO_SORTS : GLAZE_SORTS);
const sortOf = () => (state.tab === 'tiles' ? TileState.sort : state.sort[state.tab]);
const setSort = (v) => { if (state.tab === 'tiles') TileState.sort = v; else state.sort[state.tab] = v; };
const sortIsDefault = () => sortOf() === sortsOf()[0].v;
const cmpText = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { sensitivity: 'base' });
/** Giá mỗi gram (ml tính như g; L như kg); null khi chưa có giá, các men này xếp cuối. */
function glazePricePerG(g) {
  const per = Number(g.cost_per_unit);
  if (!(per > 0)) return null;
  return per / ({ kg: 1000, L: 1000, lb: 453.59237 }[g.cost_unit || 'kg'] || 1);
}
const coneRank = (g) => { const i = CONES.indexOf(g.cone_temp); return i < 0 ? 1e6 : i; };
function sortGlazes(list) {
  const uses = (g) => (ctx.appsByGlaze[g.id] || []).length;
  const price = (dir) => (a, b) => {
    const pa = glazePricePerG(a); const pb = glazePricePerG(b);
    if (pa == null || pb == null) return (pa == null) - (pb == null) || cmpText(a.name, b.name);
    return (pa - pb) * dir || cmpText(a.name, b.name);
  };
  const cmp = {
    name: (a, b) => cmpText(a.name, b.name),
    'name-desc': (a, b) => cmpText(b.name, a.name),
    brand: (a, b) => (!a.brand - !b.brand) || cmpText(a.brand, b.brand) || cmpText(a.name, b.name),
    cone: (a, b) => (!a.cone_temp - !b.cone_temp) || (coneRank(a) - coneRank(b)) || cmpText(a.name, b.name),
    used: (a, b) => uses(b) - uses(a) || cmpText(a.name, b.name),
    'price-asc': price(1),
    'price-desc': price(-1),
  }[state.sort.individual] || ((a, b) => cmpText(a.name, b.name));
  return [...list].sort(cmp);
}
function sortCombos(list) {
  const key = (c) => c.name || c.names.join(' + ');
  const used = (c) => c.projects.length + c.tiles.length + (c.items?.length || 0);
  const cmp = { used: (a, b) => used(b) - used(a) || cmpText(key(a), key(b)), name: (a, b) => cmpText(key(a), key(b)), 'name-desc': (a, b) => cmpText(key(b), key(a)) }[state.sort.combinations];
  return cmp ? [...list].sort(cmp) : list;
}
let host = null;
let ctx = null;

const hiddenCombos = () => {
  try { const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); }
};
const setHiddenCombos = (set) => {
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set])); } catch { /* storage unavailable */ }
};
const has = (v, q) => (v || '').toLowerCase().includes(q);
const uniq = (list) => [...new Set(list.filter(Boolean))].sort();

// ---------- Filtering ----------
function activeCount() {
  const f = state.filters;
  return ['brand', 'cone', 'firingRange', 'clayBody', 'tag'].filter((k) => f[k]).length + (f.foodSafe ? 1 : 0);
}

function filteredGlazes() {
  const q = state.search.trim().toLowerCase();
  const f = state.filters;
  return sortGlazes(ctx.glazes).filter((g) => {
    if (q && ![g.name, g.brand, g.firing_range, ...glazeTags(g)].some((v) => has(v, q))) return false;
    if (f.brand && g.brand !== f.brand) return false;
    if (f.firingRange && g.firing_range !== f.firingRange) return false;
    if (f.cone && g.cone_temp !== f.cone) return false;
    if (f.foodSafe && !g.is_food_safe) return false;
    if (f.tag && !glazeTags(g).includes(f.tag)) return false;
    if (f.clayBody) {
      const hit = (ctx.appsByGlaze[g.id] || []).some((a) => ctx.projectsById[a.project_id]?.clay_body === f.clayBody
        || ctx.collectionsById[a.collection_id]?.clay_body === f.clayBody);
      if (!hit) return false;
    }
    return true;
  });
}

function filteredCombos() {
  const hidden = hiddenCombos();
  const q = state.search.trim().toLowerCase();
  const brand = (state.filters.brand || '').toLowerCase();
  const all = combinations(ctx);
  const visible = all.filter((c) => !hidden.has(c.key));
  const list = sortCombos(visible).filter((c) => {
    if (q) {
      const hay = [...c.names, ...c.projects.map((p) => p.name), ...c.collections.map((x) => x.name), ...c.tiles.map(tileTitle), c.name];
      if (!hay.some((h) => has(h, q))) return false;
    }
    if (brand) {
      const glazes = c.names.map((n) => ctx.glazes.find((g) => g.name === n)).filter(Boolean);
      if (!glazes.some((g) => has(g.brand, brand))) return false;
    }
    return true;
  });
  return { list, hiddenCount: all.length - visible.length };
}

// ---------- Markup ----------
function filterChips() {
  if (state.tab === 'tiles') return tileChipsHtml();
  const f = state.filters;
  const chips = [];
  if (f.brand) chips.push([`Brand: ${f.brand}`, 'brand']);
  if (f.cone) chips.push([`Cone: ${f.cone}`, 'cone']);
  if (f.firingRange) chips.push([`Firing: ${f.firingRange}`, 'firingRange']);
  if (f.foodSafe) chips.push(['Food Safe', 'foodSafe']);
  if (f.clayBody) chips.push([`Clay: ${f.clayBody}`, 'clayBody']);
  if (f.tag) chips.push([`Tag: ${f.tag}`, 'tag']);
  if (!chips.length) return '';
  return `<div class="fchips">${chips.map(([l, k]) => `<span class="fchip">${esc(l)}<button type="button" data-rmf="${k}" aria-label="Remove ${esc(l)}">${icon('close', 10)}</button></span>`).join('')}<button type="button" class="fchip-clear" data-clearf>Clear all</button></div>`;
}

const gzLayout = layoutPref('pp_glaze_layout');
/** Kiểu xem của tab đang mở: Test Tiles có kiểu riêng, hai tab kia dùng chung. */
const curLayout = () => layoutFix(state.tab === 'tiles' ? tileLayout() : gzLayout.get());

// Chọn nhiều men (kéo khung hoặc nút tick): xóa và xuất Excel. Test tile có bộ riêng trong test-tiles.js.
const glazeSelect = createMultiSelect({
  cardSel: '.pj-card[data-glaze]', idOf: (c) => c.dataset.glaze, noun: 'glaze', exportKey: 'glazes',
  deleteMessage: 'Each glaze is removed from the pieces that use it, together with its recipe and photos. This cannot be undone.',
  onDelete: async (ids, bump) => {
    for (const id of ids) { const g = ctx.glazesById[id]; if (!g) continue; await deleteGlazeRecord(g, ctx); bump(); }
  },
  onChange: () => GlazesView.render(),
});

// Chọn nhiều combination: chỉ có "Hide selected" (combination không có Delete, nút X trên thẻ cũng chỉ ẩn).
const comboSelect = createMultiSelect({
  cardSel: '.pj-card[data-combo]', idOf: (c) => c.dataset.combo, noun: 'combination',
  extraItems: (ids) => [{ label: 'Hide selected', onSelect: async () => {
    if (!ids.length) return;
    if (!(await confirmDialog(`Hide ${ids.length} combination${ids.length === 1 ? '' : 's'}?`, 'They will be hidden from the list. You can show all hidden combinations with the button at the bottom.', 'Hide', false))) return;
    const h = hiddenCombos();
    ids.forEach((k) => h.add(k));
    setHiddenCombos(h);
    comboSelect.end();
    drawList();
  } }],
  onChange: () => drawList(),
});

function glazeCard(g) {
  const uses = (ctx.appsByGlaze[g.id] || []).length;
  const matches = ctx.studios.some((k) => k.firing_cone_temp === g.cone_temp);
  const tags = glazeTags(g);
  const sub = [g.brand, g.firing_range].filter(Boolean).join(' · ');
  return `<div class="pj-card" data-glaze="${esc(g.id)}" role="link" tabindex="0">
    <span class="pj-thumb">${icon('photo', 20)}${thumbImgs(glazeImage(g, ctx, gzLayout.get() !== 'list' ? 'full' : 'thumb'), albumHover('glaze', g, ctx.photos, gzLayout.get() !== 'list'))}</span>
    <span class="pj-main">
      <span class="pj-name">${esc(g.name || 'Unnamed Glaze')}</span>
      ${sub ? `<span class="pj-sub">${esc(sub)}</span>` : ''}
      <span class="pj-badges">
        ${g.is_food_safe ? `<span class="badge badge--sage">${icon('check', 11)}Food Safe</span>` : ''}
        ${matches ? `<span class="badge badge--cobalt">${icon('house', 11)}Matches Studio</span>` : ''}
        ${Pack.glazeUnitPrice(g) ? `<span class="badge badge--price">${esc(Pack.glazeUnitText(g, 50))}</span>` : ''}
        <span class="badge badge--muted">${uses} use${uses === 1 ? '' : 's'}</span>
      </span>
      ${tags.length ? `<span class="tags tags--inline">${tags.slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${tags.length > 3 ? `<span class="tag">+${tags.length - 3}</span>` : ''}</span>` : ''}
    </span>
    <button type="button" class="icon-link muted" data-more="${esc(g.id)}" aria-label="More options for ${esc(g.name || 'glaze')}">${icon('dotsRing', 22)}</button>
  </div>`;
}

function comboCard(c) {
  const path = comboImage(c, ctx, gzLayout.get() !== 'list' ? 'full' : 'thumb');
  const chain = c.names.join(' → ');
  const counts = c.projects.length || !c.tiles.length ? [`${c.projects.length} project${c.projects.length === 1 ? '' : 's'}`] : [];
  if (c.tiles.length) counts.push(`${c.tiles.length} test tile${c.tiles.length === 1 ? '' : 's'}`);
  if (c.items.length) counts.push(`${c.items.length} item${c.items.length === 1 ? '' : 's'} from ${c.collections.length} collection${c.collections.length === 1 ? '' : 's'}`);
  return `<div class="pj-card" data-combo="${esc(c.key)}" role="button" tabindex="0">
    <span class="pj-thumb" ${gzLayout.get() !== 'list' ? '' : 'style="width:60px;height:60px"'}>${icon('stack', 20)}${path ? Images.tag(path) : ''}</span>
    <span class="pj-main">
      ${c.name ? `<span class="pj-name">${esc(c.name)}</span><span class="pj-sub">${esc(chain)}</span>` : `<span class="pj-name pj-name--wrap">${esc(chain)}</span>`}
      ${c.persisted?.is_imported ? `<span class="pj-badges"><span class="badge badge--terracotta">${icon('people', 11)}Shared</span></span>` : ''}
      <span class="pj-sub">${esc(counts.join(' · '))}</span>
      <span class="tags tags--inline">${c.names.map((n, i) => `<span class="tag"><span class="tag-num">#${i + 1}</span> ${esc(n)}</span>`).join('')}</span>
    </span>
    <button type="button" class="icon-link muted" data-hide="${esc(c.key)}" aria-label="Hide combination">${icon('close', 14)}</button>
  </div>`;
}

// ---------- Drawing ----------
function draw() {
  const placeholder = { individual: 'Search glazes...', combinations: 'Search combinations...', tiles: 'Search test tiles...' }[state.tab];
  const n = state.tab === 'tiles' ? tileFilterCount() : activeCount();
  const tab = (v, l) => `<button type="button" role="tab" class="tab ${state.tab === v ? 'is-on' : ''}" data-tab="${v}" aria-selected="${state.tab === v}">${l}</button>`;
  host.innerHTML = `
    <div class="page-header"><h1 class="page-title">Glaze Library</h1>
      <span class="head-actions">${state.tab === 'combinations' ? '' : excelButton('gz-xl')}<button type="button" class="icon-btn" id="gz-layout" aria-label="Change view" aria-haspopup="menu">${icon(layoutIcon(curLayout()), 17)}</button>
      <button type="button" class="gz-add-btn" id="gz-add" aria-label="Add" aria-haspopup="menu">${icon('plus', 18)}</button></span></div>
    <div class="search-row"><div class="search search--2">${icon('search', 16)}
      <input type="text" id="gz-q" placeholder="${placeholder}" value="${esc(state.search)}" aria-label="Search">
      <button type="button" class="search-clear" id="gz-q-clear" aria-label="Clear search" ${state.search ? '' : 'hidden'}>${icon('xCircle', 16)}</button>
      <button type="button" class="filter-btn filter-btn--2 ${n ? 'is-active' : ''}" id="gz-filter" aria-label="Filters" title="Filters">${icon('filter', 18)}</button>
      <button type="button" class="filter-btn ${sortIsDefault() ? '' : 'is-active'}" id="gz-sort" aria-label="Sort: ${esc(sortsOf().find((s) => s.v === sortOf())?.l || '')}" title="Sort">${icon('list', 18)}</button>
    </div></div>
    ${filterChips()}
    <div class="tabs" role="tablist">${tab('individual', 'Individual')}${tab('combinations', 'Combinations')}${tab('tiles', 'Test Tiles')}</div>
    <div id="gz-list"></div>`;
  drawList();
  bind();
}

function drawList() {
  const box = host.querySelector('#gz-list');
  const q = state.search.trim();
  if (state.tab === 'individual') {
    const list = filteredGlazes();
    box.innerHTML = list.length
      ? `<div class="pj-grid ${gzLayout.get() !== 'list' ? 'pj-grid--big' : ''} ${gzLayout.get() === 'feed' ? 'pj-grid--feed' : ''}">${list.map(glazeCard).join('')}</div>`
      : emptyHtml(q || activeCount()
        ? { icon: 'search', title: 'No matching glazes', text: 'Try a different search or clear the filters.' }
        : { icon: 'photo', title: 'No glazes yet', text: 'Tap + to add your first glaze' });
  } else if (state.tab === 'combinations') {
    const { list, hiddenCount } = filteredCombos();
    box.innerHTML = (list.length
      ? `<div class="pj-grid ${gzLayout.get() !== 'list' ? 'pj-grid--big' : ''} ${gzLayout.get() === 'feed' ? 'pj-grid--feed' : ''}">${list.map(comboCard).join('')}</div>`
      : emptyHtml({ icon: 'stack', title: 'No combinations yet', text: 'Combinations appear here when projects, collections or test tiles have two or more glazes applied' }))
      + (hiddenCount ? `<button type="button" class="link-btn link-btn--medium" id="gz-unhide">Show ${hiddenCount} hidden combination${hiddenCount === 1 ? '' : 's'}</button>` : '');
  } else {
    box.innerHTML = tileListHtml(ctx, state.search);
    Images.hydrate(box);
    bindTileList(box, ctx, { redraw: drawList, reload: () => GlazesView.render() });
    return;
  }
  Images.hydrate(box);
  bindList(box);
  if (state.tab === 'individual') glazeSelect.bind(box);
  else comboSelect.bind(box);
}

function bind() {
  const input = host.querySelector('#gz-q');
  const clear = host.querySelector('#gz-q-clear');
  input.oninput = () => { state.search = input.value; clear.hidden = !input.value; drawList(); };
  clear.onclick = () => { state.search = ''; input.value = ''; clear.hidden = true; drawList(); input.focus(); };
  const sortBtn = host.querySelector('#gz-sort');
  sortBtn.onclick = () => openMenu(sortBtn, [{ title: 'Sort by', items: sortsOf().map((s) => ({ label: s.l, selected: sortOf() === s.v, onSelect: () => { setSort(s.v); draw(); } })) }]);
  host.querySelector('#gz-filter').onclick = () => (state.tab === 'tiles' ? openTileFilter(ctx, draw) : filterSheet());
  host.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { glazeSelect.end(); comboSelect.end(); endTileSelect(); state.tab = b.dataset.tab; draw(); }; });
  const filters = () => (state.tab === 'tiles' ? TileState.filters : state.filters);
  host.querySelectorAll('[data-rmf]').forEach((b) => { b.onclick = () => { delete filters()[b.dataset.rmf]; draw(); }; });
  const all = host.querySelector('[data-clearf]');
  if (all) all.onclick = () => { if (state.tab === 'tiles') TileState.filters = {}; else state.filters = {}; draw(); };
  const add = host.querySelector('#gz-add');
  const xl = host.querySelector('#gz-xl');
  if (xl) xl.onclick = (e) => { e.stopPropagation(); openExcelMenu(xl, state.tab === 'tiles' ? 'tiles' : 'glazes', () => GlazesView.render()); };
  const layout = host.querySelector('#gz-layout');
  if (layout) {
    layout.onclick = () => openMenu(layout, [{ items: layoutChoices().map((v) => ({
      label: { cards: 'Cards', feed: 'Large', list: 'List' }[v], selected: curLayout() === v, onSelect: () => { if (state.tab === 'tiles') setTileLayout(v); else gzLayout.set(v); draw(); },
    })) }]);
  }
  add.onclick = () => openMenu(add, [{ items: [
    { label: 'Log Test Tile', icon: 'grid', onSelect: () => addTile(ctx, () => GlazesView.render()) },
    { label: 'Log Individual Glaze', icon: 'flask', onSelect: async () => { if (await LibrarySheets.newGlaze()) GlazesView.render(); } },
  ] }, { items: [
    { label: 'Select Multiple', icon: 'check', onSelect: () => (state.tab === 'tiles' ? startTileSelect() : state.tab === 'combinations' ? comboSelect.start() : glazeSelect.start()) },
  ] }, ...(canImportTiles(ctx) ? [{ items: [
    { label: 'Import Test Tiles', icon: 'download', onSelect: () => { glazeSelect.end(); comboSelect.end(); state.tab = 'tiles'; openTileImport(ctx, () => GlazesView.render()); } },
  ] }] : [])]);
}

function bindList(box) {
  // Bấm ảnh trên thẻ men mở album (2026-12-03); men chưa có album thì xem ảnh đang hiện trên thẻ.
  bindAlbumThumbs(box, (card) => {
    const g = card.dataset.glaze && ctx.glazesById[card.dataset.glaze];
    if (!g) return [];
    const a = albumPaths('glaze', g, ctx.photos);
    return a.length ? a : [glazeImage(g, ctx, 'full')];
  });
  bindQuickRename(box, {
    sel: '.pj-card[data-glaze] .pj-name',
    current: (el) => ctx.glazesById[el.closest('.pj-card').dataset.glaze]?.name || '',
    save: async (el, v) => {
      const g = ctx.glazesById[el.closest('.pj-card').dataset.glaze];
      const old = g.name;
      await Store.save('glazes', { ...Store.editable(g), name: v });
      g.name = v;
      // Test tile lưu tên men trong lớp; combination nhận diện theo tên men: đổi theo để không mồ côi.
      try {
        await cascadeGlazeRename(g.id, old, v);
      } catch (err) { toast(`Renamed the glaze, but could not update some links: ${err.message}`, 6000); }
      setTimeout(() => GlazesView.render(), 250);
      return v;
    },
  });
  // Combination: tên riêng (custom_name); để trống thì thẻ hiện chuỗi men.
  bindQuickRename(box, {
    sel: '.pj-card[data-combo] .pj-name', allowEmpty: true,
    current: (el) => combinations(ctx).find((x) => x.key === el.closest('.pj-card').dataset.combo)?.name || '',
    save: async (el, v) => {
      const c = combinations(ctx).find((x) => x.key === el.closest('.pj-card').dataset.combo);
      if (!c) return null;
      const base = c.persisted ? Store.editable(c.persisted) : Records.persistedCombo({ glaze_names_raw: c.key });
      await Store.save('persisted_glaze_combos', { ...base, custom_name: v });
      setTimeout(() => GlazesView.render(), 250);
      return null;
    },
  });
  box.querySelectorAll('[data-glaze]').forEach((card) => {
    // Bấm thẻ mở popup Edit Glaze (giống Clay); trang đầy đủ mở bằng nút trong popup hoặc menu "Open".
    const open = async () => { if (await LibrarySheets.editGlaze(ctx.glazesById[card.dataset.glaze])) GlazesView.render(); };
    card.onclick = (e) => { if (!e.target.closest('[data-more]')) open(); };
    card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
  });
  box.querySelectorAll('[data-more]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      const g = ctx.glazesById[b.dataset.more];
      openMenu(b, [{ items: [
        { label: 'Edit', onSelect: async () => { if (await LibrarySheets.editGlaze(g)) GlazesView.render(); } },
        { label: 'Open', onSelect: () => Router.navigate(`#glaze/${g.id}`) },
        { label: 'Duplicate', onSelect: async () => { try { await duplicateGlaze(g); toast('Glaze duplicated'); GlazesView.render(); } catch (e) { toast(`Could not duplicate: ${e.message}`, 5000); } } },
        { label: 'Delete', destructive: true, onSelect: () => deleteGlaze(g) },
      ] }]);
    };
  });
  box.querySelectorAll('[data-combo]').forEach((card) => {
    const open = () => {
      const c = combinations(ctx).find((x) => x.key === card.dataset.combo);
      if (c) openCombination(c);
    };
    card.onclick = (e) => { if (!e.target.closest('[data-hide]')) open(); };
    card.onkeydown = (e) => { if (e.key === 'Enter') open(); };
  });
  box.querySelectorAll('[data-hide]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      alertDialog({
        title: 'Hide Combination?',
        message: 'This combination will be hidden from the list. You can show all hidden combinations with the button at the bottom.',
        buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Hide', role: 'default', onClick: () => {
          const h = hiddenCombos();
          h.add(b.dataset.hide);
          setHiddenCombos(h);
          drawList();
        } }],
      });
    };
  });
  const un = box.querySelector('#gz-unhide');
  if (un) un.onclick = () => { setHiddenCombos(new Set()); drawList(); };
}

// ---------- Actions ----------
function deleteGlaze(g) {
  const uses = (ctx.appsByGlaze[g.id] || []).length;
  const name = g.name || 'Unnamed Glaze';
  alertDialog({
    title: 'Delete Glaze?',
    message: uses
      ? `Are you sure? "${name}" is currently used in ${uses} project${uses === 1 ? '' : 's'}. Deleting it will remove it from all projects and combinations. This cannot be undone.`
      : `Are you sure you want to delete "${name}"? This cannot be undone.`,
    buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
      try {
        await deleteGlazeRecord(g, ctx);
        toast('Glaze deleted');
        GlazesView.render();
      } catch (e) { toast(`Could not delete: ${e.message}`, 5000); }
    } }],
  });
}

/** Detach a glaze from its applications, drop its recipe rows, then delete it. Shared with the detail screen. */
async function deleteGlazeRecord(g, context) {
  for (const a of context.appsByGlaze[g.id] || []) await Store.save('glaze_applications', { ...Store.editable(a), glaze_id: null });
  for (const c of context.componentsByGlaze[g.id] || []) await Store.remove('glaze_recipe_components', c.id);
  for (const ph of (context.photos || []).filter((x) => x.glaze_id === g.id)) await Store.remove('photos', ph.id); // ảnh album
  await Store.remove('glazes', g.id);
}

function filterSheet() {
  const f = { ...state.filters };
  const brands = uniq(ctx.glazes.map((g) => g.brand));
  const ranges = uniq(ctx.glazes.map((g) => g.firing_range));
  const clays = uniq([...ctx.projects, ...ctx.collections].map((r) => r.clay_body));
  const tags = uniq(ctx.glazes.flatMap(glazeTags));
  const sel = (id, label, key, opts) => `<div class="row"><label class="row-label" for="${id}">${label}</label><span class="row-value">
    <select class="select-inline" id="${id}" data-key="${key}"><option value="">Any</option>${opts.map((o) => `<option ${f[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></span></div>`;
  openSheet({
    title: 'Filter Glazes', confirmLabel: 'Apply', confirmDiscard: false,
    body: `<div class="group">
        ${sel('gf-brand', 'Brand', 'brand', brands)}${sel('gf-cone', 'Cone', 'cone', CONES)}${sel('gf-range', 'Firing Range', 'firingRange', ranges)}
        ${sel('gf-clay', 'Clay Body', 'clayBody', clays)}${sel('gf-tag', 'Tag', 'tag', tags)}
        <div class="row"><span class="grow">Food Safe Only</span>${toggle('gf-food', !!f.foodSafe)}</div>
      </div>
      <div class="section"><button type="button" class="link-btn link-btn--danger" id="gf-reset">Reset All</button></div>`,
    onMount(el) {
      el.querySelectorAll('select[data-key]').forEach((s) => { s.onchange = () => { f[s.dataset.key] = s.value || undefined; }; });
      el.querySelector('#gf-food').onchange = (e) => { f.foodSafe = e.target.checked || undefined; };
      el.querySelector('#gf-reset').onclick = () => {
        Object.keys(f).forEach((k) => delete f[k]);
        el.querySelectorAll('select').forEach((s) => { s.value = ''; });
        el.querySelector('#gf-food').checked = false;
      };
    },
    onConfirm() {
      Object.keys(f).forEach((k) => { if (!f[k]) delete f[k]; });
      state.filters = f;
      draw();
      return true;
    },
  });
}

/** Combination Details sheet: read-only lists plus a custom name. */
function openCombination(c) {
  const path = comboImage(c, ctx, gzLayout.get() !== 'list' ? 'full' : 'thumb');
  const latestStage = (rows) => projectStage(rows) || '';
  const projRows = c.projects.map((p) => {
    const ph = photoPath(displayPhoto(p, ctx.photosByProject[p.id]));
    const apps = [...(ctx.appsByProject[p.id] || [])].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
    const stage = latestStage(ctx.stagesByProject[p.id]);
    return `<button type="button" class="row cb-col" data-project="${esc(p.id)}">
      <span class="pj-thumb" style="width:48px;height:48px">${icon('cup', 16)}${ph ? Images.tag(ph) : ''}</span>
      <span class="grow" style="text-align:left"><strong>${esc(p.name || 'Untitled')}</strong>
        <span class="caption">${esc([p.clay_body, p.cone_temp].filter(Boolean).join(' · '))}</span>
        <span class="caption">${apps.map((a) => `#${a.sequence} ${methodPrefix(a.method || 'Dip')}${esc(applicationSummary(a))}`).join('<br>')}</span></span>
      ${stage ? `<span class="badge">${esc(stage)}</span>` : ''}</button>`;
  }).join('');
  const colRows = c.collections.map((col) => {
    const n = c.items.filter((i) => i.collection_id === col.id).length;
    const colPh = photoPath(displayPhoto(col, ctx.photosByCollection[col.id]));
    return `<button type="button" class="row cb-col" data-collection="${esc(col.id)}">
      <span class="pj-thumb" style="width:48px;height:48px">${icon('stack', 16)}${colPh ? Images.tag(colPh) : ''}</span>
      <span class="grow" style="text-align:left"><strong>${esc(col.name || 'Untitled Collection')}</strong>
        <span class="caption">${esc(col.clay_body || '')}</span><span class="caption">${n} of ${col.quantity} items</span></span></button>`;
  }).join('');
  const tileRows = c.tiles.map((t) => `<div class="row"><span class="pj-thumb" style="width:48px;height:48px">${icon('grid', 16)}${photoPath(tilePhotos(t, ctx)[0]) ? Images.tag(photoPath(tilePhotos(t, ctx)[0])) : ''}</span><span class="grow"><strong>${esc(tileTitle(t))}</strong></span></div>`).join('');
  openSheet({
    title: 'Combination Details', confirmLabel: 'Done', cancelLabel: 'Close', size: 'large',
    body: `
      <div class="pd-hero pd-hero--small">${icon('stack', 36)}${path ? Images.tag(path) : ''}</div>
      <div class="section"><label class="section-title" for="gc-name">Combination Name</label>
        <div class="group"><div class="row"><input class="row-input left" id="gc-name" placeholder="Name this combination…" value="${esc(c.name)}"></div></div></div>
      ${c.persisted?.is_imported ? `<div class="badge badge--terracotta">${icon('people', 11)}Shared with you</div>` : ''}
      <div class="section"><div class="section-title">Glaze Layers (in order)</div>
        <div class="tags tags--inline">${c.names.map((n, i) => { const g = ctx.glazes.find((x) => x.name === n); return `<span class="tag">${g ? matThumb(glazeThumbCached(g, ctx), 'glaze', false) : ''}<span class="tag-num">#${i + 1}</span> ${esc(n)}</span>`; }).join('')}</div></div>
      ${c.projects.length ? `<div class="section"><div class="section-title">Projects (${c.projects.length})</div><div class="group">${projRows}</div></div>` : ''}
      ${c.collections.length ? `<div class="section"><div class="section-title">Collection Items</div><div class="group">${colRows}</div></div>` : ''}
      ${c.tiles.length ? `<div class="section"><div class="section-title">Test Tiles (${c.tiles.length})</div><div class="group">${tileRows}</div></div>` : ''}`,
    onMount(el, sheet) {
      Images.hydrate(el);
      el.querySelectorAll('[data-project]').forEach((b) => { b.onclick = () => { sheet.close(); Router.navigate(`#project/${b.dataset.project}`); }; });
      el.querySelectorAll('[data-collection]').forEach((b) => { b.onclick = () => { sheet.close(); Router.navigate(`#collection/${b.dataset.collection}`); }; });
    },
    async onConfirm(sheet) {
      const name = sheet.el.querySelector('#gc-name').value.trim();
      if (!name || name === c.name) return true;
      sheet.setBusy(true);
      try {
        const base = c.persisted ? Store.editable(c.persisted) : Records.persistedCombo({ glaze_names_raw: c.key });
        await Store.save('persisted_glaze_combos', { ...base, custom_name: name });
        GlazesView.render();
        return true;
      } catch (e) {
        toast(`Could not save: ${e.message}`, 5000);
        sheet.setBusy(false);
        return false;
      }
    },
  });
}

export const GlazesView = {
  async render() {
    host = mount('glazes');
    host.innerHTML = loadingHtml();
    try {
      ctx = await glazeContext();
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render();
      return;
    }
    draw();
  },
  cleanup() { closeMenu(); host = null; },
};
