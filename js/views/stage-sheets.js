// Stage and glaze sheets: Next Step (piece and collection), Add Glaze, Edit Glaze, Add Stage.
// Shelf choice is a plain text field until the Studio feature exists.
import { Money } from '../core/money.js?v=2d8a92b6e9';
import { esc } from '../core/dom.js?v=2d8a92b6e9';
import { Store } from '../core/store.js?v=2d8a92b6e9';
import { Images } from '../core/images.js?v=2d8a92b6e9';
import { Records, uuid } from '../data/records.js?v=2d8a92b6e9';
import { Library } from '../data/library.js?v=2d8a92b6e9';
import { projectStage, nextStage, sortIndex, stageChip, applicationSummary, indexBy, glazeThumbs,
  glazeContext, tileLayers, tileTitle, tilePhotos, photoPath, time } from '../data/derive.js?v=2d8a92b6e9';
import {
  CONES, KILN_TYPES, GLAZE_METHODS, TIMED_METHODS, COATED_METHODS, POTTERY_COLORS, glazeLocationOptions,
} from '../data/constants.js?v=2d8a92b6e9';
import { icon } from '../ui/icons.js?v=2d8a92b6e9';
import { glazePickerThumb, glazeThumbSlot, fillGlazeThumbs } from '../ui/mat-chips.js?v=2d8a92b6e9';
import { openSheet, openMenu, alertDialog, toast } from '../ui/overlay.js?v=2d8a92b6e9';
import { editPendingImage } from '../ui/photo-editor.js?v=2d8a92b6e9';
import { confirmRemove, removeListItem, askRemovePhoto, undoToast, bindPasteImages, enableDragSort } from '../ui/photo-tools.js?v=2d8a92b6e9';
import { toggle, stepper, bindStepper, coatsRows, bindCoats } from '../ui/controls.js?v=2d8a92b6e9';
import { LibrarySheets } from './library-sheets.js?v=2d8a92b6e9';
import { methodCardsHtml, bindMethodCards, methodPrefix } from '../ui/method-icons.js?v=2d8a92b6e9';

// ---------- Shared pieces ----------
async function loadLibs() {
  const [stages, kilns, glazes] = await Promise.all([Library.stages(), Library.kilns(), Library.glazes()]);
  return { stages, kilns, glazes, visible: stages.filter((s) => s.is_visible !== false) };
}

const layerDefaults = () => ({ glaze: null, location: 'All Over', method: 'Brush', dip: 3, coats: 1, notes: '', result: '', image: null });

function layerRecord(L, link, sequence) {
  return Records.glazeApplication({
    ...link, glaze_id: L.glaze.id, sequence, glaze_location: L.location, method: L.method,
    dip_time_seconds: TIMED_METHODS.includes(L.method) ? L.dip : 0,
    coats: COATED_METHODS.includes(L.method) ? L.coats : 1, notes: L.notes,
  });
}

export async function savePhoto(image, link) {
  const id = uuid();
  const paths = await Images.save('photo', id, image);
  const rec = Records.photo({
    id, project_id: link.project_id, collection_id: link.collection_id, glaze_application_id: link.glaze_application_id,
    category: link.category || 'Process', image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
  });
  await Store.save('photos', rec);
  return rec;
}

/** Menu chọn test tile để nhập lớp men. onPick(layers, tile): layers có dạng L, bỏ lớp mà men không còn trong thư viện. */
async function pickTileLayers(anchor, glazes, onPick) {
  const ctx = await glazeContext();
  if (!anchor.isConnected) return;
  const tiles = ctx.test_tiles.filter((t) => tileLayers(t).length).sort((a, b) => time(b, 'tested_at') - time(a, 'tested_at'));
  if (!tiles.length) { toast('No test tiles with glazes yet.'); return; }
  const toL = (t) => tileLayers(t).map((l) => {
    const name = String(l.glaze_name || '').trim().toLowerCase();
    const g = (l.glaze_id && glazes.find((x) => x.id === l.glaze_id)) || (name && glazes.find((x) => String(x.name || '').trim().toLowerCase() === name));
    return g ? { glaze: g, location: l.location || 'All Over', method: l.method || 'Brush', dip: Number(l.dip_time_seconds) || 3, coats: Number(l.coats) || 1, notes: l.notes || '', result: '', image: null } : null;
  }).filter(Boolean);
  openMenu(anchor, [{ title: 'Import from a test tile', items: tiles.map((t) => ({
    label: tileTitle(t), sublabel: [t.clay_body, t.cone_temp].filter(Boolean).join(' · '), thumb: photoPath(tilePhotos(t, ctx)[0]) || '',
    onSelect: () => {
      const layers = toL(t);
      if (!layers.length) { toast("None of this tile's glazes are in your glaze library."); return; }
      onPick(layers, t, tileLayers(t).length - layers.length);
    },
  })) }], { align: 'left' });
}
const importRow = (id) => `<div class="group" style="margin-bottom:10px"><div class="row"><button type="button" class="link-btn" id="${id}">${icon('download', 16)}<span>Import from a test tile</span></button></div></div>`;

/** Ngày theo giờ máy (yyyy-mm-dd) của một mốc thời gian, dùng cho ô chọn ngày. */
const localDay = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const maxSeq = (apps) => apps.reduce((m, a) => Math.max(m, a.sequence || 0), 0);

function photoPickerHtml(key, image, label, footer = '') {
  return `<div class="section"><div class="section-title">${esc(label)}</div>
    <div class="group group-pad">
      ${image ? `<div class="ss-photo"><img src="${image.preview}" alt=""><button type="button" class="link-btn" data-photo-edit="${key}">Edit</button>${image.original ? `<button type="button" class="link-btn" data-photo-restore="${key}">Restore original</button>` : ''}<button type="button" class="link-btn link-btn--danger" data-photo-rm="${key}">Remove</button></div>` : ''}
      <div class="photo-buttons">
        <button type="button" class="photo-btn" data-photo-lib="${key}">${icon('photo', 16)}${image ? 'Change from Library' : 'Add from Library'}</button>
        <button type="button" class="photo-btn" data-photo-cam="${key}">${icon('camera', 16)}${image ? 'Retake Photo' : 'Take Photo'}</button>
      </div></div>${footer ? `<div class="section-footer">${esc(footer)}</div>` : ''}</div>`;
}

