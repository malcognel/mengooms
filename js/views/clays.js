// Clay Library: searchable list of clay bodies, plus the Edit Clay sheet.
import { Money, Pack } from '../core/money.js?v=aaaeba72ab';
import { esc } from '../core/dom.js?v=aaaeba72ab';
import { Store } from '../core/store.js?v=aaaeba72ab';
import { bindQuickRename } from '../ui/quick-rename.js?v=aaaeba72ab';
import { cascadeClayRename } from '../data/rename-cascade.js?v=aaaeba72ab';
import { Images } from '../core/images.js?v=aaaeba72ab';
import { CONES, CLAY_TYPES } from '../data/constants.js?v=aaaeba72ab';
import { Library } from '../data/library.js?v=aaaeba72ab';
import { icon } from '../ui/icons.js?v=aaaeba72ab';
import { openSheet, openMenu, confirmDialog, toast } from '../ui/overlay.js?v=aaaeba72ab';
import { excelButton, openExcelMenu } from '../ui/excel-ui.js?v=aaaeba72ab';
import { createMultiSelect } from '../ui/multi-select.js?v=aaaeba72ab';
import { toggle, selectField, segmented, bindSegmented } from '../ui/controls.js?v=aaaeba72ab';
import { Records } from '../data/records.js?v=aaaeba72ab';
import { Firing } from '../data/firing.js?v=aaaeba72ab';
import { LibrarySheets } from './library-sheets.js?v=aaaeba72ab';
import { thumbImgs, albumHover, bindAlbumThumbs, albumPaths, loadAlbum, albumHtml, bindAlbum, saveAlbum } from '../ui/album.js?v=aaaeba72ab';
import { suppliersHtml, bindSuppliers, loadSuppliers, cleanSuppliers, mainCost, legacyRow } from '../ui/suppliers.js?v=aaaeba72ab';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js?v=aaaeba72ab';
import { layoutPref, layoutIcon, layoutChoices } from '../ui/layout-pref.js?v=aaaeba72ab';
import { duplicateClay } from './piece-actions.js?v=aaaeba72ab';

// fire: lọc theo nhóm nung (all | high | low | none). sort: cách xếp danh sách.
const state = { search: '', fire: 'all', sort: 'name', filters: {} };
// Bộ lọc (2026-12-03): brand, clayType, cone, color (màu sau nung), price ('with' | 'without'), photo ('with'), foodSafe (true).
const uniq = (list) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
const activeCount = () => Object.values(state.filters).filter(Boolean).length;
/** Giá mỗi kg (₫) của đất theo bảng giá Clay Costs, hoặc null khi chưa có giá. */
function pricePerKg(c) {
  const m = costs.find((x) => (x.category || 'Clay') === 'Clay' && x.material_name === c.name);
  const per = Number(m?.cost_per_unit);
  if (!(per > 0)) return null;
  return m.unit === 'lb' ? per / 0.45359237 : per;
}
/** Xóa dòng giá của đất (nối bằng tên), trừ khi còn đất khác cùng tên dùng chung. Gọi sau khi đã xóa đất. */
async function removeClayCost(clay) {
  try { await removeClayCostNow(clay); } catch (err) { toast(`Clay deleted, but its price was not removed: ${err.message}`, 6000); }
}
async function removeClayCostNow(clay) {
  const [all, list] = await Promise.all([Store.list('material_costs').catch(() => []), Library.clays()]); // lỗi đọc danh sách thì dừng, không xóa nhầm giá đang dùng chung
  if (list.some((x) => x.id !== clay.id && x.name === clay.name)) return;
  for (const m of all.filter((x) => (x.category || 'Clay') === 'Clay' && x.material_name === clay.name)) await Store.remove('material_costs', m.id);
}
const hasPrice = (c) => costs.some((m) => (m.category || 'Clay') === 'Clay' && m.material_name === c.name);
const hasPhoto = (c) => !!(c.image_path || c.thumbnail_path || photos.some((p) => p.clay_id === c.id));
function passes(c, f = state.filters) {
  if (f.brand && c.brand !== f.brand) return false;
  if (f.clayType && c.clay_type !== f.clayType) return false;
  if (f.cone && c.cone_temp !== f.cone) return false;
  if (f.color && c.color_fired !== f.color) return false;
  if (f.foodSafe && c.is_food_safe === false) return false;
  if (f.price === 'with' && !hasPrice(c)) return false;
  if (f.price === 'without' && hasPrice(c)) return false;
  if (f.photo === 'with' && !hasPhoto(c)) return false;
  return true;
}
const matchesSearch = (c, q) => !q || [c.name, c.brand, c.clay_type, c.color_fired].some((v) => (v || '').toLowerCase().includes(q));
const CHIP_LABELS = {
  brand: (v) => `Brand: ${v}`, clayType: (v) => `Type: ${v}`, cone: (v) => v, color: (v) => `Color: ${v}`,
  price: (v) => (v === 'with' ? 'Has price' : 'No price'), photo: () => 'Has photos', foodSafe: () => 'Food safe',
};
function filterChipsHtml() {
  const chips = Object.keys(CHIP_LABELS).filter((k) => state.filters[k]).map((k) => [CHIP_LABELS[k](state.filters[k]), k]);
  if (!chips.length) return '';
  return `<div class="fchips">${chips.map(([l, k]) => `<span class="fchip">${esc(l)}<button type="button" data-rmf="${k}" aria-label="Remove ${esc(l)}">${icon('close', 10)}</button></span>`).join('')}<button type="button" class="fchip-clear" id="cl-fclear">Clear all</button></div>`;
}

