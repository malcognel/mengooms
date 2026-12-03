// Sheets opened from the create forms: New Clay, New/Edit Kiln, New Glaze, Add Glaze Layer.
// Each opener resolves to the saved record (or null when cancelled).
import { Pack } from '../core/money.js?v=fdb1bdc1b9';
import { esc } from '../core/dom.js?v=fdb1bdc1b9';
import { Store } from '../core/store.js?v=fdb1bdc1b9';
import { Router } from '../core/router.js?v=fdb1bdc1b9';
import { Images } from '../core/images.js?v=fdb1bdc1b9';
import { Records } from '../data/records.js?v=fdb1bdc1b9';
import { Library } from '../data/library.js?v=fdb1bdc1b9';
import { layerDetail } from '../data/derive.js?v=fdb1bdc1b9';
import {
  CONES, CLAY_TYPES, FIRING_TYPES, GLAZE_METHODS, TIMED_METHODS, COATED_METHODS,
  DEFAULT_MATERIALS, MATERIAL_CATEGORIES, glazeLocationOptions,
} from '../data/constants.js?v=fdb1bdc1b9';
import { icon } from '../ui/icons.js?v=fdb1bdc1b9';
import { openSheet, openMenu, toast } from '../ui/overlay.js?v=fdb1bdc1b9';
import { toggle, segmented, bindSegmented, stepper, bindStepper, selectField } from '../ui/controls.js?v=fdb1bdc1b9';
import { openAiImport, aiButtonHtml, setInput } from '../ui/ai-import.js?v=fdb1bdc1b9';
import { oneOf, text } from '../core/ai.js?v=fdb1bdc1b9';
import { suppliersHtml, bindSuppliers, loadSuppliers, cleanSuppliers } from '../ui/suppliers.js?v=fdb1bdc1b9';
import { loadAlbum, albumHtml, bindAlbum, saveAlbum, addAlbumImage } from '../ui/album.js?v=fdb1bdc1b9';

const val = (root, id) => root.querySelector(`#${id}`).value.trim();

function photoField(prefix) {
  return `<div>
    <span class="field-label">PHOTO</span>
    <div class="photo-field" id="${prefix}-preview" hidden></div>
    <div class="photo-buttons">
      <button type="button" class="photo-btn" id="${prefix}-library">${icon('photo', 16)}<span>Library</span></button>
      <button type="button" class="photo-btn" id="${prefix}-camera">${icon('camera', 16)}<span>Camera</span></button>
    </div>
  </div>`;
}

function bindPhoto(root, prefix, state) {
  const preview = root.querySelector(`#${prefix}-preview`);
  const show = () => {
    preview.hidden = !state.image;
    preview.innerHTML = state.image
      ? `<img src="${state.image.preview}" alt=""><button type="button" class="photo-field-remove" aria-label="Remove photo">${icon('xCircle', 22)}</button>`
      : '';
    const remove = preview.querySelector('.photo-field-remove');
    if (remove) remove.onclick = () => { state.image = null; show(); };
  };
  state.redrawPhoto = show;
  const choose = async (capture) => {
    const file = await Images.pick({ capture });
    if (!file) return;
    try { state.image = await Images.fromFile(file); show(); } catch (e) { toast(e.message); }
  };
  root.querySelector(`#${prefix}-library`).onclick = () => choose(false);
  root.querySelector(`#${prefix}-camera`).onclick = () => choose(true);
}

/** Run a save inside a sheet; on failure keep it open and say why. */
async function saving(sheet, what, work) {
  sheet.setBusy(true);
  try { return await work(); } catch (e) {
    toast(`Could not save ${what}: ${e.message}`);
    sheet.setBusy(false);
    return false;
  }
}

