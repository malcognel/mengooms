// Clay Library: searchable list of clay bodies, plus the Edit Clay sheet.
import { Money } from '../core/money.js';
import { esc } from '../core/dom.js';
import { Store } from '../core/store.js';
import { Images } from '../core/images.js';
import { CONES, CLAY_TYPES } from '../data/constants.js';
import { Library } from '../data/library.js';
import { icon } from '../ui/icons.js';
import { openSheet, confirmDialog, toast } from '../ui/overlay.js';
import { toggle, selectField } from '../ui/controls.js';
import { LibrarySheets } from './library-sheets.js';
import { mount, loadingHtml, emptyHtml, errorHtml } from './support.js';

const state = { search: '' };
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
        ${c.cone_temp ? `<span class="badge badge--terracotta">${esc(c.cone_temp)}</span>` : ''}
        ${c.color_fired ? `<span class="badge badge--muted">${esc(c.color_fired)}</span>` : ''}
        ${cost ? `<span class="badge badge--cobalt">${Money.both(cost.cost_per_unit)}/${esc(cost.unit)}</span>` : ''}
      </span>
    </span>${icon('chevronRight', 14)}</div>`;
}

function draw() {
  const q = state.search.trim().toLowerCase();
  const list = clays.filter((c) => !q || [c.name, c.brand, c.clay_type].some((v) => (v || '').toLowerCase().includes(q)));
  host.innerHTML = `
    <div class="page-header"><h1 class="page-title">Clay Library</h1>
      <button type="button" class="btn btn-primary btn-sm" id="cl-new">${icon('plus', 14)} Clay</button></div>
    <div class="search-row"><div class="search">${icon('search', 16)}
      <input type="text" id="cl-q" placeholder="Search clays…" value="${esc(state.search)}" aria-label="Search clays">
      <button type="button" class="search-clear" id="cl-q-clear" aria-label="Clear search" ${state.search ? '' : 'hidden'}>${icon('xCircle', 16)}</button></div></div>
    <div class="lb-list">${list.length
    ? `<div class="pj-grid">${list.map(card).join('')}</div>`
    : emptyHtml(q
      ? { icon: 'search', title: 'No matches', text: `Nothing matches "${state.search.trim()}".` }
      : { icon: 'stack', title: 'No clays yet', text: 'Tap + to add your first clay body' })}</div>`;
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
export function editClay(clay) {
  return new Promise((resolve) => {
    const st = { image: null, removePhoto: false, foodSafe: clay.is_food_safe !== false };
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