/** Hộp Filter Clays: chọn nhiều tiêu chí, nút xác nhận cho biết sẽ còn bao nhiêu đất. */
function filterSheet() {
  const f = { ...state.filters };
  const sel = (id, label, key, opts) => `<div class="row"><label class="row-label" for="${id}">${label}</label><span class="row-value">
    <select class="select-inline" id="${id}" data-key="${key}"><option value="">Any</option>${opts.map(([v, l]) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></span></div>`;
  const same = (list) => list.map((x) => [x, x]);
  const types = [...new Set([...CLAY_TYPES, ...clays.map((c) => c.clay_type)])].filter(Boolean).filter((t) => clays.some((c) => c.clay_type === t));
  openSheet({
    title: 'Filter Clays', confirmLabel: 'Apply', confirmDiscard: false, size: 'compact',
    body: `<div class="group">
        ${sel('cf-brand', 'Brand', 'brand', same(uniq(clays.map((c) => c.brand))))}
        ${sel('cf-type', 'Clay Type', 'clayType', same(types))}
        ${sel('cf-cone', 'Cone', 'cone', same(uniq(clays.map((c) => c.cone_temp))))}
        ${sel('cf-color', 'Fired Color', 'color', same(uniq(clays.map((c) => c.color_fired))))}
        ${sel('cf-price', 'Price', 'price', [['with', 'Has a price'], ['without', 'No price yet']])}
        ${sel('cf-photo', 'Photos', 'photo', [['with', 'Has photos']])}
        <div class="row"><span class="grow">Food Safe Only</span>${toggle('cf-food', !!f.foodSafe).replace('<input', '<input aria-label="Food Safe Only"')}</div>
      </div>
      <div class="section"><button type="button" class="link-btn link-btn--danger" id="cf-reset">Reset All</button></div>`,
    onMount(el, sheet) {
      const q = state.search.trim().toLowerCase();
      const preview = () => {
        const n = clays.filter((c) => matchesSearch(c, q) && passes(c, f) && (state.fire === 'all' || (Firing.klass(c) || 'none') === state.fire)).length;
        sheet.setConfirmLabel(`Show ${n} clay${n === 1 ? '' : 's'}`);
      };
      el.querySelectorAll('select[data-key]').forEach((s) => { s.onchange = () => { f[s.dataset.key] = s.value || undefined; preview(); }; });
      el.querySelector('#cf-food').onchange = (e) => { f.foodSafe = e.target.checked || undefined; preview(); };
      el.querySelector('#cf-reset').onclick = () => {
        Object.keys(f).forEach((k) => delete f[k]);
        el.querySelectorAll('select').forEach((s) => { s.value = ''; });
        el.querySelector('#cf-food').checked = false;
        preview();
      };
      preview();
    },
    onConfirm() {
      Object.keys(f).forEach((k) => { if (!f[k]) delete f[k]; });
      state.filters = f;
      draw();
      return true;
    },
  });
}
const SORTS = [
  { v: 'name', l: 'Name (A–Z)' },
  { v: 'temp-asc', l: 'Firing temperature: low to high' },
  { v: 'temp-desc', l: 'Firing temperature: high to low' },
  { v: 'price-asc', l: 'Price: low to high' },
  { v: 'price-desc', l: 'Price: high to low' },
];