export const LibrarySheets = {
  // ---------- New Clay ----------
  newClay() {
    return new Promise((resolve) => {
      const state = { album: loadAlbum('clay', {}, []), trackCost: false, foodSafe: true, costUnit: 'kg', suppliers: [] };
      openSheet({
        title: 'New Clay', confirmLabel: 'Save', size: 'large',
        body: `<div class="field-group">
          ${aiButtonHtml('nc-ai')}
          <div><label class="field-label" for="nc-name">NAME</label><input class="field" id="nc-name" placeholder="e.g. Standard 266"></div>
          <div class="field-row">
            <div><label class="field-label" for="nc-brand">BRAND</label><input class="field" id="nc-brand" placeholder="Standard, Laguna…"></div>
            <div><label class="field-label" for="nc-range">FIRING RANGE</label><input class="field" id="nc-range" placeholder="Cone 4–6"></div>
          </div>
          <div><label class="field-label" for="nc-type">CLAY TYPE</label>${selectField('nc-type', CLAY_TYPES, 'Stoneware')}</div>
          <div><label class="field-label" for="nc-cone">PRIMARY CONE</label>${selectField('nc-cone', CONES, 'Cone 6')}</div>
          <div class="field-row">
            <div><label class="field-label" for="nc-wet">COLOR (WET)</label><input class="field" id="nc-wet" placeholder="Dark Brown"></div>
            <div><label class="field-label" for="nc-fired">COLOR (FIRED)</label><input class="field" id="nc-fired" placeholder="Speckled Tan"></div>
          </div>
          <div><label class="field-label" for="nc-shrink">SHRINKAGE</label><input class="field" id="nc-shrink" placeholder="12%"></div>
          <div>
            <span class="field-label">MATERIAL COST</span>
            <div class="field-toggle"><span>Track cost for this clay</span>${toggle('nc-track', false)}</div>
            <div class="cost-line" id="nc-cost" hidden>
              <span class="unit">₫</span><input class="field" id="nc-cost-val" inputmode="decimal" placeholder="0">
              <span class="unit">for</span><input class="field" id="nc-cost-pack" inputmode="decimal" placeholder="1" value="1" aria-label="Pack size">
              ${segmented('nc-cost-unit', Pack.UNITS, 'kg')}
            </div>
          </div>
          ${suppliersHtml('nc-sup')}
          <div>
            <span class="field-label">FOOD SAFE</span>
            <div class="field-toggle"><span id="nc-food-label">Food Safe</span>${toggle('nc-food', true)}</div>
          </div>
          ${albumHtml('nc-album')}
          <div><label class="field-label" for="nc-notes">NOTES</label><textarea class="textarea" id="nc-notes"></textarea></div>
        </div>`,
        onMount(el, sheet) {
          sheet.setConfirmEnabled(false);
          const name = el.querySelector('#nc-name');
          name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
          el.querySelector('#nc-track').onchange = (e) => { state.trackCost = e.target.checked; el.querySelector('#nc-cost').hidden = !state.trackCost; };
          el.querySelector('#nc-food').onchange = (e) => {
            state.foodSafe = e.target.checked;
            el.querySelector('#nc-food-label').textContent = state.foodSafe ? 'Food Safe' : 'Not Food Safe';
          };
          bindSegmented(el, 'nc-cost-unit', (v) => { state.costUnit = v; });
          bindAlbum(el, 'nc-album', state.album);
          bindSuppliers(el, 'nc-sup', state.suppliers, Pack.UNITS);
          el.querySelector('#nc-ai').onclick = async () => {
            const r = await openAiImport('clay');
            if (!r) return;
            const f = r.fields;
            let n = 0;
            const put = (id, v) => { if (setInput(el, id, v)) n += 1; };
            put('nc-name', text(f.name)); put('nc-brand', text(f.brand)); put('nc-range', text(f.firing_range));
            put('nc-type', oneOf(f.clay_type, CLAY_TYPES)); put('nc-cone', oneOf(f.cone_temp, CONES));
            put('nc-wet', text(f.color_wet)); put('nc-fired', text(f.color_fired)); put('nc-shrink', text(f.shrinkage));
            if (typeof f.is_food_safe === 'boolean') {
              const t = el.querySelector('#nc-food');
              t.checked = f.is_food_safe;
              t.dispatchEvent(new Event('change', { bubbles: true }));
              n += 1;
            }
            if (typeof f.cost_per_unit === 'number' && f.cost_per_unit > 0) {
              const t = el.querySelector('#nc-track');
              t.checked = true;
              t.dispatchEvent(new Event('change', { bubbles: true }));
              put('nc-cost-val', f.cost_per_unit);
              const u = oneOf(f.cost_unit, ['lb', 'kg']);
              if (u) el.querySelector(`.segmented[data-name="nc-cost-unit"] [data-value="${u}"]`)?.click();
              n += 1;
            }
            const notes = text(f.notes);
            if (notes && !el.querySelector('#nc-notes').value.trim()) { el.querySelector('#nc-notes').value = notes; n += 1; }
            if (r.file && !state.album.items.length) {
              try { addAlbumImage(state.album, await Images.fromFile(r.file)); } catch { /* bỏ qua ảnh lỗi */ }
            }
            toast(n ? `Filled ${n} field${n === 1 ? '' : 's'}. Please check them.` : 'The AI found nothing to fill.');
          };
        },
        onCancel: () => resolve(null),
        onConfirm: (sheet) => saving(sheet, 'clay', async () => {
          const el = sheet.el;
          const clay = Records.clay({
            name: val(el, 'nc-name'), brand: val(el, 'nc-brand'), clay_type: val(el, 'nc-type'), cone_temp: val(el, 'nc-cone'),
            firing_range: val(el, 'nc-range'), color_wet: val(el, 'nc-wet'), color_fired: val(el, 'nc-fired'),
            shrinkage: val(el, 'nc-shrink'), is_food_safe: state.foodSafe, notes: val(el, 'nc-notes'), suppliers: state.suppliers,
          });
          if (state.album.items.length) {
            Object.assign(clay, await saveAlbum(state.album, clay.id));
          }
          await Store.save('clays', clay);
          const packFields = Pack.fields(val(el, 'nc-cost-val'), val(el, 'nc-cost-pack'), state.costUnit);
          if (state.trackCost && packFields) {
            await Store.save('material_costs', Records.materialCost({ material_name: clay.name, ...packFields, category: 'Clay' }));
          }
          resolve(clay);
          return true;
        }),
      });
    });
  },

  // ---------- New / Edit Kiln ----------
  kiln(existing = null) {
    return new Promise((resolve) => {
      const k = existing || {};
      const select = (id, options, value) => selectField(id, options, value, 'select-inline');
      openSheet({
        title: existing ? k.name || 'Kiln' : 'New Kiln', confirmLabel: 'Save',
        body: `
          <div class="section"><div class="section-title">Kiln</div>
            <div class="group"><div class="row"><input class="row-input left" id="nk-name" placeholder="Kiln Name" value="${esc(existing ? k.name : '')}"></div></div></div>
          <div class="section"><div class="section-title">Cone Temps</div>
            <div class="group">
              <div class="row"><span class="row-label">Bisque Cone</span><span class="row-value">${select('nk-bisque', CONES, k.bisque_cone_temp || 'Cone 06')}</span></div>
              <div class="row"><span class="row-label">Firing Cone</span><span class="row-value">${select('nk-firing', CONES, k.firing_cone_temp || 'Cone 6')}</span></div>
            </div></div>
          <div class="section"><div class="section-title">Firing</div>
            <div class="group">
              <div class="row"><span class="row-label">Firing Type</span><span class="row-value">${select('nk-type', FIRING_TYPES, k.firing_type || 'Oxidation')}</span></div>
              <div class="row"><span class="row-label">Kiln Type</span><span class="row-value"><input class="row-input" id="nk-kiln-type" placeholder="Electric, Gas…" value="${esc(existing ? k.default_kiln_type || '' : 'Electric')}"></span></div>
            </div></div>`,
        onCancel: () => resolve(null),
        onConfirm: (sheet) => saving(sheet, 'kiln', async () => {
          const el = sheet.el;
          const fields = {
            bisque_cone_temp: val(el, 'nk-bisque'), firing_cone_temp: val(el, 'nk-firing'), firing_type: val(el, 'nk-type'),
            default_kiln_type: val(el, 'nk-kiln-type'),
          };
          const rec = existing
            ? { ...Store.editable(existing), name: val(el, 'nk-name') || existing.name, default_cone_temp: fields.firing_cone_temp, ...fields }
            : Records.kiln({ name: val(el, 'nk-name') || 'My Kiln', ...fields, is_selected: true });
          await Store.save('studios', rec);
          // Only one kiln is active: a new one takes over from the others.
          if (!existing) {
            for (const other of await Store.list('studios')) {
              if (other.id !== rec.id && other.is_selected) await Store.save('studios', { ...Store.editable(other), is_selected: false });
            }
          }
          resolve(rec);
          return true;
        }),
      });
    });
  },

  // ---------- New Glaze ----------
  async newGlaze() {
    const materials = await Library.materials();
    return new Promise((resolve) => {
      const state = { album: loadAlbum('glaze', {}, []), foodSafe: false, tags: [], recipe: [], showRecipe: false, adding: false, custom: false, material: null, unit: 'g', trackCost: false, costUnit: 'ml', suppliers: [] };
      openSheet({
        title: 'New Glaze', confirmLabel: 'Save', size: 'large',
        body: `<div class="field-group">
          ${aiButtonHtml('ng-ai')}
          <div><label class="field-label" for="ng-name">NAME</label><input class="field" id="ng-name" placeholder="e.g. Malcolm Davis Shino"></div>
          <div class="field-row">
            <div><label class="field-label" for="ng-brand">BRAND</label><input class="field" id="ng-brand" placeholder="Amaco, Coyote…"></div>
            <div><label class="field-label" for="ng-code">GLAZE CODE</label><input class="field" id="ng-code" placeholder="Optional"></div>
          </div>
          <div><label class="field-label" for="ng-range">FIRING RANGE</label><input class="field" id="ng-range" placeholder="Cone 06–6"></div>
          <div><label class="field-label" for="ng-cone">PRIMARY CONE</label>${selectField('ng-cone', CONES, 'Cone 6')}</div>
          <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="ng-food-label">Not Food Safe</span>${toggle('ng-food', false)}</div></div>
          <div>
            <span class="field-label">TAGS</span>
            <div class="tags" id="ng-tags"></div>
            <div class="tag-input">
              <input class="field" id="ng-tag" placeholder="e.g. runny, matte, speckled">
              <button type="button" class="icon-link" id="ng-tag-add" aria-label="Add tag" disabled>${icon('plusCircle', 24)}</button>
            </div>
          </div>
          <div id="ng-recipe"></div>
          <div>
            <span class="field-label">COST</span>
            <div class="field-toggle"><span>Track cost for this glaze</span>${toggle('ng-track', false)}</div>
            <div id="ng-cost" hidden>
              <div class="cost-line">
                <span class="unit">₫</span><input class="field" id="ng-cost-val" inputmode="decimal" placeholder="0">
                <span class="unit">for</span><input class="field" id="ng-cost-pack" inputmode="decimal" placeholder="1" value="473" aria-label="Pack size">
                ${selectField('ng-cost-unit', Pack.GLAZE_UNITS, 'ml')}
              </div>
              <div class="caption">Price of one pack and its size, for example 250.000 ₫ for 473 ml, or 120.000 ₫ for 500 g of dry glaze.</div>
            </div>
          </div>
          ${suppliersHtml('ng-sup')}
          ${albumHtml('ng-album')}
          <div><label class="field-label" for="ng-notes">NOTES</label><textarea class="textarea" id="ng-notes"></textarea></div>
        </div>`,
        onMount(el, sheet) {
          sheet.setConfirmEnabled(false);
          const name = el.querySelector('#ng-name');
          name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
          el.querySelector('#ng-food').onchange = (e) => {
            state.foodSafe = e.target.checked;
            el.querySelector('#ng-food-label').textContent = state.foodSafe ? 'Food Safe' : 'Not Food Safe';
          };
          el.querySelector('#ng-track').onchange = (e) => { state.trackCost = e.target.checked; el.querySelector('#ng-cost').hidden = !state.trackCost; };
          bindAlbum(el, 'ng-album', state.album);
          bindSuppliers(el, 'ng-sup', state.suppliers, Pack.GLAZE_UNITS);
          bindTags(el, state);
          bindRecipe(el, state, materials);
          el.querySelector('#ng-ai').onclick = async () => {
            const r = await openAiImport('glaze');
            if (!r) return;
            const f = r.fields;
            let n = 0;
            const put = (id, v) => { if (setInput(el, id, v)) n += 1; };
            put('ng-name', text(f.name)); put('ng-brand', text(f.brand)); put('ng-code', text(f.code)); put('ng-range', text(f.firing_range));
            put('ng-cone', oneOf(f.cone_temp, CONES));
            if (typeof f.is_food_safe === 'boolean') {
              const t = el.querySelector('#ng-food');
              t.checked = f.is_food_safe;
              t.dispatchEvent(new Event('change', { bubbles: true }));
              n += 1;
            }
            const tags = [...new Set((f.tags || []).map((t) => text(t).toLowerCase()).filter(Boolean))].slice(0, 12);
            if (tags.length) { state.tags = [...new Set([...state.tags, ...tags])]; state.redrawTags(); n += 1; }
            const recipe = (f.recipe || [])
              .map((c) => ({ material_name: text(c.material_name), amount: Number(c.amount), unit: oneOf(c.unit, ['g', 'kg', 'lb', 'oz', 'wt%']) }))
              .filter((c) => c.material_name && c.amount > 0 && c.unit);
            if (recipe.length) { state.recipe = recipe; state.showRecipe = true; state.adding = false; state.redrawRecipe(); n += 1; }
            const notes = text(f.notes);
            if (notes && !el.querySelector('#ng-notes').value.trim()) { el.querySelector('#ng-notes').value = notes; n += 1; }
            if (r.file && !state.album.items.length) {
              try { addAlbumImage(state.album, await Images.fromFile(r.file)); } catch { /* bỏ qua ảnh lỗi */ }
            }
            toast(n ? `Filled ${n} field${n === 1 ? '' : 's'}. Please check them.` : 'The AI found nothing to fill.');
          };
        },
        onCancel: () => resolve(null),
        onConfirm: (sheet) => saving(sheet, 'glaze', async () => {
          const el = sheet.el;
          const glaze = Records.glaze({
            name: val(el, 'ng-name'), brand: val(el, 'ng-brand'), code: val(el, 'ng-code') || null, firing_range: val(el, 'ng-range'),
            cone_temp: val(el, 'ng-cone'), is_food_safe: state.foodSafe, notes: val(el, 'ng-notes'),
            tags_raw: state.tags.length ? state.tags.join(',') : null, suppliers: state.suppliers,
          });
          const f = state.trackCost && Pack.fields(val(el, 'ng-cost-val'), val(el, 'ng-cost-pack'), val(el, 'ng-cost-unit'));
          if (f) Object.assign(glaze, { cost_per_unit: f.cost_per_unit, cost_unit: f.unit, cost_price: f.pack_price, cost_pack: f.pack_size, cost_pack_unit: f.pack_unit });
          if (state.album.items.length) {
            Object.assign(glaze, await saveAlbum(state.album, glaze.id));
          }
          await Store.save('glazes', glaze);
          await saveRecipe(glaze, state.recipe, materials);
          resolve(glaze);
          return true;
        }),
      });
    });
  },

  // ---------- Edit Glaze (2026-12-03) ----------
  /**
   * Sửa nhanh men ngay ở Glaze Library, trong popup giống Edit Clay. Công thức, ảnh, test tile vẫn sửa ở trang men
   * (nút "Open full page"). Resolves true khi đã lưu.
   */
  async editGlaze(glaze) {
    if (!glaze) return false;
    const photos = await Store.list('photos').catch(() => []);
    return new Promise((resolve) => {
      const has = Number(glaze.cost_per_unit) > 0;
      const state = { album: loadAlbum('glaze', glaze, photos), foodSafe: !!glaze.is_food_safe, tags: (glaze.tags_raw || '').split(',').map((t) => t.trim()).filter(Boolean), trackCost: has, suppliers: loadSuppliers(glaze) };
      openSheet({
        title: 'Edit Glaze', confirmLabel: 'Save', size: 'large',
        body: `<div class="field-group">
          <div><label class="field-label" for="eg-name">NAME</label><input class="field" id="eg-name" placeholder="e.g. Malcolm Davis Shino" value="${esc(glaze.name)}"></div>
          <div class="field-row">
            <div><label class="field-label" for="eg-brand">BRAND</label><input class="field" id="eg-brand" placeholder="Amaco, Coyote…" value="${esc(glaze.brand)}"></div>
            <div><label class="field-label" for="eg-code">GLAZE CODE</label><input class="field" id="eg-code" placeholder="Optional" value="${esc(glaze.code)}"></div>
          </div>
          <div><label class="field-label" for="eg-range">FIRING RANGE</label><input class="field" id="eg-range" placeholder="Cone 06–6" value="${esc(glaze.firing_range)}"></div>
          <div><label class="field-label" for="eg-cone">PRIMARY CONE</label>${selectField('eg-cone', CONES, glaze.cone_temp || 'Cone 6')}</div>
          <div><span class="field-label">FOOD SAFE</span><div class="field-toggle"><span id="eg-food-label">${state.foodSafe ? 'Food Safe' : 'Not Food Safe'}</span>${toggle('eg-food', state.foodSafe)}</div></div>
          <div>
            <span class="field-label">TAGS</span>
            <div class="tags" id="ng-tags"></div>
            <div class="tag-input">
              <input class="field" id="ng-tag" placeholder="e.g. runny, matte, speckled">
              <button type="button" class="icon-link" id="ng-tag-add" aria-label="Add tag" disabled>${icon('plusCircle', 24)}</button>
            </div>
          </div>
          <div>
            <span class="field-label">COST</span>
            <div class="field-toggle"><span>Track cost for this glaze</span>${toggle('eg-track', has)}</div>
            <div id="eg-cost" ${has ? '' : 'hidden'}>
              <div class="cost-line">
                <span class="unit">₫</span><input class="field" id="eg-cost-val" inputmode="decimal" placeholder="0" value="${has ? esc(glaze.cost_price ?? glaze.cost_per_unit) : ''}">
                <span class="unit">for</span><input class="field" id="eg-cost-pack" inputmode="decimal" placeholder="1" value="${has ? esc(glaze.cost_pack ?? 1) : 473}" aria-label="Pack size">
                ${selectField('eg-cost-unit', Pack.GLAZE_UNITS, glaze.cost_pack_unit || glaze.cost_unit || 'ml')}
              </div>
              <div class="caption" id="eg-cost-per">${has ? `= ${esc(Pack.glazeUnitText(glaze, 50))}` : ''}</div>
            </div>
          </div>
          ${suppliersHtml('eg-sup')}
          ${albumHtml('eg-album')}
          <div><label class="field-label" for="eg-notes">NOTES</label><textarea class="textarea" id="eg-notes">${esc(glaze.notes)}</textarea></div>
          <button type="button" class="link-btn" id="eg-open">Open full page (recipe, results, test tiles)</button>
        </div>`,
        onMount(el, sheet) {
          const name = el.querySelector('#eg-name');
          name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
          sheet.setConfirmEnabled(!!name.value.trim());
          el.querySelector('#eg-food').onchange = (e) => {
            state.foodSafe = e.target.checked;
            el.querySelector('#eg-food-label').textContent = state.foodSafe ? 'Food Safe' : 'Not Food Safe';
          };
          el.querySelector('#eg-track').onchange = (e) => { state.trackCost = e.target.checked; el.querySelector('#eg-cost').hidden = !state.trackCost; };
          // Hiện ngay giá mỗi g hoặc ml khi gõ giá và cỡ gói.
          const per = () => {
            const f = Pack.fields(val(el, 'eg-cost-val'), val(el, 'eg-cost-pack'), val(el, 'eg-cost-unit'));
            el.querySelector('#eg-cost-per').textContent = f ? `= ${Pack.glazeUnitText({ cost_per_unit: f.cost_per_unit, cost_unit: f.unit }, 50)}` : '';
          };
          ['eg-cost-val', 'eg-cost-pack'].forEach((id) => { el.querySelector(`#${id}`).oninput = per; });
          el.querySelector('#eg-cost-unit').addEventListener('change', per);
          bindTags(el, state);
          state.redrawTags();
          bindAlbum(el, 'eg-album', state.album);
          bindSuppliers(el, 'eg-sup', state.suppliers, Pack.GLAZE_UNITS);
          el.querySelector('#eg-open').onclick = () => { sheet.close(); resolve(false); Router.navigate(`#glaze/${glaze.id}`); };
        },
        onCancel: () => resolve(false),
        onConfirm: (sheet) => saving(sheet, 'glaze', async () => {
          const el = sheet.el;
          const f = state.trackCost && Pack.fields(val(el, 'eg-cost-val'), val(el, 'eg-cost-pack'), val(el, 'eg-cost-unit'));
          const cost = f ? { cost_per_unit: f.cost_per_unit, cost_unit: f.unit, cost_price: f.pack_price, cost_pack: f.pack_size, cost_pack_unit: f.pack_unit }
            : { cost_per_unit: null, cost_unit: null, cost_price: null, cost_pack: null, cost_pack_unit: null };
          // Album (2026-12-03): bìa từ album thay cho ảnh mượn từ món (display_photo_project_id).
          const pics = await saveAlbum(state.album, glaze.id);
          if (pics.display_thumbnail_path) pics.display_photo_project_id = null;
          await Store.save('glazes', {
            ...Store.editable(glaze), ...pics, name: val(el, 'eg-name'), brand: val(el, 'eg-brand'), code: val(el, 'eg-code') || null,
            firing_range: val(el, 'eg-range'), cone_temp: val(el, 'eg-cone'), is_food_safe: state.foodSafe,
            tags_raw: state.tags.length ? state.tags.join(',') : null, notes: el.querySelector('#eg-notes').value, suppliers: cleanSuppliers(state.suppliers), ...cost,
          });
          resolve(true);
          return true;
        }),
      });
    });
  },

  // ---------- Add Glaze Layer ----------
  /**
   * `pending` is mutated in place: [{ glaze, location, method, dipTimeSeconds, coats, notes }].
   * editIndex (2026-12-03): sửa đúng một lớp đã thêm; sheet nạp sẵn lớp đó, Save thay lớp ở vị trí cũ, Cancel không đổi gì.
   */
  glazeLayers({ glazes, pending, forTile = false, editIndex = null }) {
    return new Promise((resolve) => {
      const fresh = () => ({ glaze: null, location: 'All Over', method: 'Brush', dip: 3, coats: 1, notes: '', added: false });
      const editing = Number.isInteger(editIndex) && pending[editIndex];
      const st = fresh();
      if (editing) {
        const l = pending[editIndex];
        Object.assign(st, { glaze: l.glaze, location: l.location, method: l.method, dip: l.dipTimeSeconds || 3, coats: l.coats || 1, notes: l.notes || '' });
      }
      let sheet;

      const render = () => {
        const root = sheet.el.querySelector('#gl-root');
        const timed = TIMED_METHODS.includes(st.method);
        const coated = COATED_METHODS.includes(st.method);
        const detail = (l) => (forTile
          ? layerDetail({ method: l.method, dip_time_seconds: l.dipTimeSeconds, coats: l.coats, location: l.location })
          : `${l.method} · ${l.location}`);
        root.innerHTML = `
          ${pending.length && !editing ? `<div class="section"><div class="section-title">Added Glazes</div><div class="group">${pending.map((l, i) => `
            <div class="row"><span class="added-layer"><strong>${esc(l.glaze.name)}</strong><span>${esc(detail(l))}</span></span>
            <button type="button" class="icon-link muted" data-edit="${i}" aria-label="Edit ${esc(l.glaze.name)}">${icon('pencil', 18)}</button>
            <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove ${esc(l.glaze.name)}">${icon('xCircle', 20)}</button></div>`).join('')}</div></div>` : ''}
          <div class="section"><div class="section-title">${pending.length && !editing ? 'Add Another Layer' : 'Glaze'}</div>
            <div class="group">${glazes.length ? `
              <div class="row"><span class="row-label">Glaze</span><span class="row-value">
                <button type="button" class="picker ${st.glaze ? '' : 'is-placeholder'}" id="gl-glaze"><span class="picker-text">${esc(st.glaze ? st.glaze.name : 'Select a glaze…')}</span>${icon('chevrons', 12)}</button></span></div>
              <div class="row"><button type="button" class="link-btn" id="gl-new">${icon('plusCircle', 16)}<span>Add New Glaze</span></button></div>`
    : `<div class="row"><button type="button" class="link-btn" id="gl-new">${icon('plusCircle', 16)}<span>Create Your First Glaze</span></button></div>`}</div></div>
          <div class="section"><div class="section-title">Application</div>
            <div class="group group-pad">
              <span class="caption">Location</span>
              <div class="chips">${glazeLocationOptions(st.location).map((l) => `<button type="button" class="chip ${l === st.location ? 'active' : ''}" style="${l === st.location ? 'background:var(--cobalt)' : ''}" data-loc="${esc(l)}">${esc(l)}</button>`).join('')}</div>
              <span class="caption">Method</span>
              <div class="chips">${GLAZE_METHODS.map((m) => `<button type="button" class="chip ${m === st.method ? 'active' : ''}" style="${m === st.method ? 'background:var(--terracotta)' : ''}" data-method="${m}">${m}</button>`).join('')}</div>
            </div></div>
          <div class="section"><div class="section-title">${timed ? 'Timing' : 'Coats'}</div>
            <div class="group">
              ${timed ? `<div class="row"><span>Hold Time</span><span class="row-value"><span class="unit">${st.dip} sec</span>${stepper('gl-dip', st.dip, 1, 60)}</span></div>` : ''}
              ${coated ? `<div class="row"><span>Coats</span><span class="row-value"><span class="unit">${st.coats}</span>${stepper('gl-coats', st.coats, 1, 10)}</span></div>` : ''}
            </div></div>
          <div class="section"><div class="section-title">Notes</div>
            <div class="group group-pad">
              <textarea class="textarea" id="gl-notes" rows="2" placeholder="Application notes…">${esc(st.notes)}</textarea>
              ${st.glaze && !editing ? `<button type="button" class="link-btn link-btn--medium" id="gl-next-inline">${icon('plusCircle', 16)}<span>Add &amp; Next Layer</span></button>` : ''}
            </div></div>`;

        sheet.setConfirmEnabled(!!st.glaze);
        const nextBtn = sheet.el.querySelector('#gl-add-next');
        if (nextBtn) nextBtn.disabled = !st.glaze;
        if (!editing) sheet.setCancelLabel(st.added ? 'Skip' : 'Cancel');

        root.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { pending.splice(+b.dataset.rm, 1); render(); }; });
        // Bút chì (2026-12-03): mở popup sửa riêng lớp đã thêm, chồng lên sheet này.
        root.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = async () => { await this.glazeLayers({ glazes, pending, forTile, editIndex: +b.dataset.edit }); render(); }; });
        root.querySelectorAll('[data-loc]').forEach((b) => { b.onclick = () => { st.location = b.dataset.loc; render(); }; });
        root.querySelectorAll('[data-method]').forEach((b) => { b.onclick = () => { st.method = b.dataset.method; render(); }; });
        const notes = root.querySelector('#gl-notes');
        if (notes) notes.oninput = (e) => { st.notes = e.target.value; };
        bindStepper(root, 'gl-dip', 1, 60, (v) => { st.dip = v; render(); });
        bindStepper(root, 'gl-coats', 1, 10, (v) => { st.coats = v; render(); });
        const pick = root.querySelector('#gl-glaze');
        if (pick) pick.onclick = () => openMenu(pick, [{ items: glazes.map((g) => ({
          label: g.name, sublabel: g.brand || '', selected: st.glaze?.id === g.id, onSelect: () => { st.glaze = g; render(); },
        })) }]);
        root.querySelector('#gl-new').onclick = async () => {
          const g = await this.newGlaze();
          if (!g) return;
          glazes.push(g);
          glazes.sort((a, b) => a.name.localeCompare(b.name));
          st.glaze = g;
          render();
        };
        const inline = root.querySelector('#gl-next-inline');
        if (inline) inline.onclick = () => addLayer(true);
      };

      const addLayer = (another) => {
        if (!st.glaze) return;
        if (editing) {
          pending[editIndex] = { ...pending[editIndex], glaze: st.glaze, location: st.location, method: st.method, dipTimeSeconds: st.dip, coats: st.coats, notes: st.notes };
          sheet.close();
          resolve(pending);
          return;
        }
        pending.push({ glaze: st.glaze, location: st.location, method: st.method, dipTimeSeconds: st.dip, coats: st.coats, notes: st.notes });
        if (another) {
          toast(`Added ${st.glaze.name}`);
          Object.assign(st, fresh(), { added: true });
          render();
        } else {
          sheet.close();
          resolve(pending);
        }
      };

      sheet = openSheet({
        title: editing ? 'Edit Glaze Layer' : 'Add Glaze Layer', body: '<div id="gl-root"></div>', confirmLabel: editing ? 'Save' : 'Add', size: 'large',
        extraHeader: editing ? '' : '<button type="button" class="sheet-btn" id="gl-add-next">Add &amp; Next</button>',
        onCancel: () => resolve(pending),
        onConfirm: () => { addLayer(false); return false; },
      });
      const nextHdr = sheet.el.querySelector('#gl-add-next');
      if (nextHdr) nextHdr.onclick = () => addLayer(true);
      render();
    });
  },
};