function bindPhotoPicker(root, key, onSet, getImage) {
  const pick = async (capture) => {
    const f = await Images.pick({ capture });
    if (!f) return;
    try { onSet(await Images.fromFile(f, 200)); } catch (e) { toast(e.message); }
  };
  const lib = root.querySelector(`[data-photo-lib="${key}"]`);
  if (!lib) root._pasteOff?.(); // không còn ô ảnh: gỡ trình nghe dán cũ
  if (lib) bindPasteImages(root, async (files) => onSet(await Images.fromFile(files[0], 200))); // dán ảnh Ctrl+V (2026-12-03); chỉ khi sheet có ô ảnh
  const cam = root.querySelector(`[data-photo-cam="${key}"]`);
  const ed = root.querySelector(`[data-photo-edit="${key}"]`);
  if (ed) ed.onclick = async () => { try { const cur = getImage?.(); const nu = cur && await editPendingImage(cur); if (nu) onSet(nu); } catch (e) { toast(e.message); } };
  const rs = root.querySelector(`[data-photo-restore="${key}"]`);
  if (rs) rs.onclick = () => { const cur = getImage?.(); if (cur?.original) onSet(cur.original); };
  const rm = root.querySelector(`[data-photo-rm="${key}"]`);
  if (lib) lib.onclick = () => pick(false);
  if (cam) cam.onclick = () => pick(true);
  if (rm) rm.onclick = async () => { if (await confirmRemove('Remove this photo?')) onSet(null); };
}

const stepRow = (label, id, value, min, max, suffix = '') => `<div class="row"><span>${label}</span><span class="row-value"><span class="unit">${value}${suffix}</span>${stepper(id, value, min, max)}</span></div>`;

/** The glaze + application fields shared by every glaze sheet. */
function layerFormHtml(L, glazes, { coneOf, withResult = false, withPhoto = true, photoLabel = 'Glaze Photo', mismatch = (g, p) => `This glaze (${g}) doesn't match the cone (${p}).` } = {}) {
  const timed = TIMED_METHODS.includes(L.method);
  const coated = COATED_METHODS.includes(L.method);
  const off = L.glaze && coneOf && L.glaze.cone_temp && L.glaze.cone_temp !== coneOf;
  return `
    <div class="group">
      ${glazes.length ? `<div class="row"><span class="row-label">Glaze</span><span class="row-value">
          <button type="button" class="picker ${L.glaze ? '' : 'is-placeholder'}" data-act="pick-glaze"><span class="picker-text">${esc(L.glaze ? L.glaze.name : 'Select a glaze…')}</span>${icon('chevrons', 12)}</button></span></div>
        <div class="row"><button type="button" class="link-btn" data-act="new-glaze">${icon('plusCircle', 16)}<span>Add New Glaze</span></button></div>`
    : `<div class="row"><button type="button" class="link-btn" data-act="new-glaze">${icon('plusCircle', 16)}<span>Create Your First Glaze</span></button></div>`}
    </div>
    ${off ? `<div class="ss-note ss-note--warn">${icon('info', 14)}<span><strong>Cone Mismatch</strong> ${esc(mismatch(L.glaze.cone_temp, coneOf))}</span></div>` : ''}
    <div class="group group-pad" style="margin-top:10px">
      <span class="caption">Where</span>
      <div class="chips">${glazeLocationOptions(L.location).map((l) => `<button type="button" class="chip ${l === L.location ? 'active' : ''}" style="${l === L.location ? 'background:var(--cobalt)' : ''}" data-loc="${esc(l)}">${esc(l)}</button>`).join('')}</div>
      <span class="caption">Method</span>
      ${methodCardsHtml(GLAZE_METHODS, L)}
    </div>
    <div class="group" style="margin-top:10px">
      ${timed ? stepRow('Hold Time', 'ss-dip', L.dip, 1, 60, ' sec') : ''}
      ${coated ? coatsRows('ss-coats', L.coats) : ''}
      <div class="row"><input class="row-input left" data-field="notes" placeholder="Glaze notes…" value="${esc(L.notes)}"></div>
      ${withResult ? `<div class="row"><input class="row-input left" data-field="result" placeholder="Result (after firing) — e.g. Amazing, Perfect result…" value="${esc(L.result)}"></div>` : ''}
    </div>
    ${withPhoto ? photoPickerHtml('layer', L.image, photoLabel) : ''}`;
}

function bindLayerForm(root, L, glazes, rerender) {
  root.querySelectorAll('[data-loc]').forEach((b) => { b.onclick = () => { L.location = b.dataset.loc; rerender(); }; });
  bindMethodCards(root, L, (m) => { L.method = m; rerender(); }, rerender);
  root.querySelectorAll('[data-field]').forEach((i) => { i.oninput = () => { L[i.dataset.field] = i.value; }; });
  bindStepper(root, 'ss-dip', 1, 60, (v) => { L.dip = v; rerender(); });
  bindCoats(root, 'ss-coats', L.coats, (v) => { L.coats = v; rerender(); });
  const pick = root.querySelector('[data-act="pick-glaze"]');
  glazePickerThumb(pick, L.glaze);
  if (pick) pick.onclick = async () => { const th = await glazeThumbs(glazes).catch(() => ({})); if (!pick.isConnected) return; openMenu(pick, [{ items: glazes.map((g) => ({
    label: g.name, sublabel: g.brand || '', thumb: th[g.id] || '', selected: L.glaze?.id === g.id, onSelect: () => { L.glaze = g; rerender(); },
  })) }]); };
  root.querySelector('[data-act="new-glaze"]').onclick = async () => {
    const g = await LibrarySheets.newGlaze();
    if (!g) return;
    glazes.push(g);
    glazes.sort((a, b) => a.name.localeCompare(b.name));
    L.glaze = g;
    rerender();
  };
  bindPhotoPicker(root, 'layer', (img) => { L.image = img; rerender(); }, () => L.image);
}

function colorPickerHtml(selected) {
  return `<div class="color-grid">${POTTERY_COLORS.map((c) => `<button type="button" class="color-opt ${selected === c.name ? 'is-selected' : ''}" data-color="${esc(c.name)}" aria-pressed="${selected === c.name}">
    <span class="color-swatch ${c.name === 'White' ? 'is-white' : ''}" style="background:${c.hex}"></span><span>${esc(c.name)}</span></button>`).join('')}</div>`;
}

const menuItems = (options, current, pick, none = 'Not set') => [{ items: [
  { label: none, selected: !current, onSelect: () => pick('') },
  ...options.map((o) => ({ label: o, selected: o === current, onSelect: () => pick(o) })),
] }];

const firingTypeFor = (cfg) => ((cfg.base_name || '').toLowerCase().includes('bisque') ? 'bisque' : 'glaze');
const kilnLocation = (st) => [st.kilnName.trim(), st.shelf.trim() && `Shelf ${st.shelf.trim()}`].filter(Boolean).join(' · ');

/** Run an async save from a sheet's confirm; on failure keep it open. */
async function confirmWith(sheet, work, onDone) {
  sheet.setBusy(true);
  try { await work(); onDone?.(); return true; } catch (e) {
    toast(`Could not save: ${e.message}`, 5000);
    sheet.setBusy(false);
    return false;
  }
}