/** Nhãn nhóm nung, kèm nhiệt độ cao nhất đọc được (ví dụ "High fire · 1300 ºC"). */
function fireBadge(c) {
  const k = Firing.klass(c);
  if (!k) return '';
  const t = Firing.maxTemp(c);
  const title = t != null ? `Up to ${t} ºC` : `Guessed from clay type (${c.clay_type})`;
  return `<span class="badge badge--fire-${k}" title="${esc(title)}">${Firing.label(k)}${t != null ? ` · ${t} ºC` : ''}</span>`;
}

function sorted(list) {
  const name = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
  if (state.sort === 'name') return [...list].sort(name);
  if (state.sort.startsWith('price')) {
    // Giá quy về mỗi kg để so được cả đất bán theo lb. Đất chưa có giá luôn nằm cuối.
    const dir = state.sort === 'price-desc' ? -1 : 1;
    return [...list].sort((a, b) => {
      const pa = pricePerKg(a), pb = pricePerKg(b);
      if (pa == null || pb == null) return (pa == null) - (pb == null) || name(a, b);
      return (pa - pb) * dir || name(a, b);
    });
  }
  const dir = state.sort === 'temp-desc' ? -1 : 1;
  // Đất chưa rõ nhiệt độ luôn nằm cuối.
  return [...list].sort((a, b) => {
    const ta = Firing.maxTemp(a), tb = Firing.maxTemp(b);
    if (ta == null || tb == null) return (ta == null) - (tb == null) || name(a, b);
    return (ta - tb) * dir || name(a, b);
  });
}
let host = null;
let clays = [];
let costs = [];
let photos = []; // ảnh album của đất (clay_id), 2026-12-03

const clLayout = layoutPref('pp_clay_layout');

// Chọn nhiều đất (kéo khung hoặc nút tick): xóa và xuất Excel.
const claySelect = createMultiSelect({
  cardSel: '.pj-card', idOf: (c) => c.dataset.id, noun: 'clay', exportKey: 'clays',
  deleteMessage: 'This removes each clay and its price from your library. Pieces that use it keep their clay body name.',
  onDelete: async (ids, bump) => {
    for (const id of ids) {
      const c = clays.find((x) => x.id === id);
      if (!c) continue;
      for (const ph of photos.filter((x) => x.clay_id === c.id)) await Store.remove('photos', ph.id);
      await Store.remove('clays', c.id);
      await removeClayCost(c);
      bump();
    }
  },
  onChange: () => ClaysView.render(),
});