// ---------- New Glaze helpers ----------
function bindTags(el, state) {
  const input = el.querySelector('#ng-tag');
  const add = el.querySelector('#ng-tag-add');
  const draw = () => {
    el.querySelector('#ng-tags').innerHTML = state.tags.map((t) => `<span class="tag">${esc(t)}<button type="button" data-tag="${esc(t)}" aria-label="Remove ${esc(t)}">${icon('close', 10)}</button></span>`).join('');
    el.querySelectorAll('[data-tag]').forEach((b) => { b.onclick = () => { state.tags = state.tags.filter((x) => x !== b.dataset.tag); draw(); }; });
  };
  state.redrawTags = draw;
  const addTag = () => {
    const t = input.value.trim().toLowerCase();
    if (!t || state.tags.includes(t)) return;
    state.tags.push(t);
    input.value = '';
    add.disabled = true;
    draw();
  };
  input.oninput = () => { add.disabled = !input.value.trim(); };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } };
  add.onclick = addTag;
}

function materialMenu(anchor, materials, selected, onPick) {
  const sections = MATERIAL_CATEGORIES.map((cat) => ({
    title: cat,
    items: materials.filter((m) => (m.category || 'Other') === cat && m.is_enabled !== false)
      .map((m) => ({ label: m.name, selected: m.name === selected, onSelect: () => onPick(m.name) })),
  }));
  openMenu(anchor, sections, { align: 'left' });
}

