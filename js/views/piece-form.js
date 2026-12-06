// New / Edit Piece and New / Edit Collection. One implementation; `kind` switches the collection-only parts
// (quantity, per-item section, "all the same" toggles).
import { esc } from '../core/dom.js?v=1a8e3a7010';
import { Store } from '../core/store.js?v=1a8e3a7010';
import { Router } from '../core/router.js?v=1a8e3a7010';
import { Images } from '../core/images.js?v=1a8e3a7010';
import { Prefs } from '../core/prefs.js?v=1a8e3a7010';
import { Records, uuid } from '../data/records.js?v=1a8e3a7010';
import { Library } from '../data/library.js?v=1a8e3a7010';
import { FiringCost } from '../data/firing-cost.js?v=1a8e3a7010';
import { sortIndex } from '../data/derive.js?v=1a8e3a7010';
import {
  CONES, FORMING_METHODS, KILN_TYPES, STAGE_COLOR_VAR, TIMED_METHODS, COATED_METHODS,
} from '../data/constants.js?v=1a8e3a7010';
import { icon } from '../ui/icons.js?v=1a8e3a7010';
import { methodPrefix } from '../ui/method-icons.js?v=1a8e3a7010';
import { glazeThumbSlot, fillGlazeThumbs } from '../ui/mat-chips.js?v=1a8e3a7010';
import { openMenu, closeMenu, alertDialog, toast } from '../ui/overlay.js?v=1a8e3a7010';
import { editPendingImage } from '../ui/photo-editor.js?v=1a8e3a7010';
import { removeListItem, bindPasteImages } from '../ui/photo-tools.js?v=1a8e3a7010';
import { segmented, bindSegmented, toggle, num, fmtNum } from '../ui/controls.js?v=1a8e3a7010';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js?v=1a8e3a7010';
import { GlazeUsage } from '../data/glaze-usage.js?v=1a8e3a7010';
import { formInfo, SHAPE_LABELS } from '../data/forms.js?v=1a8e3a7010';
import { mount, loadingHtml, errorHtml } from './support.js?v=1a8e3a7010';
import { LibrarySheets } from './library-sheets.js?v=1a8e3a7010';

const blankItem = () => ({ pounds: null, ounces: null, kg: null, l: null, w: null, h: null, image: null });