function card(c) {
  const cost = costs.find((m) => (m.category || 'Clay') === 'Clay' && m.material_name === c.name);
  const sub = [c.brand, c.clay_type].filter(Boolean).join(' · ');
  return `<div class="pj-card" data-id="${esc(c.id)}" role="button" tabindex="0">
    <span class="pj-thumb">${icon('shapes', 20)}${thumbImgs(clLayout.get() !== 'list' ? c.image_path || c.thumbnail_path : c.thumbnail_path || c.image_path, albumHover('clay', c, photos, clLayout.get() !== 'list'))}</span>
    <span class="pj-main">
      <span class="pj-name">${esc(c.name || 'Unnamed Clay')}</span>
      ${sub ? `<span class="pj-sub">${esc(sub)}</span>` : ''}
      <span class="pj-badges">
        ${fireBadge(c)}
        ${c.cone_temp ? `<span class="badge badge--terracotta">${esc(c.cone_temp)}</span>` : ''}
        ${c.color_fired ? `<span class="badge badge--muted">${esc(c.color_fired)}</span>` : ''}
        ${cost ? `<span class="badge badge--price">${Money.both(cost.cost_per_unit)}/${esc(cost.unit)}</span>` : ''}
      </span>
    </span><button type="button" class="icon-link muted" data-more="${esc(c.id)}" aria-label="More options for ${esc(c.name || 'clay')}">${icon('dotsRing', 22)}</button></div>`;
}