function bindRecipe(el, state, materials) {
  const host = el.querySelector('#ng-recipe');
  const draw = () => {
    const rows = state.recipe.map((c, i) => `<div class="row"><span>${esc(c.material_name)}</span><span class="row-value"><span class="unit">${c.amount} ${esc(c.unit)}</span>
      <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove ${esc(c.material_name)}">${icon('minusCircle', 20)}</button></span></div>`).join('');
    const adder = state.adding ? `<div class="recipe-add">
        <div class="recipe-line">
          ${state.custom
    ? '<input class="field" id="ng-mat-custom" placeholder="Material name…">'
    : `<button type="button" class="field menu-btn" id="ng-mat">${esc(state.material || 'Select material…')} ${icon('chevronDown', 12)}</button>`}
          <button type="button" class="link-btn" id="ng-mat-mode">${state.custom ? 'List' : 'Custom'}</button>
        </div>
        <div class="recipe-line">
          <input class="field" id="ng-amt" inputmode="decimal" placeholder="0" style="max-width:100px">
          <select class="field" id="ng-unit" style="max-width:90px">${['g', 'kg', 'lb', 'oz', 'wt%'].map((u) => `<option ${u === state.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
          <button type="button" class="icon-link" id="ng-amt-add" aria-label="Add ingredient" disabled>${icon('plusCircle', 26)}</button>
        </div>
        <button type="button" class="link-btn" id="ng-add-cancel">Cancel</button>
      </div>` : `<button type="button" class="link-btn link-btn--medium" id="ng-add-open">${icon('plusCircle', 16)}<span>Add Ingredient</span></button>`;
    host.innerHTML = `
      <button type="button" class="disclosure" id="ng-recipe-toggle" aria-expanded="${state.showRecipe}">
        <span class="field-label" style="margin:0">RECIPE</span>${state.recipe.length ? `<span class="count">${state.recipe.length}</span>` : ''}
        ${icon(state.showRecipe ? 'chevronDown' : 'chevronRight', 14)}
      </button>
      ${state.showRecipe ? `<div class="recipe">${state.recipe.length ? `<div class="group">${rows}</div>` : '<div class="caption">No recipe components yet. Tap below to add.</div>'}${adder}</div>` : ''}`;
    host.querySelector('#ng-recipe-toggle').onclick = () => { state.showRecipe = !state.showRecipe; draw(); };
    host.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { state.recipe.splice(+b.dataset.rm, 1); draw(); }; });
    const open = host.querySelector('#ng-add-open');
    if (open) open.onclick = () => { state.adding = true; draw(); };
    if (!state.adding) return;
    const amt = host.querySelector('#ng-amt');
    const add = host.querySelector('#ng-amt-add');
    const custom = host.querySelector('#ng-mat-custom');
    const pendingName = () => (state.custom ? custom?.value.trim() || '' : state.material || '');
    const sync = () => { add.disabled = !pendingName() || !(parseFloat(amt.value) > 0); };
    amt.oninput = sync;
    if (custom) custom.oninput = sync;
    host.querySelector('#ng-unit').onchange = (e) => { state.unit = e.target.value; };
    host.querySelector('#ng-mat-mode').onclick = () => { state.custom = !state.custom; state.material = null; draw(); };
    host.querySelector('#ng-add-cancel').onclick = () => { state.adding = false; draw(); };
    const matBtn = host.querySelector('#ng-mat');
    if (matBtn) matBtn.onclick = () => materialMenu(matBtn, materials, state.material, (name) => { state.material = name; draw(); });
    add.onclick = () => {
      state.recipe.push({ material_name: pendingName(), amount: parseFloat(amt.value), unit: state.unit });
      state.material = null;
      draw();
    };
    sync();
  };
  state.redrawRecipe = draw;
  draw();
}

/** Save recipe rows; ingredients not yet in the material list are added to it. */
async function saveRecipe(glaze, recipe, materials) {
  const known = new Set([...materials.filter((m) => !m.virtual).map((m) => m.name.toLowerCase()), ...DEFAULT_MATERIALS.map(([n]) => n.toLowerCase())]);
  let order = materials.filter((m) => !m.virtual).reduce((m, x) => Math.max(m, x.sort_order || 0), DEFAULT_MATERIALS.length);
  for (let i = 0; i < recipe.length; i++) {
    const c = recipe[i];
    await Store.save('glaze_recipe_components', Records.recipeComponent({ glaze_id: glaze.id, material_name: c.material_name, amount: c.amount, unit: c.unit, sequence: i }));
    if (!known.has(c.material_name.toLowerCase())) {
      known.add(c.material_name.toLowerCase());
      order += 1;
      await Store.save('glaze_component_materials', Records.componentMaterial({ name: c.material_name, category: 'Other', sort_order: order }));
    }
  }
}