/** Stage-specific middle sections of the Next Step sheets. */
function kilnSection(st, libs, cfg, ids) {
  const kilnRow = libs.kilns.length
    ? `<div class="row"><span class="row-label">Kiln</span><span class="row-value"><button type="button" class="picker" id="${ids}-kiln"><span class="picker-text">${esc(st.kiln ? st.kiln.name : 'None')}</span>${icon('chevrons', 12)}</button></span></div>`
    : `<div class="row"><button type="button" class="link-btn" id="${ids}-kiln-new">Create a Kiln</button></div>`;
  return `<div class="section"><div class="section-title">Firing Details</div>
      <div class="group">${ids === 'as' ? `<div class="row"><span class="grow">Studio</span><button type="button" class="icon-link muted" id="${ids}-kiln-info" aria-label="Kiln info">${icon('info', 18)}</button></div>` : ''}${kilnRow}
        <div class="row"><span class="row-label">Cone</span><span class="row-value"><button type="button" class="picker" id="${ids}-cone"><span class="picker-text">${esc(st.firingCone || 'Not set')}</span>${icon('chevrons', 12)}</button></span></div>
        <div class="row"><span class="row-label">Kiln Type</span><span class="row-value"><button type="button" class="picker" id="${ids}-ktype"><span class="picker-text">${esc(st.kilnType || 'Not set')}</span>${icon('chevrons', 12)}</button></span></div></div>
      <div class="section-footer">Cone and kiln type are saved with this firing and shown on the project detail.</div></div>
    <div class="section"><div class="section-title">Kiln Placement</div>
      <div class="group">
        <div class="row"><input class="row-input left" id="${ids}-kiln-name" placeholder="Kiln name…" value="${esc(st.kilnName)}"></div>
        <div class="row"><input class="row-input left" id="${ids}-shelf" placeholder="Shelf / tray number…" value="${esc(st.shelf)}"></div></div>
      <div class="section-footer">Record where this piece is placed in the kiln.</div></div>
    ${photoPickerHtml('stage', st.photo, 'Placement Photo')}`;
}

function bindKilnSection(r, st, libs, cfg, ids, draw) {
  const $ = (n) => r.querySelector(`#${ids}-${n}`);
  if ($('kiln')) $('kiln').onclick = () => openMenu($('kiln'), [{ items: [
    { label: 'None', selected: !st.kiln, onSelect: () => { st.kiln = null; draw(); } },
    ...libs.kilns.map((k) => ({ label: k.name, selected: st.kiln?.id === k.id, onSelect: () => {
      st.kiln = k;
      st.firingCone = firingTypeFor(cfg()) === 'bisque' ? k.bisque_cone_temp : k.firing_cone_temp;
      st.kilnType = k.default_kiln_type || '';
      draw();
    } })),
  ] }]);
  if ($('kiln-info')) $('kiln-info').onclick = () => alertDialog({ title: 'Kiln Info', message: 'Selecting a kiln pre-fills the cone temperature and kiln type from your saved defaults. You can still override them for this specific firing.' });
  if ($('kiln-new')) $('kiln-new').onclick = async () => { const k = await LibrarySheets.kiln(); if (k) { libs.kilns.push(k); st.kiln = k; draw(); } };
  if ($('cone')) $('cone').onclick = () => openMenu($('cone'), menuItems(CONES, st.firingCone, (v) => { st.firingCone = v; draw(); }));
  if ($('ktype')) $('ktype').onclick = () => openMenu($('ktype'), menuItems(KILN_TYPES, st.kilnType, (v) => { st.kilnType = v; draw(); }));
  if ($('kiln-name')) $('kiln-name').oninput = (e) => { st.kilnName = e.target.value; };
  if ($('shelf')) $('shelf').oninput = (e) => { st.shelf = e.target.value; };
}