function draw() {
  const q = state.search.trim().toLowerCase();
  const found = clays.filter((c) => matchesSearch(c, q) && passes(c));
  const kinds = new Map(found.map((c) => [c.id, Firing.klass(c) || 'none']));
  const count = (k) => found.filter((c) => kinds.get(c.id) === k).length;
  const fires = [
    { v: 'all', l: `All ${found.length}` },
    { v: 'high', l: `High fire ${count('high')}` },
    { v: 'low', l: `Low fire ${count('low')}` },
    ...(count('none') || state.fire === 'none' ? [{ v: 'none', l: `Unclassified ${count('none')}` }] : []),
  ];
  const list = sorted(found.filter((c) => state.fire === 'all' || kinds.get(c.id) === state.fire));
  const sortLabel = SORTS.find((s) => s.v === state.sort)?.l;
  host.innerHTML = `
    <div class="page-header"><h1 class="page-title">Clay Library</h1>
      <span class="head-actions">${excelButton('cl-xl')}<button type="button" class="icon-btn" id="cl-sel" aria-label="Select multiple" title="Select multiple">${icon('check', 17)}</button><button type="button" class="icon-btn" id="cl-layout" aria-label="Change view" aria-haspopup="menu">${icon(layoutIcon(clLayout.get()), 17)}</button>
      <button type="button" class="gz-add-btn" id="cl-new" aria-label="Add clay" title="Add clay">${icon('plus', 18)}</button></span></div>
    <div class="search-row"><div class="search search--2">${icon('search', 16)}
      <input type="text" id="cl-q" placeholder="Search clays…" value="${esc(state.search)}" aria-label="Search clays">
      <button type="button" class="search-clear" id="cl-q-clear" aria-label="Clear search" ${state.search ? '' : 'hidden'}>${icon('xCircle', 16)}</button>
      <button type="button" class="filter-btn filter-btn--2 ${activeCount() ? 'is-active' : ''}" id="cl-filter" aria-label="Filters${activeCount() ? ` (${activeCount()} on)` : ''}" title="Filters">${icon('filter', 18)}${activeCount() ? `<span class="filter-dot">${activeCount()}</span>` : ''}</button>
      <button type="button" class="filter-btn ${state.sort !== 'name' ? 'is-active' : ''}" id="cl-sort" aria-label="Sort: ${esc(sortLabel)}" title="Sort: ${esc(sortLabel)}">${icon('list', 18)}</button></div></div>
    ${filterChipsHtml()}
    <div class="chips pj-chips cl-fire" role="group" aria-label="Firing filter">
      ${fires.map((f) => `<button type="button" class="pj-chip ${state.fire === f.v ? 'is-on' : ''}" aria-pressed="${state.fire === f.v}" data-fire="${f.v}">${esc(f.l)}</button>`).join('')}
    </div>
    <div class="lb-list">${list.length
    ? `<div class="pj-count caption">${list.length} of ${clays.length} clay${clays.length === 1 ? '' : 's'}</div><div class="pj-grid ${clLayout.get() !== 'list' ? 'pj-grid--big' : ''} ${clLayout.get() === 'feed' ? 'pj-grid--feed' : ''}">${list.map(card).join('')}</div>`
    : emptyHtml(q || state.fire !== 'all' || activeCount()
      ? { icon: 'search', title: 'No matches', text: q ? `Nothing matches "${state.search.trim()}".` : activeCount() ? 'No clay fits these filters. Try removing one.' : `No ${Firing.label(state.fire === 'none' ? '' : state.fire).toLowerCase()} clays yet.` }
      : { icon: 'shapes', title: 'No clays yet', text: 'Tap + to add your first clay body' })}</div>`;
  host.querySelector('#cl-filter').onclick = filterSheet;
  host.querySelectorAll('[data-rmf]').forEach((b) => { b.onclick = () => { delete state.filters[b.dataset.rmf]; draw(); }; });
  const fclear = host.querySelector('#cl-fclear');
  if (fclear) fclear.onclick = () => { state.filters = {}; draw(); };
  host.querySelectorAll('[data-fire]').forEach((b) => { b.onclick = () => { state.fire = b.dataset.fire; draw(); }; });
  host.querySelector('#cl-xl').onclick = (e) => { e.stopPropagation(); openExcelMenu(e.currentTarget, 'clays', () => ClaysView.render()); };
  const layoutBtn = host.querySelector('#cl-layout');
  layoutBtn.onclick = () => openMenu(layoutBtn, [{ items: layoutChoices().map((v) => ({
    label: { cards: 'Cards', feed: 'Large', list: 'List' }[v], selected: clLayout.get() === v, onSelect: () => { clLayout.set(v); draw(); },
  })) }]);
  const sortBtn = host.querySelector('#cl-sort');
  sortBtn.onclick = (e) => {
    e.stopPropagation();
    openMenu(sortBtn, [{ title: 'Sort by', items: SORTS.map((s) => ({ label: s.l, selected: state.sort === s.v, onSelect: () => { state.sort = s.v; draw(); } })) }]);
  };
  Images.hydrate(host);
  const input = host.querySelector('#cl-q');
  input.oninput = () => {
    state.search = input.value;
    const at = input.selectionStart;
    draw();
    const n = host.querySelector('#cl-q');
    n.focus();
    n.setSelectionRange(at, at);
  };
  host.querySelector('#cl-q-clear').onclick = () => { state.search = ''; draw(); };
  host.querySelector('#cl-new').onclick = async () => { if (await LibrarySheets.newClay()) ClaysView.render(); };
  bindQuickRename(host, {
    sel: '.pj-name',
    current: (el) => clays.find((c) => c.id === el.closest('.pj-card').dataset.id)?.name || '',
    save: async (el, v) => {
      const c = clays.find((x) => x.id === el.closest('.pj-card').dataset.id), old = c.name;
      await Store.save('clays', { ...Store.editable(c), name: v });
      c.name = v;
      // Món, collection, test tile lưu đất theo tên chữ: đổi theo để ảnh nhỏ và lọc không hụt.
      try {
        await cascadeClayRename(old, v);
      } catch (err) { toast(`Renamed the clay, but could not update some pieces: ${err.message}`, 6000); }
      // Giá đi theo tên mới (giống khi sửa trong popup Edit Clay).
      const cost = costs.find((m) => (m.category || 'Clay') === 'Clay' && m.material_name === old);
      if (cost) { await Store.save('material_costs', { ...Store.editable(cost), material_name: v }); cost.material_name = v; }
      return v;
    },
  });
  host.querySelectorAll('.pj-card').forEach((el) => {
    const open = async () => { if (await editClay(clays.find((c) => c.id === el.dataset.id))) ClaysView.render(); };
    el.onclick = (e) => { if (!e.target.closest('[data-more]')) open(); };
    el.onkeydown = (e) => { if (e.key === 'Enter' && e.target === el) open(); };
  });
  host.querySelectorAll('[data-more]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      const c = clays.find((x) => x.id === b.dataset.more);
      if (!c) return;
      openMenu(b, [{ items: [
        { label: 'Edit', onSelect: async () => { if (await editClay(c)) ClaysView.render(); } },
        { label: 'Duplicate', onSelect: async () => { try { await duplicateClay(c); toast('Clay duplicated'); ClaysView.render(); } catch (err) { toast(`Could not duplicate: ${err.message}`, 5000); } } },
        { label: 'Delete', destructive: true, onSelect: async () => {
          if (!(await confirmDialog(`Delete "${c.name}"?`, 'This removes the clay and its price from your library. Pieces that use it keep their clay body name.', 'Delete', true))) return;
          try {
            for (const ph of photos.filter((x) => x.clay_id === c.id)) await Store.remove('photos', ph.id);
            await Store.remove('clays', c.id);
            await removeClayCost(c);
            toast('Clay deleted');
          } catch (err) { toast(`Could not delete: ${err.message}`, 5000); }
          ClaysView.render();
        } },
      ] }]);
    };
  });
  bindAlbumThumbs(host, (el) => { const c = clays.find((x) => x.id === el.dataset.id); return c ? albumPaths('clay', c, photos) : []; });
  host.querySelector('#cl-sel').onclick = () => (claySelect.active ? claySelect.end() : claySelect.start());
  claySelect.bind(host.querySelector('.lb-list'));
}