function createForm(kind) {
  const isCol = kind === 'collection';
  const prefix = isCol ? '#collection/' : '#project/';
  let host = null;
  let s = null;

  const q = (sel) => host.querySelector(sel);
  const stage = () => s.stages.find((c) => c.id === s.stageId) || null;
  const stageAtOrPast = (base) => !!stage() && stage().sort_order >= sortIndex(s.stages, base);

  // ---------- Setup ----------
  async function load(id) {
    const [clays, kilns, glazes, stages] = await Promise.all([Library.clays(), Library.kilns(), Library.glazes(), Library.stages()]);
    const visible = stages.filter((c) => c.is_visible !== false);
    const first = visible.find((c) => c.base_name === 'Project') || visible[0];
    const existing = id ? await Store.get(isCol ? 'collections' : 'projects', id) : null;
    if (id && !existing) throw new Error('This item no longer exists.');
    const e = existing || {};
    s = {
      existing, clays, kilns, glazes, stages, visible,
      name: e.name || '', form: e.form || '', clayBody: e.clay_body || '',
      clay: clays.find((c) => c.name === e.clay_body) || null,
      method: e.forming_method || 'Wheel Thrown', location: e.location || '', notes: e.notes || '',
      quantity: e.quantity || 2,
      kiln: existing ? kilns.find((k) => k.name === e.studio_name) || null : Library.defaultKiln(kilns),
      stageId: first?.id ?? null, pending: [], firingCone: '', kilnType: '',
      weightUnit: e.weight_unit || 'kg', pounds: e.weight_pounds || null, ounces: e.weight_ounces || null, kg: e.weight_kg || null,
      allWeightsSame: e.all_weights_same !== false,
      dimUnit: e.dim_unit || 'cm', dimL: e.dim_length || null, dimW: e.dim_width || null, dimH: e.dim_height || null, glazeArea: e.glaze_area_cm2 || null,
      dimStage: e.dim_stage === 'fired' ? 'fired' : 'wet', weightStage: e.weight_stage === 'fired' ? 'fired' : 'wet',
      wall: e.wall_cm || null, base: e.base_cm || null, hasHandle: e.has_handle ?? null, singleFire: typeof e.single_fire === 'boolean' ? e.single_fire : null, firingProvider: e.firing_provider_id || null,
      handleL: e.handle_l_cm || null, handleW: e.handle_w_cm || null, handleT: e.handle_t_cm || null, handleG: e.handle_weight_g || null,
      allDimsSame: e.all_dimensions_same !== false,
      image: null, items: [], saving: false,
    };
    if (!existing) applyDefaults();
    syncItems();
  }

  /** Settings > Defaults: default clay and forming method. */
  function applyDefaults() {
    const def = Library.defaultClay(s.clays);
    if (def) { s.clayBody = def.name; if (def.clay) s.clay = def.clay; }
    const m = Prefs.get('onboardingDefaultFormingMethod');
    if (FORMING_METHODS.includes(m)) s.method = m;
  }

  function syncItems() {
    while (s.items.length < s.quantity) s.items.push(blankItem());
    s.items.length = s.quantity;
  }

  // ---------- Render ----------
  function renderForm() {
    const editing = !!s.existing;
    const title = `${editing ? 'Edit' : 'New'} ${isCol ? 'Collection' : 'Piece'}`;
    host.innerHTML = `
      <div class="detail-header form-header">
        <button type="button" class="sheet-btn" id="pf-cancel">Cancel</button>
        <div class="sheet-title">${title}</div>
        <button type="button" class="sheet-btn sheet-btn--confirm" id="pf-save">Save</button>
      </div>
      <div class="form-stack">
        ${editing ? '' : '<div id="pf-photo"></div>'}
        <div class="group" id="pf-details"></div>
        <div class="group" id="pf-weight"></div>
        <div class="group" id="pf-dims"></div>
        <div class="group" id="pf-shape"></div>
        ${isCol ? '<div id="pf-items"></div>' : ''}
        ${editing ? '' : '<div class="group group-pad" id="pf-stage"></div><div id="pf-glazes"></div><div id="pf-firing"></div>'}
        <div class="group group-pad">
          <span class="card-title">Notes</span>
          <textarea class="textarea" id="pf-notes" aria-label="Notes">${esc(s.notes)}</textarea>
        </div>
      </div>`;
    q('#pf-cancel').onclick = () => Router.navigate(editing ? prefix + s.existing.id : '#projects');
    q('#pf-save').onclick = save;
    q('#pf-notes').oninput = (e) => { s.notes = e.target.value; };
    if (!editing) { renderPhoto(); renderStage(); renderGlazes(); renderFiring(); }
    renderDetails();
    renderWeight();
    renderDims();
    renderShape();
    if (isCol) renderItems();
    updateSave();
  }

  function updateSave() {
    const btn = q('#pf-save');
    if (btn) btn.disabled = !s.name.trim() || s.saving;
  }

  // --- photo
  function renderPhoto() {
    const box = q('#pf-photo');
    if (!box) return;
    box.innerHTML = s.image
      ? `<div class="photo-area has-photo"><img src="${s.image.preview}" alt="Selected photo">
          <button type="button" class="photo-change" id="pf-photo-change" aria-label="Change photo">${icon('swapCamera', 18)}</button></div>`
      : `<div class="photo-area">${icon('camera', 34)}
          <div class="photo-actions">
            <button type="button" id="pf-lib">${icon('photo', 16)}<span>Library</span></button>
            <button type="button" id="pf-cam">${icon('camera', 16)}<span>Camera</span></button>
          </div><span class="caption">or drop a photo here</span></div>`;
    const choose = async (capture) => { const f = await Images.pick({ capture }); if (f) await setPhoto(f); };
    bindPasteImages(host, (files) => setPhoto(files[0]), { enabled: () => !s.saving }); // dán ảnh Ctrl+V (2026-12-03)
    const lib = box.querySelector('#pf-lib');
    if (lib) lib.onclick = () => choose(false);
    const cam = box.querySelector('#pf-cam');
    if (cam) cam.onclick = () => choose(true);
    const change = box.querySelector('#pf-photo-change');
    if (change) change.onclick = () => openMenu(change, [{ items: [
      { label: 'Photo Library', onSelect: () => choose(false) },
      { label: 'Take Photo', onSelect: () => choose(true) },
      ...(s.image?.original ? [{ label: 'Restore original', onSelect: () => { s.image = s.image.original; renderPhoto(); } }] : []),
      { label: 'Edit Photo', onSelect: async () => { try { const nu = await editPendingImage(s.image); if (nu) { s.image = nu; renderPhoto(); } } catch (e) { toast(e.message); } } },
    ] }]);
    const area = box.querySelector('.photo-area');
    area.ondragover = (e) => { e.preventDefault(); area.classList.add('drag-over'); };
    area.ondragleave = () => area.classList.remove('drag-over');
    area.ondrop = async (e) => {
      e.preventDefault();
      area.classList.remove('drag-over');
      const f = e.dataTransfer.files?.[0];
      if (f) await setPhoto(f);
    };
  }

  async function setPhoto(file) {
    try { s.image = await Images.fromFile(file, 200); renderPhoto(); } catch (e) { toast(e.message); }
  }

  // --- details
  const kilnLabel = (k) => `${k.name} · ${k.firing_cone_temp}`;

  function renderDetails() {
    const box = q('#pf-details');
    const clayControl = s.clays.length
      ? `<button type="button" class="picker ${s.clay ? 'is-dark' : 'is-placeholder'}" id="pf-clay"><span class="picker-text">${esc(s.clay ? s.clay.name : s.clayBody || 'Select…')}</span>${icon('chevrons', 11)}</button>`
      : `<input class="row-input" id="pf-clay-text" placeholder="Stoneware…" value="${esc(s.clayBody)}" aria-label="Clay body">`;
    const kilnControl = s.kilns.length
      ? `<button type="button" class="picker" id="pf-kiln"><span class="picker-text">${esc(s.kiln ? kilnLabel(s.kiln) : 'None')}</span>${icon('chevrons', 11)}</button>`
      : '<button type="button" class="link-btn" id="pf-kiln-create">Create a Kiln</button>';
    box.innerHTML = `
      <div class="row"><label class="row-label" for="pf-name">Name</label><span class="row-value"><input class="row-input" id="pf-name" placeholder="${isCol ? 'e.g. Ramen Bowl Set' : 'e.g. Ramen Bowl'}" value="${esc(s.name)}" maxlength="120"></span></div>
      ${isCol ? `<div class="row"><span class="row-label">Quantity</span><span class="row-value"><span class="stepper">
        <button type="button" class="stepper-btn minus" id="pf-qty-minus" aria-label="Decrease quantity" ${s.quantity <= 1 ? 'disabled' : ''}>${icon('minusCircle', 24)}</button>
        <span class="stepper-value" id="pf-qty">${s.quantity}</span>
        <button type="button" class="stepper-btn plus" id="pf-qty-plus" aria-label="Increase quantity">${icon('plusCircle', 24)}</button></span></span></div>` : ''}
      <div class="row"><span class="row-label">Form</span><span class="row-value">${formPickerHtml('pf-form', s.form)}</span></div>
      <div class="row"><span class="row-label">Clay Body</span><span class="row-value">${clayControl}<button type="button" class="icon-link" id="pf-clay-new" aria-label="New clay">${icon('plusCircle', 22)}</button></span></div>
      <div class="row"><span class="row-label">Method</span><span class="row-value"><button type="button" class="picker" id="pf-method"><span class="picker-text">${esc(s.method)}</span>${icon('chevrons', 11)}</button></span></div>
      <div class="row"><label class="row-label" for="pf-loc">Location</label><span class="row-value"><input class="row-input" id="pf-loc" placeholder="${isCol ? 'Studio shelf…' : 'Studio shelf 3…'}" value="${esc(s.location)}"></span></div>
      <div class="row"><span class="row-label">Kiln</span><span class="row-value">${kilnControl}</span></div>
      ${FiringCost.providers().length > 1 ? `<div class="row"><span class="row-label">Firing provider</span><span class="row-value"><button type="button" class="picker" id="pf-fprov"><span class="picker-text">${esc(FiringCost.provider(s.firingProvider).name)}</span>${icon('chevrons', 11)}</button></span></div>` : ''}
      <div class="row"><span class="grow"><span>Single firing</span><span class="caption">Glaze fired on raw clay, no bisque firing in the cost</span></span>${toggle('pf-single', s.singleFire ?? FiringCost.rules(s.firingProvider).singleFire)}</div>`;
    q('#pf-single').onchange = (e) => { s.singleFire = e.target.checked; };
    const fprov = q('#pf-fprov');
    if (fprov) fprov.onclick = () => openMenu(fprov, [{ items: FiringCost.providers().map((x) => ({ label: x.name, selected: x.id === FiringCost.provider(s.firingProvider).id, onSelect: () => { s.firingProvider = x.id; fprov.querySelector('.picker-text').textContent = x.name; if (s.singleFire == null) q('#pf-single').checked = FiringCost.rules(x.id).singleFire; } })) }]);

    q('#pf-name').oninput = (e) => { s.name = e.target.value; updateSave(); };
    bindFormPicker(q('#pf-form').parentElement, 'pf-form', () => s.form, (v) => { s.form = v; renderDims(); renderShape(); });
    q('#pf-loc').oninput = (e) => { s.location = e.target.value; };
    const clayText = q('#pf-clay-text');
    if (clayText) clayText.oninput = (e) => { s.clayBody = e.target.value; };
    if (isCol) {
      q('#pf-qty-minus').onclick = () => { if (s.quantity > 1) { s.quantity -= 1; onQuantity(); } };
      q('#pf-qty-plus').onclick = () => { s.quantity += 1; onQuantity(); };
    }
    q('#pf-clay-new').onclick = async () => {
      const clay = await LibrarySheets.newClay();
      if (!clay) return;
      s.clays.push(clay);
      s.clays.sort((a, b) => a.name.localeCompare(b.name));
      selectClay(clay);
    };
    const clayBtn = q('#pf-clay');
    if (clayBtn) clayBtn.onclick = () => openMenu(clayBtn, Library.claySections(s.clays, (c) => s.clay?.id === c.id, selectClay));
    const methodBtn = q('#pf-method');
    methodBtn.onclick = () => openMenu(methodBtn, [{ items: FORMING_METHODS.map((m) => ({
      label: m, selected: m === s.method, onSelect: () => { s.method = m; renderDetails(); },
    })) }]);
    const kilnBtn = q('#pf-kiln');
    if (kilnBtn) kilnBtn.onclick = () => openMenu(kilnBtn, Library.kilnSections(s.kilns, s.kiln, (k) => {
      s.kiln = k;
      renderDetails();
      if (!isCol && s.clay) checkConeMismatch(s.clay);
    }));
    const create = q('#pf-kiln-create');
    if (create) create.onclick = async () => {
      const k = await LibrarySheets.kiln();
      if (!k) return;
      s.kilns.push(k);
      s.kiln = k;
      renderDetails();
    };
  }

  function selectClay(clay) {
    s.clay = clay;
    s.clayBody = clay.name;
    Library.markClayUsed(clay);
    renderDetails();
    renderDims();
    if (!isCol) checkConeMismatch(clay);
  }

  function checkConeMismatch(clay) {
    const k = s.kiln;
    if (!k || !clay.cone_temp || clay.cone_temp === k.firing_cone_temp) return;
    alertDialog({
      title: 'Cone Mismatch',
      message: `"${clay.name}" is rated for ${clay.cone_temp}, but your studio "${k.name}" fires at ${k.firing_cone_temp}. This could affect the final result.`,
      buttons: [{ label: 'Continue Anyway', role: 'cancel' }],
    });
  }

  function onQuantity() {
    syncItems();
    renderDetails();
    renderWeight();
    renderDims();
    renderItems();
    q(s.quantity > 1 ? '#pf-qty-minus' : '#pf-qty-plus')?.focus();
  }

  // --- weight
  function renderWeight() {
    const box = q('#pf-weight');
    const showToggle = isCol && s.quantity > 1;
    const showShared = !isCol || s.allWeightsSame || s.quantity <= 1;
    box.innerHTML = `
      <div class="row row-header"><span>Weight</span>${segmented('pf-wunit', ['kg', 'lb'], s.weightUnit)}</div>
      <div class="row"><span class="grow">Weighed</span>${segmented('pf-wstage', [{ value: 'wet', label: 'Wet' }, { value: 'fired', label: 'Fired' }], s.weightStage)}</div>
      ${s.weightStage === 'fired' && !(GlazeUsage.geometry().weightLoss > 0) ? '<div class="section-footer">Set "Weight lost wet → fired" in Settings › Glaze Usage Rules so the clay cost can use this weight.</div>' : ''}
      ${showToggle ? `<div class="row"><span class="grow">All weights the same</span>${toggle('pf-wsame', s.allWeightsSame)}</div>` : ''}
      ${showShared ? (s.weightUnit === 'lb'
    ? `<div class="row"><span class="row-value">
        <input class="row-input num" id="pf-lb" inputmode="numeric" placeholder="0" value="${fmtNum(s.pounds)}" aria-label="Pounds"><span class="unit">lb</span><span class="vsep"></span>
        <input class="row-input num" id="pf-oz" inputmode="numeric" placeholder="0" value="${fmtNum(s.ounces)}" aria-label="Ounces"><span class="unit">oz</span></span></div>`
    : `<div class="row"><span class="row-value"><input class="row-input num" id="pf-kg" inputmode="decimal" placeholder="0" value="${fmtNum(s.kg)}" aria-label="Kilograms"><span class="unit">kg</span></span></div>`) : ''}`;
    bindSegmented(box, 'pf-wunit', (u) => {
      if (!isCol) convertWeight(s.weightUnit, u);
      s.weightUnit = u;
      renderWeight();
      if (isCol) renderItems();
    });
    bindSegmented(box, 'pf-wstage', (v) => { s.weightStage = v; renderWeight(); });
    const same = box.querySelector('#pf-wsame');
    if (same) same.onchange = () => { s.allWeightsSame = same.checked; renderWeight(); renderItems(); };
    const bind = (id, key, whole) => {
      const input = box.querySelector(`#${id}`);
      if (input) input.oninput = () => { const n = num(input.value); s[key] = n === null ? null : whole ? Math.trunc(n) : n; };
    };
    bind('pf-lb', 'pounds', true);
    bind('pf-oz', 'ounces', true);
    bind('pf-kg', 'kg', false);
  }

  function convertWeight(from, to) {
    if (from === 'lb' && to === 'kg') {
      const oz = (s.pounds || 0) * 16 + (s.ounces || 0);
      if (oz > 0) s.kg = Math.round(oz * 0.0283495 * 10) / 10;
    } else if (from === 'kg' && to === 'lb' && s.kg > 0) {
      const oz = s.kg * 35.274;
      s.pounds = Math.floor(Math.trunc(oz) / 16);
      s.ounces = Math.round(oz) % 16;
    }
  }

  // --- dimensions
  /** Dòng gợi ý dưới ô Glaze area: diện tích tự tính theo Form và kích thước, hoặc nhắc nhập tay. */
  function glazeAreaHint() {
    if (s.glazeArea > 0) return 'Glaze cost uses the area you typed. Clear it to work it out from the form and size.';
    const f = formInfo(s.form);
    if (f?.shape === 'custom') return 'Custom Form: type the glazed area in cm² for the glaze cost.';
    const piece = areaPiece();
    const a = GlazeUsage.area(piece);
    if (!(a > 0)) return 'Worked out from the form and L, W, H. Or type the glazed area yourself.';
    const handle = GlazeUsage.hasHandle(piece) ? `, + handle ${Math.round(GlazeUsage.handleArea(piece))} cm²` : '';
    return `Auto: about ${Math.round(a)} cm² of bisque surface${f ? ` (${SHAPE_LABELS[f.shape]}${handle})` : handle ? ` (${handle.slice(2)})` : ''}. Type a value to override.`;
  }

  /** Số đo của món đang nhập, dạng GlazeUsage.area cần. */
  function areaPiece() {
    return {
      form: s.form, dim_length: s.dimL, dim_width: s.dimW, dim_height: s.dimH, dim_unit: s.dimUnit,
      dim_stage: s.dimStage, fired_shrink_pct: clayShrink(),
      wall_cm: s.wall, base_cm: s.base, has_handle: s.hasHandle,
      handle_l_cm: s.handleL, handle_w_cm: s.handleW, handle_t_cm: s.handleT,
    };
  }

  // --- độ dày thành, đế và quai (2026-12-03): cho diện tích men và tiền đất
  function renderShape() {
    const box = q('#pf-shape');
    if (!box) return;
    const handle = GlazeUsage.hasHandle(areaPiece());
    const cell = (id, label, v, name, ph = '0') => `<span class="unit">${label}</span><input class="row-input num" id="${id}" inputmode="decimal" placeholder="${ph}" value="${fmtNum(v)}" aria-label="${name}">`;
    box.innerHTML = `
      <div class="row row-header"><span>Thickness</span><span class="caption">cm</span></div>
      <div class="row"><span class="row-value">${cell('pf-wall', 'Wall', s.wall, 'Wall thickness in centimetres', String(GlazeUsage.geometry().wall))}<span class="vsep"></span>${cell('pf-base', 'Base', s.base, 'Base thickness in centimetres', String(GlazeUsage.geometry().base))}</span></div>
      <div class="row"><span class="grow">Has a handle</span>${toggle('pf-handle', handle)}</div>
      ${handle ? `<div class="row"><span class="row-value">${cell('pf-hl', 'L', s.handleL, 'Handle length in centimetres')}<span class="vsep"></span>${cell('pf-hw', 'W', s.handleW, 'Handle width in centimetres')}<span class="vsep"></span>${cell('pf-ht', 'T', s.handleT, 'Handle thickness in centimetres')}</span></div>
      <div class="row"><label class="row-label" for="pf-hg">Handle weight</label><span class="row-value"><input class="row-input num" id="pf-hg" inputmode="decimal" placeholder="0" value="${fmtNum(s.handleG)}" aria-label="Handle wet weight in grams"><span class="unit">g</span></span></div>` : ''}
      <div class="section-footer">Wet sizes. Empty wall and base use ${GlazeUsage.geometry().wall} cm and ${GlazeUsage.geometry().base} cm. Handle L × W × T (cm) sets the handle's glaze area (else ${GlazeUsage.geometry().handleArea} cm²); its wet weight is added to the clay cost.</div>`;
    const hint = () => { const h = q('#pf-garea-hint'); if (h) h.textContent = glazeAreaHint(); };
    for (const [id, key] of [['pf-wall', 'wall'], ['pf-base', 'base'], ['pf-hl', 'handleL'], ['pf-hw', 'handleW'], ['pf-ht', 'handleT'], ['pf-hg', 'handleG']]) {
      const input = box.querySelector(`#${id}`);
      if (input) input.oninput = () => { s[key] = num(input.value); hint(); };
    }
    box.querySelector('#pf-handle').onchange = (e) => { s.hasHandle = e.target.checked; renderShape(); hint(); };
  }

  /** Độ co của đất đang chọn (%), hoặc null khi đất không ghi. */
  function clayShrink() {
    const n = s.clay ? Library.shrinkagePercent(s.clay) : 0;
    return n > 0 ? n : null;
  }

  function firedEstimate() {
    const has = (s.dimL || 0) > 0 || (s.dimW || 0) > 0 || (s.dimH || 0) > 0;
    if (s.dimStage === 'fired' && has) {
      // Đo sau nung: hiện kích thước ướt quy ngược, dùng cho diện tích men.
      const shrink = GlazeUsage.firedShrink({ fired_shrink_pct: clayShrink() });
      const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
      const parts = [s.dimL, s.dimW, s.dimH].map((v) => (v || 0) / (1 - shrink / 100)).filter((v) => v > 0).map((v) => fmt(Math.round(v * 10) / 10));
      return `<div class="fired-estimate">${icon('flame', 12)}<span>Est. wet: ${parts.join(' × ')} ${s.dimUnit}</span><span class="muted">(${Math.round(shrink)}% shrinkage${clayShrink() ? '' : ', clay has none set'})</span></div>`;
    }
    const shrink = s.clay ? Library.shrinkagePercent(s.clay) : 0;
    if (isCol || shrink <= 0 || !has) return '';
    const factor = 1 - shrink / 100;
    const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
    const parts = [s.dimL, s.dimW, s.dimH].map((v) => (v || 0) * factor).filter((v) => v > 0).map((v) => fmt(Math.round(v * 10) / 10));
    return `<div class="fired-estimate">${icon('flame', 12)}<span>Est. fired: ${parts.join(' × ')} ${s.dimUnit}</span><span class="muted">(${Math.round(shrink)}% shrinkage)</span></div>`;
  }

  function renderDims() {
    const box = q('#pf-dims');
    if (!box) return;
    const showToggle = isCol && s.quantity > 1;
    const showShared = !isCol || s.allDimsSame || s.quantity <= 1;
    const dim = (id, label, v, name) => `<span class="unit">${label}</span><input class="row-input num" id="${id}" inputmode="decimal" placeholder="0" value="${fmtNum(v)}" aria-label="${name}">`;
    box.innerHTML = `
      <div class="row row-header"><span>Dimensions</span>${segmented('pf-dunit', ['cm', 'in'], s.dimUnit)}</div>
      ${showToggle ? `<div class="row"><span class="grow">All dimensions the same</span>${toggle('pf-dsame', s.allDimsSame)}</div>` : ''}
      <div class="row"><span class="grow">Measured</span>${segmented('pf-dstage', [{ value: 'wet', label: 'Wet' }, { value: 'fired', label: 'Fired' }], s.dimStage)}</div>
      ${showShared ? `<div class="row"><span class="row-value">${dim('pf-l', 'L', s.dimL, 'Length')}<span class="vsep"></span>${dim('pf-w', 'W', s.dimW, 'Width')}<span class="vsep"></span>${dim('pf-h', 'H', s.dimH, 'Height')}</span></div>` : ''}
      ${showShared ? `<div class="row"><label class="row-label" for="pf-garea">Glaze area</label><span class="row-value"><input class="row-input num" id="pf-garea" inputmode="decimal" placeholder="auto" value="${fmtNum(s.glazeArea)}" aria-label="Glaze area in square centimetres"><span class="unit">cm²</span></span></div>
      <div class="section-footer" id="pf-garea-hint">${esc(glazeAreaHint())}</div>` : ''}
      <div id="pf-estimate">${firedEstimate()}</div>`;
    bindSegmented(box, 'pf-dunit', (u) => {
      if (!isCol) convertDims(s.dimUnit, u);
      s.dimUnit = u;
      renderDims();
      if (isCol) renderItems();
    });
    const same = box.querySelector('#pf-dsame');
    if (same) same.onchange = () => { s.allDimsSame = same.checked; renderDims(); renderItems(); };
    bindSegmented(box, 'pf-dstage', (v) => { s.dimStage = v; renderDims(); if (isCol) renderItems(); });
    for (const [id, key] of [['pf-l', 'dimL'], ['pf-w', 'dimW'], ['pf-h', 'dimH']]) {
      const input = box.querySelector(`#${id}`);
      if (input) input.oninput = () => { s[key] = num(input.value); q('#pf-estimate').innerHTML = firedEstimate(); const h = q('#pf-garea-hint'); if (h) h.textContent = glazeAreaHint(); };
    }
    const ga = box.querySelector('#pf-garea');
    if (ga) ga.oninput = () => { s.glazeArea = num(ga.value); q('#pf-garea-hint').textContent = glazeAreaHint(); };
  }

  function convertDims(from, to) {
    if (from === to) return;
    const conv = (v) => (v > 0 ? Math.round((from === 'in' ? v * 2.54 : v / 2.54) * 10) / 10 : v);
    s.dimL = conv(s.dimL);
    s.dimW = conv(s.dimW);
    s.dimH = conv(s.dimH);
  }

  // --- collection items
  function renderItems() {
    const box = q('#pf-items');
    if (!box) return;
    if (s.quantity <= 1) { box.innerHTML = ''; return; }
    const lb = s.weightUnit === 'lb';
    const input = (f, v, label, extra = '') => `<input class="row-input num" data-f="${f}" inputmode="${f === 'pounds' || f === 'ounces' ? 'numeric' : 'decimal'}" placeholder="0" value="${fmtNum(v)}" aria-label="${label}" ${extra}>`;
    box.innerHTML = `<div class="group group-pad"><span class="card-title">Individual Items</span>
      ${s.items.map((it, i) => `<div class="item-card" data-idx="${i}">
        <div class="item-head">
          <span class="item-thumb">${it.image ? `<img src="${it.image.preview}" alt="">` : icon('cup', 16)}</span>
          <span class="item-title">Item ${i + 1}</span>
          <button type="button" class="item-cam" data-photo="${i}" aria-label="Add photo for item ${i + 1}">${icon('camera', 14)}</button>
        </div>
        ${!s.allWeightsSame ? `<div class="item-sub"><span class="caption">Weight</span>${lb
    ? `${input('pounds', it.pounds, `Item ${i + 1} pounds`)}<span class="unit">lb</span>${input('ounces', it.ounces, `Item ${i + 1} ounces`)}<span class="unit">oz</span>`
    : `${input('kg', it.kg, `Item ${i + 1} kilograms`, 'style="max-width:60px"')}<span class="unit">kg</span>`}</div>` : ''}
        ${!s.allDimsSame ? `<div class="item-sub"><span class="caption">Dims</span>
          <span class="unit">L</span>${input('l', it.l, `Item ${i + 1} length`)}<span class="unit">W</span>${input('w', it.w, `Item ${i + 1} width`)}<span class="unit">H</span>${input('h', it.h, `Item ${i + 1} height`)}<span class="unit">${s.dimUnit}</span></div>` : ''}
      </div>`).join('')}</div>`;
    box.querySelectorAll('.item-card').forEach((card) => {
      const it = s.items[+card.dataset.idx];
      card.querySelectorAll('[data-f]').forEach((inp) => {
        inp.oninput = () => {
          const n = num(inp.value);
          it[inp.dataset.f] = n === null ? null : ['pounds', 'ounces'].includes(inp.dataset.f) ? Math.trunc(n) : n;
        };
      });
    });
    box.querySelectorAll('[data-photo]').forEach((btn) => {
      const it = s.items[+btn.dataset.photo];
      const choose = async (capture) => {
        const f = await Images.pick({ capture });
        if (!f) return;
        try { it.image = await Images.fromFile(f, 200); renderItems(); } catch (e) { toast(e.message); }
      };
      btn.onclick = () => openMenu(btn, [{ items: [
        { label: 'Photo Library', onSelect: () => choose(false) },
        { label: 'Take Photo', onSelect: () => choose(true) },
        ...(it.image?.original ? [{ label: 'Restore original', onSelect: () => { it.image = it.image.original; renderItems(); } }] : []),
        ...(it.image ? [{ label: 'Edit Photo', onSelect: async () => { try { const nu = await editPendingImage(it.image); if (nu) { it.image = nu; renderItems(); } } catch (e) { toast(e.message); } } }] : []),
      ] }]);
    });
  }

  // --- starting stage, glazes, firing
  function renderStage() {
    const box = q('#pf-stage');
    box.innerHTML = `<span class="card-title">Starting Stage</span>
      <div class="chips" role="radiogroup" aria-label="Starting stage">${s.visible.map((c) => {
    const on = c.id === s.stageId;
    return `<button type="button" class="chip ${on ? 'active' : ''}" role="radio" aria-checked="${on}" data-stage="${esc(c.id)}" style="${on ? `background:${STAGE_COLOR_VAR[c.color_category] || 'var(--cobalt)'}` : ''}">${esc(c.display_name)}</button>`;
  }).join('')}</div>`;
    box.querySelectorAll('[data-stage]').forEach((b) => {
      b.onclick = () => {
        s.stageId = b.dataset.stage;
        renderStage();
        renderGlazes();
        renderFiring();
        box.querySelector(`[data-stage="${CSS.escape(s.stageId)}"]`)?.focus();
      };
    });
  }

  function renderGlazes() {
    const box = q('#pf-glazes');
    if (!box) return;
    if (!stageAtOrPast('Glazing')) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="group group-pad">
      <div class="row-header"><span class="card-title">Glazes</span>
        <button type="button" class="link-btn link-btn--medium" id="pf-add-glaze">${icon('plusCircle', 16)}<span>Add Glaze</span></button></div>
      ${s.pending.length
    ? s.pending.map((l, i) => `<div class="pending-layer">${glazeThumbSlot(l.glaze)}<span class="grow"><span class="pending-layer-name">${esc(l.glaze.name)}</span><span class="pending-layer-meta">${methodPrefix(l.method)}${esc(l.method)} · ${esc(l.location)}</span></span>
        <button type="button" class="icon-link muted" data-rm="${i}" aria-label="Remove ${esc(l.glaze.name)}">${icon('xCircle', 20)}</button></div>`).join('')
    : '<div class="caption">No glazes added yet</div>'}</div>`;
    fillGlazeThumbs(box, [...(s.glazes || []), ...s.pending.map((l) => l.glaze)]);
    box.querySelector('#pf-add-glaze').onclick = async () => {
      await LibrarySheets.glazeLayers({ glazes: s.glazes, pending: s.pending });
      renderGlazes();
    };
    box.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => removeListItem(s.pending, +b.dataset.rm, { what: 'glaze layer', after: renderGlazes }); });
  }

  function renderFiring() {
    const box = q('#pf-firing');
    if (!box) return;
    if (!stageAtOrPast('Firing Kiln')) { box.innerHTML = ''; return; }
    const picker = (id, label, value) => `<div class="row"><span class="row-label">${label}</span><span class="row-value"><button type="button" class="picker" id="${id}"><span class="picker-text">${esc(value || 'Not set')}</span>${icon('chevrons', 11)}</button></span></div>`;
    box.innerHTML = `<div class="group group-pad"><span class="card-title">Firing Details</span>
      <div class="subfill">${picker('pf-cone', 'Cone', s.firingCone)}${picker('pf-ktype', 'Kiln Type', s.kilnType)}</div></div>`;
    const menu = (id, options, key) => {
      const btn = box.querySelector(id);
      btn.onclick = () => openMenu(btn, [{ items: [
        { label: 'Not set', selected: !s[key], onSelect: () => { s[key] = ''; renderFiring(); } },
        ...options.map((o) => ({ label: o, selected: o === s[key], onSelect: () => { s[key] = o; renderFiring(); } })),
      ] }]);
    };
    menu('#pf-cone', CONES, 'firingCone');
    menu('#pf-ktype', KILN_TYPES, 'kilnType');
  }

  // ---------- Save ----------
  const weightFields = (shared) => {
    const lb = s.weightUnit === 'lb';
    return {
      weight_pounds: shared && lb ? s.pounds || 0 : 0, weight_ounces: shared && lb ? s.ounces || 0 : 0,
      weight_kg: shared && !lb ? s.kg || 0 : 0, weight_unit: s.weightUnit,
    };
  };
  const dimFields = (shared) => ({
    dim_length: shared ? s.dimL || 0 : 0, dim_width: shared ? s.dimW || 0 : 0, dim_height: shared ? s.dimH || 0 : 0, dim_unit: s.dimUnit,
  });
  const baseFields = () => ({
    name: s.name.trim(), form: s.form, clay_body: s.clayBody, forming_method: s.method, location: s.location, notes: s.notes,
    // Hình học cho diện tích men và tiền đất (2026-12-03), dùng cho cả project và collection.
    glaze_area_cm2: s.glazeArea > 0 ? s.glazeArea : null,
    wall_cm: s.wall > 0 ? s.wall : null, base_cm: s.base > 0 ? s.base : null, has_handle: s.hasHandle, single_fire: s.singleFire, firing_provider_id: s.firingProvider,
    handle_l_cm: s.handleL > 0 ? s.handleL : null, handle_w_cm: s.handleW > 0 ? s.handleW : null,
    handle_t_cm: s.handleT > 0 ? s.handleT : null, handle_weight_g: s.handleG > 0 ? s.handleG : null,
    dim_stage: s.dimStage, fired_shrink_pct: clayShrink(), weight_stage: s.weightStage,
    studio_name: s.kiln ? s.kiln.name : '', cone_temp: s.kiln ? s.kiln.firing_cone_temp || '' : '',
  });
  const stageName = () => stage()?.base_name || 'Project';

  async function saveGlazeApps(key, id) {
    for (let i = 0; i < s.pending.length; i++) {
      const l = s.pending[i];
      await Store.save('glaze_applications', Records.glazeApplication({
        [key]: id, glaze_id: l.glaze.id, sequence: i + 1, glaze_location: l.location, method: l.method,
        dip_time_seconds: TIMED_METHODS.includes(l.method) ? l.dipTimeSeconds : 0,
        coats: COATED_METHODS.includes(l.method) ? l.coats : 1, notes: l.notes,
      }));
    }
  }

  async function saveCover(key, id) {
    if (!s.image) return;
    const photoId = uuid();
    const paths = await Images.save('photo', photoId, s.image);
    await Store.save('photos', Records.photo({ id: photoId, [key]: id, category: 'Process', image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath }));
  }

  async function saveProject() {
    const fields = { ...baseFields(), ...weightFields(true), ...dimFields(true) };
    if (s.existing) {
      await Store.save('projects', { ...Store.editable(s.existing), ...fields });
      return s.existing.id;
    }
    const project = Records.project(fields);
    await Store.save('projects', project);
    await Store.save('stage_entries', Records.stageEntry({ project_id: project.id, stage: stageName(), location: s.location, firing_cone: s.firingCone, kiln_type: s.kilnType }));
    await saveCover('project_id', project.id);
    await saveGlazeApps('project_id', project.id);
    return project.id;
  }

  async function saveCollection() {
    const sharedW = s.allWeightsSame || s.quantity <= 1;
    const sharedD = s.allDimsSame || s.quantity <= 1;
    const fields = {
      ...baseFields(), quantity: s.quantity, ...weightFields(sharedW), all_weights_same: s.allWeightsSame,
      ...dimFields(sharedD), all_dimensions_same: s.allDimsSame,
    };
    if (s.existing) {
      await Store.save('collections', { ...Store.editable(s.existing), ...fields });
      return s.existing.id;
    }
    const col = Records.collection(fields);
    await Store.save('collections', col);
    const lb = s.weightUnit === 'lb';
    for (let i = 0; i < s.quantity; i++) {
      const it = s.items[i];
      const itemId = uuid();
      const paths = it.image ? await Images.save('item', itemId, it.image) : { imagePath: null, thumbnailPath: null };
      await Store.save('collection_items', Records.collectionItem({
        id: itemId, collection_id: col.id, item_index: i, stage: stageName(),
        weight_pounds: !sharedW && lb ? it.pounds : null, weight_ounces: !sharedW && lb ? it.ounces : null, weight_kg: !sharedW && !lb ? it.kg : null,
        dim_length: !sharedD ? it.l : null, dim_width: !sharedD ? it.w : null, dim_height: !sharedD ? it.h : null,
        image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
      }));
    }
    await Store.save('stage_entries', Records.stageEntry({ collection_id: col.id, stage: stageName(), location: s.location, firing_cone: s.firingCone, kiln_type: s.kilnType }));
    await saveCover('collection_id', col.id);
    await saveGlazeApps('collection_id', col.id);
    return col.id;
  }

  async function save() {
    if (!s.name.trim() || s.saving) return;
    s.saving = true;
    updateSave();
    const btn = q('#pf-save');
    btn.textContent = 'Saving…';
    try {
      const id = isCol ? await saveCollection() : await saveProject();
      toast(s.existing ? 'Saved' : isCol ? 'Collection created' : 'Piece created');
      Router.navigate(prefix + id);
    } catch (e) {
      console.error('[piece-form] save failed', e);
      toast(`Could not save: ${e.message || e}`, 5000);
      if (s) { s.saving = false; btn.textContent = 'Save'; updateSave(); }
    }
  }

  // ---------- View ----------
  return {
    async render(id) {
      host = mount(isCol ? 'collection-form' : 'project-form', { narrow: true });
      host.innerHTML = loadingHtml();
      try {
        await load(id);
        renderForm();
      } catch (e) {
        host.innerHTML = errorHtml(e);
        host.querySelector('[data-act="retry"]').onclick = () => this.render(id);
      }
    },
    cleanup() {
      s = null;
      closeMenu();
      if (host) host.innerHTML = '';
    },
  };
}

export const ProjectFormView = createForm('project');
export const CollectionFormView = createForm('collection');