// ======================================================================
export const StageSheets = {
  // ---------- Next Step: piece ----------
  async advanceProject(project, onDone) {
    const libs = await loadLibs();
    const d = await Store.load('stage_entries', 'glaze_applications');
    const entries = d.stage_entries.filter((e) => e.project_id === project.id);
    const apps = d.glaze_applications.filter((a) => a.project_id === project.id).sort((a, b) => a.sequence - b.sequence);
    const glazesById = indexBy(libs.glazes);
    const current = projectStage(entries) || 'Project';
    const target = nextStage(libs.stages, current) || libs.visible[0];
    const st = {
      targetId: target?.id, kiln: Library.defaultKiln(libs.kilns), firingCone: project.cone_temp || '', kilnType: '', kilnName: '', shelf: '',
      photo: null, location: '', notes: '', pending: [], layer: layerDefaults(),
      finalColor: project.final_color || null, results: Object.fromEntries(apps.map((a) => [a.id, a.result || ''])), salePrice: '',
    };
    let sheet;
    const cfg = () => libs.stages.find((s) => s.id === st.targetId) || target;

    const draw = () => {
      const c = cfg();
      const type = c?.stage_type || 'generic';
      let sections = '';
      if (type === 'kiln') {
        sections = kilnSection(st, libs, cfg, 'as');
      } else if (type === 'glazing') {
        sections = `${st.pending.length ? `<div class="section"><div class="section-title">Added Glazes</div><div class="group">${st.pending.map((l, i) => `
          <div class="row">${glazeThumbSlot(l.glaze)}<span class="added-layer"><strong>${esc(l.glaze.name)}</strong><span>${methodPrefix(l.method)}${esc(l.method)} · ${esc(l.location)}</span></span>
          <button type="button" class="icon-link muted" data-rm-layer="${i}" aria-label="Remove">${icon('xCircle', 20)}</button></div>`).join('')}</div></div>` : ''}
          <div class="section"><div class="section-title">${st.pending.length ? 'Add Another Layer' : 'Glaze Application'}</div>
            ${layerFormHtml(st.layer, libs.glazes, { coneOf: project.cone_temp })}
            ${st.layer.glaze ? `<button type="button" class="link-btn link-btn--medium" id="as-next-layer" style="margin-top:10px">${icon('plusCircle', 16)}<span>Add &amp; Next Layer</span></button>` : ''}
            <div class="section-footer">Log the glaze details for this step. You can add a result photo later after firing.</div></div>`;
      } else if (type === 'completion') {
        sections = `${photoPickerHtml('stage', st.photo, 'Finished Photo', 'Capture the final result! This will become the display photo for this piece.')}
          <div class="section"><div class="section-title">Final Color</div><div class="group group-pad">${colorPickerHtml(st.finalColor)}</div>
            <div class="section-footer">What color is the finished piece? This helps others find similar results.</div></div>
          ${apps.length ? `<div class="section"><div class="section-title">Glaze Notes</div><div class="group">${apps.map((a) => `
            <div class="ss-result-row"><span class="caption">${glazeThumbSlot(glazesById[a.glaze_id], false)} <strong>#${a.sequence} ${esc(glazesById[a.glaze_id]?.name || 'Unknown Glaze')}</strong> · ${methodPrefix(a.method || 'Dip')}${esc(applicationSummary(a))}</span>
            <input class="row-input left" data-result="${a.id}" placeholder="How did this glaze turn out?" value="${esc(st.results[a.id])}"></div>`).join('')}</div></div>` : ''}`;
      } else if (type === 'sale') {
        sections = `<div class="section"><div class="section-title">Sale Info</div><div class="group">
          <div class="row"><span class="unit">₫</span><input class="row-input left" id="as-price" inputmode="decimal" placeholder="Sale Price" value="${esc(st.salePrice)}"></div></div>
          <div class="section-footer">Record the sale price to track profit on this piece.</div></div>`;
      } else if (type !== 'archive') {
        sections = photoPickerHtml('stage', st.photo, 'Photo', 'Capture a photo of your piece at this stage.');
      }
      const r = sheet.el.querySelector('#as-root');
      r.innerHTML = `
        <div class="ss-header"><strong>${esc(project.name)}</strong><span class="ss-flow">${stageChip(libs.stages, current)} ${icon('chevronRight', 14)} ${c ? stageChip(libs.stages, c.base_name) : ''}</span></div>
        <div class="section"><div class="section-title">Move to Stage</div><div class="group">
          <div class="row"><span class="row-label">Move to</span><span class="row-value"><button type="button" class="picker" id="as-target"><span class="picker-text">${esc(c?.display_name || '')}</span>${icon('chevrons', 12)}</button></span></div></div></div>
        ${sections}
        <div class="section"><div class="section-title">Details</div><div class="group">
          ${type !== 'kiln' ? `<div class="row"><input class="row-input left" id="as-loc" placeholder="Location…" value="${esc(st.location)}"></div>` : ''}
          <div class="row"><input class="row-input left" id="as-notes" placeholder="Notes…" value="${esc(st.notes)}"></div></div></div>`;
      const $ = (id) => r.querySelector(`#${id}`);
      $('as-target').onclick = () => openMenu($('as-target'), [{ items: libs.visible.map((s) => ({ label: s.display_name, selected: s.id === st.targetId, onSelect: () => { st.targetId = s.id; draw(); } })) }]);
      if ($('as-loc')) $('as-loc').oninput = (e) => { st.location = e.target.value; };
      $('as-notes').oninput = (e) => { st.notes = e.target.value; };
      if ($('as-price')) $('as-price').oninput = (e) => { st.salePrice = e.target.value; };
      bindKilnSection(r, st, libs, cfg, 'as', draw);
      fillGlazeThumbs(r, libs.glazes);
      bindPhotoPicker(r, 'stage', (img) => { st.photo = img; draw(); }, () => st.photo);
      if (type === 'glazing') bindLayerForm(r, st.layer, libs.glazes, draw);
      r.querySelectorAll('[data-rm-layer]').forEach((b) => { b.onclick = () => removeListItem(st.pending, +b.dataset.rmLayer, { what: 'glaze layer', after: draw }); });
      if ($('as-next-layer')) $('as-next-layer').onclick = () => { st.pending.push(st.layer); st.layer = layerDefaults(); draw(); };
      r.querySelectorAll('[data-color]').forEach((b) => { b.onclick = () => { st.finalColor = st.finalColor === b.dataset.color ? null : b.dataset.color; draw(); }; });
      r.querySelectorAll('[data-result]').forEach((i) => { i.oninput = () => { st.results[i.dataset.result] = i.value; }; });
    };

    sheet = openSheet({
      title: 'Next Step', confirmLabel: 'Move', size: 'large', body: '<div id="as-root"></div>',
      onConfirm: (h) => confirmWith(h, () => this.saveAdvanceProject(project, cfg(), st, apps), onDone),
    });
    draw();
  },

  async saveAdvanceProject(project, cfg, st, apps) {
    const type = cfg.stage_type;
    const kiln = type === 'kiln';
    await Store.save('stage_entries', Records.stageEntry({
      project_id: project.id, stage: cfg.base_name, location: kiln ? kilnLocation(st) || st.location : st.location, notes: st.notes,
      firing_cone: kiln ? st.firingCone : '', kiln_type: kiln ? st.kilnType : '',
    }));
    const patch = {};
    if (st.photo && (kiln || type === 'generic' || type === 'glazing')) await savePhoto(st.photo, { project_id: project.id, category: 'Process' });
    if (type === 'glazing') {
      const layers = [...st.pending, ...(st.layer.glaze ? [st.layer] : [])];
      let seq = maxSeq(apps);
      for (const L of layers) {
        const rec = layerRecord(L, { project_id: project.id }, ++seq);
        await Store.save('glaze_applications', rec);
        if (L.image) await savePhoto(L.image, { project_id: project.id, glaze_application_id: rec.id, category: 'Glazed' });
      }
    }
    if (type === 'completion') {
      if (st.photo) patch.display_photo_id = (await savePhoto(st.photo, { project_id: project.id, category: 'Finished' })).id;
      for (const a of apps) {
        const result = (st.results[a.id] || '').trim();
        if (result && result !== a.result) await Store.save('glaze_applications', { ...Store.editable(a), result });
      }
      if (st.finalColor) patch.final_color = st.finalColor;
    }
    if (type === 'sale') {
      const price = Money.parse(st.salePrice);
      if (price > 0) patch.sale_price = price;
    }
    if (Object.keys(patch).length) await Store.save('projects', { ...Store.editable(project), ...patch });
  },

  // ---------- Add Glaze: piece ----------
  async addGlaze(project, onDone) {
    const libs = await loadLibs();
    const d = await Store.load('stage_entries', 'glaze_applications');
    const apps = d.glaze_applications.filter((a) => a.project_id === project.id);
    const entries = d.stage_entries.filter((e) => e.project_id === project.id);
    let L = layerDefaults();
    let added = 0;
    const addedLayers = []; // các lớp đã lưu trong lần mở sheet này, hiện thành danh sách (có thể sửa)
    const thumbs = await glazeThumbs(libs.glazes).catch(() => ({})); // ảnh nhỏ men, đọc một lần khi mở sheet
    /** Đọc lại các lớp đã thêm từ DB sau khi sửa hoặc xóa trong popup Edit Glaze. */
    const refreshAdded = async () => {
      const [rows, glazes] = await Promise.all([Store.list('glaze_applications'), Library.glazes()]);
      libs.glazes = glazes; // có thể có men mới tạo trong popup Edit
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (let i = addedLayers.length - 1; i >= 0; i--) {
        const rec = byId.get(addedLayers[i].id);
        if (!rec) { addedLayers.splice(i, 1); continue; }
        const g = glazes.find((x) => x.id === rec.glaze_id) || { id: rec.glaze_id, name: 'Unknown Glaze' };
        addedLayers[i] = { id: rec.id, seq: rec.sequence, glaze: g, detail: applicationSummary(rec), method: rec.method || 'Dip' };
      }
    };
    let skippedNote = '';
    let deleting = false;
    let duplicating = false;
    let seq = maxSeq(apps);
    let sheet;
    const draw = () => {
      const r = sheet.el.querySelector('#ag-root');
      r.innerHTML = `
        ${importRow('ag-import')}
        ${addedLayers.length ? `<div class="section"><div class="section-title">Added Glazes</div><div class="group" id="ag-added">${addedLayers.map((a) => `
          <div class="row" data-sort="${esc(a.id)}"><span class="mat-thumb mat-thumb--lg">${icon('flask', 16)}${Images.tag(thumbs[a.glaze.id] || '')}</span>
            <span class="added-layer"><strong>#${a.seq} ${esc(a.glaze.name)}</strong><span>${methodPrefix(a.method)}${esc(a.detail)}</span></span>
            <button type="button" class="icon-link muted" data-dup-added="${a.id}" aria-label="Duplicate ${esc(a.glaze.name)}" title="Duplicate">${icon('copy', 18)}</button>
            <button type="button" class="icon-link muted" data-edit-added="${a.id}" aria-label="Edit ${esc(a.glaze.name)}">${icon('pencil', 18)}</button>
            <button type="button" class="icon-link muted" data-del-added="${a.id}" aria-label="Remove ${esc(a.glaze.name)}">${icon('xCircle', 20)}</button></div>`).join('')}</div>
          </div><div class="section-title">Add Another Layer</div>` : ''}
        ${skippedNote ? `<div class="ss-note ss-note--warn">${icon('info', 14)}<span>${esc(skippedNote)}</span></div>` : ''}
        ${layerFormHtml(L, libs.glazes, { coneOf: project.cone_temp, withResult: true, photoLabel: 'Result Photo' })}
        <div class="section-footer">You can add the result later after the piece comes out of the kiln.</div>`;
      bindLayerForm(r, L, libs.glazes, draw);
      Images.hydrate(r);
      r.querySelectorAll('[data-edit-added]').forEach((b) => {
        b.onclick = async () => {
          const redraw = () => refreshAdded().then(draw).catch((e) => toast(`Could not refresh: ${e.message}`, 5000));
          const rec = await Store.get('glaze_applications', b.dataset.editAdded);
          if (rec) StageSheets.editGlaze(rec, redraw); else { toast('This layer no longer exists.'); redraw(); }
        };
      });
      // Duplicate (2026-12-05): bản sao thành lớp mới ở cuối (kéo thả để đổi chỗ); không chép ảnh kết quả.
      r.querySelectorAll('[data-dup-added]').forEach((b) => {
        b.onclick = async () => {
          if (duplicating) return; // bấm đúp không tạo hai bản sao
          duplicating = true;
          const item = addedLayers.find((x) => x.id === b.dataset.dupAdded);
          const rec = item && await Store.get('glaze_applications', item.id).catch(() => null);
          if (!rec) { duplicating = false; toast('This layer no longer exists.'); return; }
          sheet.setBusy(true);
          try {
            const nu = Records.glazeApplication({ ...rec, result: '', sequence: ++seq });
            await Store.save('glaze_applications', nu);
            added += 1;
            addedLayers.push({ ...item, id: nu.id, seq: nu.sequence });
          } catch (e) { toast(`Could not duplicate: ${e.message}`, 5000); }
          duplicating = false;
          sheet.setBusy(false);
          draw();
        };
      });
      r.querySelectorAll('[data-del-added]').forEach((b) => {
        b.onclick = async () => {
          const item = addedLayers.find((x) => x.id === b.dataset.delAdded);
          if (!item || !(await confirmRemove('Remove glaze layer?', `${item.glaze.name} (layer #${item.seq}) and its result photos will be removed from this piece.`, 'Remove'))) return;
          if (deleting) return;
          deleting = true;
          try {
            const shots = (await Store.list('photos')).filter((p) => p.glaze_application_id === item.id);
            await Store.remove('glaze_applications', item.id);
            for (const p of shots) await Store.remove('photos', p.id);
            await refreshAdded();
            draw();
            undoToast('Glaze layer removed', async () => {
              await Store.restore('glaze_applications', item.id);
              for (const p of shots) await Store.restore('photos', p.id);
              await refreshAdded().catch(() => {});
              addedLayers.push(item);
              addedLayers.sort((a, b2) => a.seq - b2.seq);
              if (sheet.el.isConnected) draw(); else onDone?.(); // sheet đã đóng thì tải lại màn hình cha
            });
          } catch (e) {
            toast(`Could not remove: ${e.message}`, 5000);
            await refreshAdded().then(draw).catch(() => {});
          } finally { deleting = false; }
        };
      });
      // Kéo thả đổi thứ tự các lớp đã thêm: giữ nguyên tập số thứ tự (#), gán lại theo vị trí mới.
      const box = r.querySelector('#ag-added');
      if (box) enableDragSort(box, {
        onSort: async (ids) => {
          const slots = addedLayers.map((a) => a.seq).sort((x, y) => x - y);
          sheet.setBusy(true); // chặn đóng sheet khi đang ghi
          try {
            const live = new Map((await Store.list('glaze_applications')).map((x) => [x.id, x])); // tải một lần; lớp đã xóa thì bỏ qua
            for (let i = 0; i < ids.length; i++) {
              const rec = live.get(ids[i]);
              if (rec && !rec.deleted_at && rec.sequence !== slots[i]) await Store.save('glaze_applications', { ...Store.editable(rec), sequence: slots[i] });
            }
          } catch (e) {
            toast(`Could not reorder: ${e.message}`, 5000);
          } finally {
            await refreshAdded().catch((e) => toast(`Could not refresh: ${e.message}`, 5000));
            addedLayers.sort((a, b2) => a.seq - b2.seq);
            sheet.setBusy(false);
            draw();
          }
        },
      });
      const imp = r.querySelector('#ag-import');
      imp.onclick = () => pickTileLayers(imp, libs.glazes, async (layers, tile, skipped) => {
        sheet.setBusy(true);
        let done = 0;
        try { for (const l of layers) { await saveLayer(l); done += 1; } } catch (e) {
          toast(`Could not save: ${e.message}. ${done} layer${done === 1 ? '' : 's'} already added.`, 5000);
        }
        sheet.setBusy(false);
        skippedNote = skipped ? `${skipped} layer${skipped === 1 ? '' : 's'} of ${tileTitle(tile)} skipped: glaze not in your library.` : '';
        draw();
      });
      // Đã có lớp đã thêm (kể cả import từ test tile) mà chưa chọn men mới: nút xác nhận thành "Done", bấm là xong, không bắt thêm men.
      const done = !L.glaze && addedLayers.length > 0 && !(L.notes || '').trim() && !(L.result || '').trim() && !L.image; // có chữ/ảnh nhập dở thì không cho Done (tránh mất im lặng)
      sheet.setConfirmEnabled(!!L.glaze || done);
      sheet.setConfirmLabel(done ? 'Done' : 'Add');
      sheet.el.querySelector('#ag-next').disabled = !L.glaze;
      sheet.setCancelLabel(added && addedLayers.length ? 'Skip' : 'Cancel');
    };
    const saveLayer = async (Lx) => {
      const rec = layerRecord(Lx, { project_id: project.id }, ++seq);
      rec.result = Lx.result.trim();
      await Store.save('glaze_applications', rec);
      if (Lx.image) await savePhoto(Lx.image, { project_id: project.id, glaze_application_id: rec.id, category: 'Glazed' });
      if (added === 0 && sortIndex(libs.stages, projectStage(entries) || 'Project') < sortIndex(libs.stages, 'Glazing')) {
        await Store.save('stage_entries', Records.stageEntry({ project_id: project.id, stage: 'Glazing' }));
      }
      added += 1;
      addedLayers.push({ id: rec.id, seq, glaze: Lx.glaze, detail: applicationSummary(rec), method: rec.method || 'Dip' });
    };
    const save = () => (L.glaze ? saveLayer(L) : Promise.resolve());
    sheet = openSheet({
      title: 'Add Glaze', confirmLabel: 'Add', size: 'large', body: '<div id="ag-root"></div>',
      extraHeader: '<button type="button" class="sheet-btn" id="ag-next">Add &amp; Next</button>',
      onCancel: () => { if (added) onDone?.(); },
      onConfirm: (h) => confirmWith(h, save, onDone),
    });
    sheet.el.querySelector('#ag-next').onclick = async () => {
      if (!L.glaze) return;
      try { await save(); } catch (e) { toast(`Could not save: ${e.message}`); return; }
      L = layerDefaults();
      draw();
    };
    draw();
  },

  // ---------- Edit Glaze ----------
  async editGlaze(app, onDone) {
    const libs = await loadLibs();
    const photos = (await Store.list('photos')).filter((p) => p.glaze_application_id === app.id);
    const L = {
      glaze: libs.glazes.find((g) => g.id === app.glaze_id) || null, location: app.glaze_location, method: app.method,
      dip: app.dip_time_seconds || 3, coats: app.coats || 1, notes: app.notes || '', result: app.result || '', image: null,
      date: localDay(app.created_at),
    };
    let sheet;
    const draw = () => {
      const r = sheet.el.querySelector('#eg-root');
      r.innerHTML = `
        ${layerFormHtml(L, libs.glazes, { withResult: true, withPhoto: false })}
        <div class="group" style="margin-top:10px"><div class="row"><span class="row-label">Date</span><span class="row-value"><input type="date" class="row-input" id="eg-date" value="${esc(L.date)}"></span></div></div>
        <div class="section" style="margin-top:14px"><div class="section-title">Result Photos</div>
          <div class="group group-pad">${photos.length ? `<div class="result-row">${photos.map((p) => `<span class="result-thumb"><span class="result-img">${Images.tag(p.thumbnail_path)}</span><button type="button" class="result-x" data-rm="${p.id}" aria-label="Delete photo">${icon('xCircle', 18)}</button></span>`).join('')}</div>` : '<span class="caption">No result photos yet</span>'}</div></div>
        ${photoPickerHtml('layer', L.image, 'New Photo', 'You can add or update the result after the piece comes out of the kiln.')}
        <div class="section"><div class="group"><div class="row"><button type="button" class="link-btn link-btn--danger" id="eg-delete">Delete Glaze Application</button></div></div>
          <div class="section-footer">This will permanently remove this glaze layer from the project.</div></div>`;
      Images.hydrate(r);
      bindLayerForm(r, L, libs.glazes, draw);
      const dateEl = r.querySelector('#eg-date');
      const setDate = () => { if (dateEl.value) L.date = dateEl.value; };
      dateEl.oninput = setDate;
      dateEl.onchange = () => { if (dateEl.value) L.date = dateEl.value; else dateEl.value = L.date; }; // ô để trống thì giữ ngày hiện tại
      r.querySelectorAll('[data-rm]').forEach((b) => {
        b.onclick = async () => {
          const ph = photos.find((p) => p.id === b.dataset.rm);
          if (!ph || !(await askRemovePhoto('result photo'))) return;
          await Store.remove('photos', ph.id);
          const at = photos.indexOf(ph);
          photos.splice(at, 1);
          draw();
          undoToast('Result photo deleted', async () => {
            if (!(await Store.get('glaze_applications', app.id))) { toast('This glaze layer was deleted, so the photo cannot be restored.'); return; }
            await Store.restore('photos', ph.id);
            photos.splice(Math.min(at, photos.length), 0, ph);
            try { draw(); } catch { /* sheet đã đóng */ }
          });
        };
      });
      r.querySelector('#eg-delete').onclick = () => alertDialog({
        title: 'Delete Glaze Application?',
        message: 'This will permanently remove this glaze layer and any associated result photos. This cannot be undone.',
        buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
          for (const p of photos) await Store.remove('photos', p.id);
          await Store.remove('glaze_applications', app.id);
          sheet.close();
          onDone?.();
        } }],
      });
      sheet.setConfirmEnabled(!!L.glaze);
    };
    sheet = openSheet({
      title: 'Edit Glaze', confirmLabel: 'Save', size: 'large', body: '<div id="eg-root"></div>',
      onConfirm: (h) => confirmWith(h, async () => {
        await Store.save('glaze_applications', {
          ...Store.editable(app), glaze_id: L.glaze?.id ?? null, glaze_location: L.location, method: L.method,
          dip_time_seconds: TIMED_METHODS.includes(L.method) ? L.dip : 0, coats: COATED_METHODS.includes(L.method) ? L.coats : 1,
          notes: L.notes, result: L.result.trim(),
          // đổi ngày thì đặt giờ 12:00 của ngày đó; không đổi thì giữ nguyên giờ cũ
          ...(L.date && L.date !== localDay(app.created_at) ? { created_at: new Date(`${L.date}T12:00:00`).toISOString() } : {}),
        });
        if (L.image) await savePhoto(L.image, { project_id: app.project_id, collection_id: app.collection_id, glaze_application_id: app.id, category: 'Glazed' });
      }, onDone),
    });
    draw();
  },

  // ---------- Add Stage ----------
  async addStage(link, onDone) {
    const libs = await loadLibs();
    const def = libs.visible.find((s) => s.base_name === 'Project') || libs.visible[0];
    openSheet({
      title: 'Add Stage', confirmLabel: 'Add',
      body: `<div class="section"><div class="section-title">Stage</div><div class="group">
          <div class="row"><span class="row-label">Stage</span><span class="row-value"><select class="select-inline" id="st-stage">${libs.visible.map((s) => `<option value="${esc(s.base_name)}" ${s === def ? 'selected' : ''}>${esc(s.display_name)}</option>`).join('')}</select></span></div>
          <div class="row"><span class="row-label">Date</span><span class="row-value"><input type="date" class="row-input" id="st-date" value="${localDay(Date.now())}"></span></div></div></div>
        <div class="section"><div class="section-title">Details</div><div class="group">
          <div class="row"><input class="row-input left" id="st-loc" placeholder="Location"></div>
          <div class="row"><input class="row-input left" id="st-notes" placeholder="Notes"></div></div></div>`,
      onConfirm: (h) => confirmWith(h, async () => {
        const v = (id) => h.el.querySelector(`#${id}`).value;
        const date = v('st-date') ? new Date(`${v('st-date')}T12:00:00`).toISOString() : new Date().toISOString();
        await Store.save('stage_entries', Records.stageEntry({ ...link, stage: v('st-stage'), date, location: v('st-loc').trim(), notes: v('st-notes').trim() }));
      }, onDone),
    });
  },

  // ---------- Next Step: collection ----------
  async advanceCollection(col, onDone) {
    const libs = await loadLibs();
    const d = await Store.load('stage_entries', 'collection_items', 'glaze_applications');
    const entries = d.stage_entries.filter((e) => e.collection_id === col.id);
    const items = d.collection_items.filter((i) => i.collection_id === col.id).sort((a, b) => a.item_index - b.item_index);
    const fallback = projectStage(entries) || 'Project';
    const stageOf = (i) => i.stage || fallback;
    const lowest = items.length ? [...items.map(stageOf)].sort((a, b) => sortIndex(libs.stages, a) - sortIndex(libs.stages, b))[0] : fallback;
    const target = nextStage(libs.stages, lowest) || libs.visible[0];
    const mixed = new Set(items.map(stageOf)).size > 1;
    const st = {
      targetId: target?.id, applyAll: !mixed, selected: new Set(), kiln: Library.defaultKiln(libs.kilns), firingCone: '', kilnType: '', kilnName: '', shelf: '',
      photo: null, location: '', notes: '', layer: layerDefaults(), samePrice: true, price: '', prices: {},
    };
    let sheet;
    const cfg = () => libs.stages.find((s) => s.id === st.targetId) || target;
    const eligible = () => items.filter((i) => sortIndex(libs.stages, stageOf(i)) < cfg().sort_order);
    const affected = () => (st.applyAll ? eligible() : eligible().filter((i) => st.selected.has(i.id)));
    if (mixed) eligible().forEach((i) => st.selected.add(i.id));

    const draw = () => {
      const c = cfg();
      const type = c.stage_type;
      const ok = eligible();
      const aff = affected();
      let sections = '';
      if (type === 'kiln') sections = kilnSection(st, libs, cfg, 'ac');
      else if (type === 'glazing') sections = `<div class="section"><div class="section-title">Glaze Application</div>${layerFormHtml(st.layer, libs.glazes, { coneOf: col.cone_temp })}</div>`;
      else if (type === 'completion') sections = photoPickerHtml('stage', st.photo, 'Finished Photo');
      else if (type === 'sale') {
        const total = st.samePrice ? (Money.parse(st.price) || 0) * aff.length : aff.reduce((sum, i) => sum + (Money.parse(st.prices[i.id]) || 0), 0);
        sections = `<div class="section"><div class="section-title">Sale Info</div><div class="group">
          <div class="row"><span class="grow">Same Price for All</span>${toggle('ac-same', st.samePrice)}</div>
          ${st.samePrice ? `<div class="row"><span class="unit">₫</span><input class="row-input left" id="ac-price" inputmode="decimal" placeholder="Price per piece" value="${esc(st.price)}"></div>`
    : aff.map((i) => `<div class="row"><span class="row-label">Item ${i.item_index + 1}</span><span class="unit">₫</span><input class="row-input left" data-price="${i.id}" inputmode="decimal" placeholder="0.00" value="${esc(st.prices[i.id] || '')}"></div>`).join('')}
          <div class="row"><span class="grow">Total (${aff.length} items)</span><strong>${Money.both(total)}</strong></div></div></div>`;
      } else if (type !== 'archive') sections = photoPickerHtml('stage', st.photo, 'Photo', 'Capture a photo of your pieces at this stage.');

      const r = sheet.el.querySelector('#ac-root');
      r.innerHTML = `
        <div class="ss-header"><strong>${esc(col.name)}</strong><span class="ss-flow">${stageChip(libs.stages, lowest)} ${icon('chevronRight', 14)} ${stageChip(libs.stages, c.base_name)}</span>
          <span class="caption">${aff.length} of ${col.quantity} items</span></div>
        <div class="section"><div class="section-title">Move to Stage</div><div class="group">
          <div class="row"><span class="row-label">Move to</span><span class="row-value"><button type="button" class="picker" id="ac-target"><span class="picker-text">${esc(c.display_name)}</span>${icon('chevrons', 12)}</button></span></div></div></div>
        <div class="section"><div class="section-title">Items to Move</div><div class="group">
          <div class="row"><span class="grow">Apply to All Eligible</span>${toggle('ac-all', st.applyAll)}</div>
          ${st.applyAll ? (ok.length < items.length ? `<div class="row"><span class="caption">${ok.length} of ${col.quantity} items will be moved (others are already at or past ${esc(c.display_name)})</span></div>` : '')
    : items.map((i) => {
      const can = ok.includes(i);
      return `<label class="row ${can ? '' : 'is-dim'}"><input type="checkbox" data-item="${i.id}" ${st.selected.has(i.id) && can ? 'checked' : ''} ${can ? '' : 'disabled'}>
        <span class="grow">Item ${i.item_index + 1}${can ? '' : ' · already there'}</span>${stageChip(libs.stages, stageOf(i))}</label>`;
    }).join('')}</div>${!st.applyAll ? `<div class="section-footer">Only items behind ${esc(c.display_name)} can be selected.</div>` : ''}</div>
        ${sections}
        <div class="section"><div class="section-title">Details</div><div class="group">
          ${type !== 'kiln' ? `<div class="row"><input class="row-input left" id="ac-loc" placeholder="Location…" value="${esc(st.location)}"></div>` : ''}
          <div class="row"><input class="row-input left" id="ac-notes" placeholder="Notes…" value="${esc(st.notes)}"></div></div></div>`;
      sheet.setConfirmEnabled(aff.length > 0);
      const $ = (id) => r.querySelector(`#${id}`);
      $('ac-target').onclick = () => openMenu($('ac-target'), [{ items: libs.visible.map((s) => ({ label: s.display_name, selected: s.id === st.targetId, onSelect: () => { st.targetId = s.id; draw(); } })) }]);
      $('ac-all').onchange = (e) => { st.applyAll = e.target.checked; draw(); };
      r.querySelectorAll('[data-item]').forEach((cb) => { cb.onchange = () => { if (cb.checked) st.selected.add(cb.dataset.item); else st.selected.delete(cb.dataset.item); draw(); }; });
      if ($('ac-loc')) $('ac-loc').oninput = (e) => { st.location = e.target.value; };
      $('ac-notes').oninput = (e) => { st.notes = e.target.value; };
      if ($('ac-same')) $('ac-same').onchange = (e) => { st.samePrice = e.target.checked; draw(); };
      if ($('ac-price')) $('ac-price').onchange = (e) => { st.price = e.target.value; draw(); };
      r.querySelectorAll('[data-price]').forEach((i) => { i.onchange = () => { st.prices[i.dataset.price] = i.value; draw(); }; });
      bindKilnSection(r, st, libs, cfg, 'ac', draw);
      fillGlazeThumbs(r, libs.glazes);
      bindPhotoPicker(r, 'stage', (img) => { st.photo = img; draw(); }, () => st.photo);
      if (type === 'glazing') bindLayerForm(r, st.layer, libs.glazes, draw);
    };

    sheet = openSheet({
      title: 'Next Step', confirmLabel: 'Move', size: 'large', body: '<div id="ac-root"></div>',
      onConfirm: (h) => confirmWith(h, async () => {
        const c = cfg();
        const aff = affected();
        const kiln = c.stage_type === 'kiln';
        await Store.save('stage_entries', Records.stageEntry({
          collection_id: col.id, stage: c.base_name, location: kiln ? kilnLocation(st) || st.location : st.location, notes: st.notes,
          firing_cone: kiln ? st.firingCone : '', kiln_type: kiln ? st.kilnType : '',
        }));
        const moving = new Set(aff.map((i) => i.id));
        for (const i of items) {
          const patch = {};
          if (moving.has(i.id)) patch.stage = c.base_name; else if (!i.stage) patch.stage = fallback;
          if (c.stage_type === 'sale' && moving.has(i.id)) {
            const p = Money.parse(st.samePrice ? st.price : st.prices[i.id]);
            if (p > 0) patch.sale_price = p;
          }
          if (Object.keys(patch).length) await Store.save('collection_items', { ...Store.editable(i), ...patch });
        }
        if (st.photo) await savePhoto(st.photo, { collection_id: col.id, category: c.stage_type === 'completion' ? 'Finished' : 'Process' });
        if (c.stage_type === 'glazing' && st.layer.glaze) {
          const colApps = d.glaze_applications.filter((a) => a.collection_id === col.id);
          if (st.applyAll || aff.length === items.length) {
            const rec = layerRecord(st.layer, { collection_id: col.id }, maxSeq(colApps.filter((a) => !a.collection_item_id)) + 1);
            await Store.save('glaze_applications', rec);
            if (st.layer.image) await savePhoto(st.layer.image, { collection_id: col.id, glaze_application_id: rec.id, category: 'Glazed' });
          } else {
            for (const i of aff) {
              await Store.save('glaze_applications', layerRecord(st.layer, { collection_item_id: i.id }, maxSeq(colApps.filter((a) => a.collection_item_id === i.id)) + 1));
            }
          }
        }
      }, onDone),
    });
    draw();
  },

  // ---------- Add Glaze: collection or one item ----------
  async addCollectionGlaze(col, { item = null } = {}, onDone) {
    const libs = await loadLibs();
    const d = await Store.load('stage_entries', 'collection_items', 'glaze_applications');
    const items = d.collection_items.filter((i) => i.collection_id === col.id).sort((a, b) => a.item_index - b.item_index);
    const apps = d.glaze_applications.filter((a) => a.collection_id === col.id);
    const entries = d.stage_entries.filter((e) => e.collection_id === col.id);
    const L = layerDefaults();
    const st = { all: items.length <= 1, selected: new Set() };
    let sheet;
    const draw = () => {
      const r = sheet.el.querySelector('#cg-root');
      r.innerHTML = `
        ${item ? `<div class="ss-note ss-note--ok">${icon('info', 14)}<span>This glaze will be added to Item ${item.item_index + 1} only, not the whole collection.</span></div>` : `
        <div class="section"><div class="section-title">Apply To</div><div class="group">
          <div class="row"><span class="grow">Apply to All Items</span>${toggle('cg-all', st.all)}</div>
          ${st.all ? '' : items.map((i) => `<label class="row"><input type="checkbox" data-item="${i.id}" ${st.selected.has(i.id) ? 'checked' : ''}><span class="grow">Item ${i.item_index + 1}</span></label>`).join('')}
        </div><div class="section-footer">${st.all ? 'Glaze will be added to the entire collection.' : 'Glaze will be added to selected items only.'}</div></div>`}
        ${importRow('cg-import')}
        ${layerFormHtml(L, libs.glazes, { coneOf: col.cone_temp, withResult: true, photoLabel: 'Result (after firing)' })}
        <div class="section-footer">Optional: add or update the result later by tapping the glaze card.</div>`;
      bindLayerForm(r, L, libs.glazes, draw);
      const imp = r.querySelector('#cg-import');
      imp.onclick = () => {
        if (!item && !st.all && !st.selected.size) { toast('Select the items first.'); return; }
        pickTileLayers(imp, libs.glazes, (layers) => confirmWith(sheet, () => saveLayers(layers), () => { sheet.close(); onDone?.(); }));
      };
      const all = r.querySelector('#cg-all');
      if (all) all.onchange = () => { st.all = all.checked; draw(); };
      r.querySelectorAll('[data-item]').forEach((cb) => { cb.onchange = () => { if (cb.checked) st.selected.add(cb.dataset.item); else st.selected.delete(cb.dataset.item); draw(); }; });
      sheet.setConfirmEnabled(!!L.glaze && (!!item || st.all || st.selected.size > 0));
    };
    const saveLayers = async (layers) => {
        const glazingIdx = sortIndex(libs.stages, 'Glazing');
        const fallback = projectStage(entries) || 'Project';
        const targets = item ? [item] : st.all ? [] : items.filter((i) => st.selected.has(i.id));
        const saveOne = async (Lx, link, seq) => {
          const rec = layerRecord(Lx, link, seq);
          rec.result = Lx.result.trim();
          await Store.save('glaze_applications', rec);
          if (Lx.image) await savePhoto(Lx.image, { collection_id: col.id, glaze_application_id: rec.id, category: 'Glazed' });
        };
        for (let k = 0; k < layers.length; k++) {
          if (!targets.length) await saveOne(layers[k], { collection_id: col.id }, maxSeq(apps.filter((a) => !a.collection_item_id)) + 1 + k);
          else for (const i of targets) await saveOne(layers[k], { collection_item_id: i.id }, maxSeq(apps.filter((a) => a.collection_item_id === i.id)) + 1 + k);
        }
        for (const i of targets.length ? targets : items) {
          if (sortIndex(libs.stages, i.stage || fallback) < glazingIdx) await Store.save('collection_items', { ...Store.editable(i), stage: 'Glazing' });
        }
        if (!item && sortIndex(libs.stages, fallback) < glazingIdx) await Store.save('stage_entries', Records.stageEntry({ collection_id: col.id, stage: 'Glazing' }));
    };
    sheet = openSheet({
      title: item ? `Item ${item.item_index + 1} Glaze` : 'Add Glaze', confirmLabel: 'Add', size: 'large', body: '<div id="cg-root"></div>',
      onConfirm: (h) => confirmWith(h, () => saveLayers([L]), onDone),
    });
    draw();
  },
};