export const ClaysView = {
  async render() {
    host = mount('clays');
    host.innerHTML = loadingHtml();
    try {
      [clays, costs, photos] = await Promise.all([Library.clays(), Store.list('material_costs').catch(() => []), Store.list('photos').catch(() => [])]);
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render();
      return;
    }
    draw();
  },
  cleanup() { host = null; },
};

/** Edit Clay sheet. Changes apply on Save. Resolves true when saved or deleted. */
async function editClay(clay) {
  // Giá của đất nằm ở bảng material_costs, nối với đất bằng tên (như New Clay và trang Clay Costs).
  const cost = (await Store.list('material_costs').catch(() => []))
    .find((m) => (m.category || 'Clay') === 'Clay' && m.material_name === clay.name) || null;
  return new Promise((resolve) => {
    const st = {
      album: loadAlbum('clay', clay, photos), foodSafe: clay.is_food_safe !== false,
      suppliers: loadSuppliers(clay),
    };
    // Đất có giá cũ mà chưa có bảng NCC: giá cũ thành dòng chính.
    if (!st.suppliers.length && cost) st.suppliers.push(legacyRow(cost.pack_price ?? cost.cost_per_unit, cost.pack_size ?? 1, cost.pack_unit || cost.unit));
    st.main0 = JSON.stringify(mainCost(st.suppliers)); // giá Main lúc mở: chỉ ghi lại material_costs khi cậu đổi nó
    openSheet({
      title: 'Edit Clay', confirmLabel: 'Save', size: 'large',
      body: `<div class="field-group">
        <div><label class="field-label" for="ec-name">NAME</label><input class="field" id="ec-name" placeholder="e.g. Standard 266" value="${esc(clay.name)}"></div>
        <div class="field-row">
          <div><label class="field-label" for="ec-brand">BRAND</label><input class="field" id="ec-brand" placeholder="Standard, Laguna…" value="${esc(clay.brand)}"></div>
          <div><label class="field-label" for="ec-range">FIRING RANGE</label><input class="field" id="ec-range" placeholder="Cone 4–6" value="${esc(clay.firing_range)}"></div>
        </div>
        <div><label class="field-label" for="ec-type">CLAY TYPE</label>${selectField('ec-type', CLAY_TYPES, clay.clay_type)}</div>
        <div><label class="field-label" for="ec-cone">PRIMARY CONE</label>${selectField('ec-cone', CONES, clay.cone_temp)}</div>
        <div class="field-row">
          <div><label class="field-label" for="ec-wet">COLOR (WET)</label><input class="field" id="ec-wet" placeholder="Dark Brown" value="${esc(clay.color_wet)}"></div>
          <div><label class="field-label" for="ec-fired">COLOR (FIRED)</label><input class="field" id="ec-fired" placeholder="Speckled Tan" value="${esc(clay.color_fired)}"></div>
        </div>
        <div><label class="field-label" for="ec-shrink">SHRINKAGE</label><input class="field" id="ec-shrink" placeholder="12%" value="${esc(clay.shrinkage)}"></div>
        ${suppliersHtml('ec-sup')}
        <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="ec-food-label">${st.foodSafe ? 'Food Safe' : 'Not Food Safe'}</span>${toggle('ec-food', st.foodSafe)}</div></div>
        ${albumHtml('ec-album')}
        <div><label class="field-label" for="ec-notes">NOTES</label><textarea class="textarea" id="ec-notes">${esc(clay.notes)}</textarea></div>
        <button type="button" class="link-btn link-btn--danger" id="ec-delete">Delete Clay</button>
      </div>`,
      onMount(el, sheet) {
        const name = el.querySelector('#ec-name');
        name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
        sheet.setConfirmEnabled(!!name.value.trim());
        el.querySelector('#ec-food').onchange = (e) => {
          st.foodSafe = e.target.checked;
          el.querySelector('#ec-food-label').textContent = st.foodSafe ? 'Food Safe' : 'Not Food Safe';
        };
        bindAlbum(el, 'ec-album', st.album);
        bindSuppliers(el, 'ec-sup', st.suppliers, Pack.UNITS);
        el.querySelector('#ec-delete').onclick = async () => {
          const ok = await confirmDialog(`Delete "${clay.name}"?`, 'This removes the clay and its price from your library. Pieces that use it keep their clay body name.', 'Delete', true);
          if (!ok) return;
          try {
            for (const ph of photos.filter((x) => x.clay_id === clay.id)) await Store.remove('photos', ph.id); // ảnh album
            await Store.remove('clays', clay.id);
            await removeClayCost(clay);
          } catch (err) { toast(`Could not delete: ${err.message}`, 5000); return; }
          sheet.close();
          resolve(true);
        };
      },
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const v = (id) => sheet.el.querySelector(`#${id}`).value.trim();
        sheet.setBusy(true);
        try {
          const rec = {
            ...Store.editable(clay), name: v('ec-name'), brand: v('ec-brand'), firing_range: v('ec-range'), clay_type: v('ec-type'),
            cone_temp: v('ec-cone'), color_wet: v('ec-wet'), color_fired: v('ec-fired'), shrinkage: v('ec-shrink'),
            is_food_safe: st.foodSafe, notes: sheet.el.querySelector('#ec-notes').value, suppliers: cleanSuppliers(st.suppliers),
          };
          // Album (2026-12-03): lưu ảnh, ghi bìa và ảnh hover vào bản ghi đất.
          Object.assign(rec, await saveAlbum(st.album, clay.id));
          await Store.save('clays', rec);
          try { await cascadeClayRename(clay.name, rec.name); } catch (err) { toast(`Renamed the clay, but could not update some pieces: ${err.message}`, 6000); }
          // Giá: bật thì lưu (sửa bản cũ hoặc tạo mới), tắt thì gỡ. Đổi tên đất thì giá đi theo tên mới.
          const f = mainCost(st.suppliers);
          const changed = JSON.stringify(f) !== st.main0;
          if (changed && f) {
            await Store.save('material_costs', cost
              ? { ...Store.editable(cost), material_name: rec.name, ...f, category: 'Clay' }
              : Records.materialCost({ material_name: rec.name, ...f, category: 'Clay' }));
          } else if (changed && cost) {
            await Store.remove('material_costs', cost.id);
          } else if (cost && cost.material_name !== rec.name) {
            await Store.save('material_costs', { ...Store.editable(cost), material_name: rec.name });
          }
          resolve(true);
          return true;
        } catch (e) {
          toast(`Could not save clay: ${e.message}`, 5000);
          sheet.setBusy(false);
          return false;
        }
      },
    });
  });
}
