// Clay Library: searchable list of clay bodies, plus the Edit Clay sheet.
import { Money, Pack } from '../core/money.js';
import { esc } from '../core/dom.js';
import { Store } from '../core/store.js';
import { Images } from '../core/images.js';
import { CONES, CLAY_TYPES } from '../data/constants.js';
import { Library } from '../data/library.js';
import { icon } from '../ui/icons.js';
import { openSheet, openMenu, confirmDialog, toast } from '../ui/overlay.js';
import { toggle, selectField, segmented, bindSegmented } from '../ui/controls.js';
import { Records } from '../data/records.js';
import { Firing } from '../data/firing.js';
import { LibrarySheets } from './library-sheets.js';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js';

// fire: lọc theo nhóm nung (all | high | low | none). sort: cách xếp danh sách.
const state = { search: '', fire: 'all', sort: 'name' };
const SORTS = [
  { v: 'name', l: 'Name (A–Z)' },
  { v: 'temp-asc', l: 'Firing temperature: low to high' },
  { v: 'temp-desc', l: 'Firing temperature: high to low' },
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

function card(c) {
  const cost = costs.find((m) => (m.category || 'Clay') === 'Clay' && m.material_name === c.name);
  const sub = [c.brand, c.clay_type].filter(Boolean).join(' · ');
  return `<div class="pj-card" data-id="${esc(c.id)}" role="button" tabindex="0">
    <span class="pj-thumb">${icon('stack', 20)}${Images.tag(c.thumbnail_path || c.image_path)}</span>
    <span class="pj-main">
      <span class="pj-name">${esc(c.name || 'Unnamed Clay')}</span>
      ${sub ? `<span class="pj-sub">${esc(sub)}</span>` : ''}
      <span class="pj-badges">
        ${fireBadge(c)}
        ${c.cone_temp ? `<span class="badge badge--terracotta">${esc(c.cone_temp)}</span>` : ''}
        ${c.color_fired ? `<span class="badge badge--muted">${esc(c.color_fired)}</span>` : ''}
        ${cost ? `<span class="badge badge--cobalt">${Money.both(cost.cost_per_unit)}/${esc(cost.unit)}</span>` : ''}
      </span>
    </span>${icon('chevronRight', 14)}</div>`;
}

function draw() {
  const q = state.search.trim().toLowerCase();
  const found = clays.filter((c) => !q || [c.name, c.brand, c.clay_type].some((v) => (v || '').toLowerCase().includes(q)));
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
      <button type="button" class="btn btn-primary btn-sm" id="cl-new">${icon('plus', 14)} Clay</button></div>
    <div class="search-row"><div class="search">${icon('search', 16)}
      <input type="text" id="cl-q" placeholder="Search clays…" value="${esc(state.search)}" aria-label="Search clays">
      <button type="button" class="search-clear" id="cl-q-clear" aria-label="Clear search" ${state.search ? '' : 'hidden'}>${icon('xCircle', 16)}</button>
      <button type="button" class="filter-btn ${state.sort !== 'name' ? 'is-active' : ''}" id="cl-sort" aria-label="Sort: ${esc(sortLabel)}" title="Sort: ${esc(sortLabel)}">${icon('list', 18)}</button></div></div>
    <div class="chips pj-chips cl-fire" role="radiogroup" aria-label="Firing filter">
      ${fires.map((f) => `<button type="button" class="pj-chip ${state.fire === f.v ? 'is-on' : ''}" role="radio" aria-checked="${state.fire === f.v}" data-fire="${f.v}">${esc(f.l)}</button>`).join('')}
    </div>
    <div class="lb-list">${list.length
    ? `<div class="pj-grid">${list.map(card).join('')}</div>`
    : emptyHtml(q || state.fire !== 'all'
      ? { icon: 'search', title: 'No matches', text: q ? `Nothing matches "${state.search.trim()}".` : `No ${Firing.label(state.fire === 'none' ? '' : state.fire).toLowerCase()} clays yet.` }
      : { icon: 'stack', title: 'No clays yet', text: 'Tap + to add your first clay body' })}</div>`;
  host.querySelectorAll('[data-fire]').forEach((b) => { b.onclick = () => { state.fire = b.dataset.fire; draw(); }; });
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
  host.querySelectorAll('.pj-card').forEach((el) => {
    const open = async () => { if (await editClay(clays.find((c) => c.id === el.dataset.id))) ClaysView.render(); };
    el.onclick = open;
    el.onkeydown = (e) => { if (e.key === 'Enter') open(); };
  });
}

export const ClaysView = {
  async render() {
    host = mount('clays');
    host.innerHTML = loadingHtml();
    try {
      [clays, costs] = await Promise.all([Library.clays(), Store.list('material_costs').catch(() => [])]);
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
export async function editClay(clay) {
  // Giá của đất nằm ở bảng material_costs, nối với đất bằng tên (như New Clay và trang Clay Costs).
  const cost = (await Store.list('material_costs').catch(() => []))
    .find((m) => (m.category || 'Clay') === 'Clay' && m.material_name === clay.name) || null;
  return new Promise((resolve) => {
    const st = {
      image: null, removePhoto: false, foodSafe: clay.is_food_safe !== false,
      trackCost: !!cost, costUnit: cost ? (cost.pack_unit || cost.unit || 'kg') : 'kg',
    };
    const hasPhoto = () => !st.removePhoto && (st.image || clay.thumbnail_path || clay.image_path);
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
        <div>
          <span class="field-label">MATERIAL COST</span>
          <div class="field-toggle"><span>Track cost for this clay</span>${toggle('ec-track', st.trackCost)}</div>
          <div class="cost-line" id="ec-cost" ${st.trackCost ? '' : 'hidden'}>
            <span class="unit">₫</span><input class="field" id="ec-cost-val" inputmode="decimal" placeholder="0" value="${cost ? esc(cost.pack_price ?? cost.cost_per_unit) : ''}">
            <span class="unit">for</span><input class="field" id="ec-cost-pack" inputmode="decimal" placeholder="1" value="${cost ? esc(cost.pack_size ?? 1) : 1}" aria-label="Pack size">
            ${segmented('ec-cost-unit', Pack.UNITS, st.costUnit)}
          </div>
        </div>
        <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="ec-food-label">${st.foodSafe ? 'Food Safe' : 'Not Food Safe'}</span>${toggle('ec-food', st.foodSafe)}</div></div>
        <div><span class="field-label">PHOTO</span><div class="photo-field" id="ec-photo" hidden></div>
          <div class="photo-buttons"><button type="button" class="photo-btn" id="ec-lib">${icon('photo', 16)}<span>Library</span></button><button type="button" class="photo-btn" id="ec-cam">${icon('camera', 16)}<span>Camera</span></button></div></div>
        <div><label class="field-label" for="ec-notes">NOTES</label><textarea class="textarea" id="ec-notes">${esc(clay.notes)}</textarea></div>
        <button type="button" class="link-btn link-btn--danger" id="ec-delete">Delete Clay</button>
      </div>`,
      onMount(el, sheet) {
        const name = el.querySelector('#ec-name');
        name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
        sheet.setConfirmEnabled(!!name.value.trim());
        el.querySelector('#ec-track').onchange = (e) => { st.trackCost = e.target.checked; el.querySelector('#ec-cost').hidden = !st.trackCost; };
        bindSegmented(el, 'ec-cost-unit', (u) => { st.costUnit = u; });
        el.querySelector('#ec-food').onchange = (e) => {
          st.foodSafe = e.target.checked;
          el.querySelector('#ec-food-label').textContent = st.foodSafe ? 'Food Safe' : 'Not Food Safe';
        };
        const photo = () => {
          const box = el.querySelector('#ec-photo');
          box.hidden = !hasPhoto();
          if (!hasPhoto()) { box.innerHTML = ''; return; }
          const src = st.image ? `<img src="${st.image.preview}" alt="">` : Images.tag(clay.image_path || clay.thumbnail_path);
          box.innerHTML = `${src}<button type="button" class="photo-field-remove" aria-label="Remove photo">${icon('xCircle', 22)}</button>`;
          Images.hydrate(box);
          box.querySelector('.photo-field-remove').onclick = () => { st.image = null; st.removePhoto = true; photo(); };
        };
        const pick = async (capture) => {
          const f = await Images.pick({ capture });
          if (!f) return;
          try { st.image = await Images.fromFile(f); st.removePhoto = false; photo(); } catch (e) { toast(e.message); }
        };
        el.querySelector('#ec-lib').onclick = () => pick(false);
        el.querySelector('#ec-cam').onclick = () => pick(true);
        el.querySelector('#ec-delete').onclick = async () => {
          const ok = await confirmDialog(`Delete "${clay.name}"?`, 'This removes the clay from your library. Pieces that use it keep their clay body name.', 'Delete', true);
          if (!ok) return;
          await Store.remove('clays', clay.id);
          sheet.close();
          resolve(true);
        };
        photo();
      },
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const v = (id) => sheet.el.querySelector(`#${id}`).value.trim();
        sheet.setBusy(true);
        try {
          const rec = {
            ...Store.editable(clay), name: v('ec-name'), brand: v('ec-brand'), firing_range: v('ec-range'), clay_type: v('ec-type'),
            cone_temp: v('ec-cone'), color_wet: v('ec-wet'), color_fired: v('ec-fired'), shrinkage: v('ec-shrink'),
            is_food_safe: st.foodSafe, notes: sheet.el.querySelector('#ec-notes').value,
          };
          if (st.image) {
            const paths = await Images.save('clay', clay.id, st.image);
            rec.image_path = paths.imagePath;
            rec.thumbnail_path = paths.thumbnailPath;
          } else if (st.removePhoto) {
            rec.image_path = null;
            rec.thumbnail_path = null;
          }
          await Store.save('clays', rec);
          // Giá: bật thì lưu (sửa bản cũ hoặc tạo mới), tắt thì gỡ. Đổi tên đất thì giá đi theo tên mới.
          const f = Pack.fields(parseFloat(v('ec-cost-val')), parseFloat(v('ec-cost-pack')) || 1, st.costUnit);
          if (st.trackCost && f) {
            await Store.save('material_costs', cost
              ? { ...Store.editable(cost), material_name: rec.name, ...f, category: 'Clay' }
              : Records.materialCost({ material_name: rec.name, ...f, category: 'Clay' }));
          } else if (!st.trackCost && cost) {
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
