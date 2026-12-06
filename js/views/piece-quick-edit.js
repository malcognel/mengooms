// Popup sửa nhanh món/collection mở khi bấm thẻ ở My Pieces (2026-12-05).
// Món: tên, form, đất, method, vị trí, cân nặng, kích thước, độ dày, quai, danh sách men (sửa, nhân bản, xóa, kéo thả, thêm), ghi chú.
// Collection: các trường chung (kích thước, men theo từng item nằm ở trang chi tiết qua "Open full page").
import { esc } from '../core/dom.js?v=3e2d44cfd7';
import { Store } from '../core/store.js?v=3e2d44cfd7';
import { Router } from '../core/router.js?v=3e2d44cfd7';
import { FORMING_METHODS } from '../data/constants.js?v=3e2d44cfd7';
import { Library } from '../data/library.js?v=3e2d44cfd7';
import { Records } from '../data/records.js?v=3e2d44cfd7';
import { applicationSummary, glazeThumbs } from '../data/derive.js?v=3e2d44cfd7';
import { Images } from '../core/images.js?v=3e2d44cfd7';
import { formPickerHtml, bindFormPicker } from '../ui/form-picker.js?v=3e2d44cfd7';
import { icon } from '../ui/icons.js?v=3e2d44cfd7';
import { openMenu, openSheet, toast } from '../ui/overlay.js?v=3e2d44cfd7';
import { segmented, bindSegmented, toggle, num, fmtNum } from '../ui/controls.js?v=3e2d44cfd7';
import { FiringCost } from '../data/firing-cost.js?v=3e2d44cfd7';
import { weightStageRow, dimStageRow, shapeRowsHtml, readShapeRows, bindShapeRows } from '../ui/shape-fields.js?v=3e2d44cfd7';
import { methodPrefix } from '../ui/method-icons.js?v=3e2d44cfd7';
import { enableDragSort } from '../ui/photo-tools.js?v=3e2d44cfd7';
import { GlazeUsage } from '../data/glaze-usage.js?v=3e2d44cfd7';
import { StageSheets } from './stage-sheets.js?v=3e2d44cfd7';
import { deleteGlazeApp, convertWeight } from './project-detail.js?v=3e2d44cfd7';

let opening = false;

/** @param {{kind:'project'|'collection', rec:object, getCtx:()=>object, reload:()=>Promise<void>, table:string}} o */
export async function openQuickEdit({ kind, rec, getCtx, reload, table }) {
  if (opening) return; // bấm nhanh nhiều lần không mở chồng popup
  opening = true;
  const clays = await Library.clays().catch(() => []).finally(() => { opening = false; });
  const isProject = kind === 'project';
  const d = { ...rec, forming_method: rec.forming_method || '', weight_unit: rec.weight_unit || 'lb', dim_unit: rec.dim_unit || 'in' };
  let methodChanged = false;
  let thumbs = {}; // ảnh nhỏ men: glazeThumbs đọc từ DB, nạp lại sau mỗi lần đổi danh sách men
  let sheet = null;
  const page = `${isProject ? '#project/' : '#collection/'}${rec.id}`;
  const apps = () => [...(getCtx().appsByProject?.[rec.id] || [])].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  const field = (id) => sheet?.el.querySelector(`#${id}`);

  /** Đọc các ô đang hiển thị vào d (trước mỗi lần vẽ lại và trước khi lưu). */
  const collect = () => {
    if (!sheet?.el.isConnected) return;
    const v = (id) => field(id);
    if (v('qe-name')) d.name = v('qe-name').value;
    if (v('qe-clay-text')) d.clay_body = v('qe-clay-text').value;
    if (v('qe-loc')) d.location = v('qe-loc').value;
    if (v('qe-notes')) d.notes = v('qe-notes').value;
    if (!isProject) return;
    readShapeRows(sheet.el, 'qe', d);
    for (const [id, key, whole] of [['qe-lb', 'weight_pounds', true], ['qe-oz', 'weight_ounces', true], ['qe-kg', 'weight_kg'], ['qe-l', 'dim_length'], ['qe-w', 'dim_width'], ['qe-h', 'dim_height'], ['qe-garea', 'glaze_area_cm2']]) {
      const input = v(id);
      if (!input) continue;
      const n = num(input.value);
      d[key] = n === null ? 0 : whole ? Math.trunc(n) : n;
    }
  };

  const glazesHtml = () => {
    const ctx = getCtx();
    const list = apps();
    return `<div><span class="field-label">GLAZES</span>
      ${list.length ? `<div class="group" id="qe-glazes">${list.map((a) => {
    const g = ctx.glazesById[a.glaze_id];
    return `<div class="row" data-sort="${esc(a.id)}"><span class="mat-thumb mat-thumb--lg">${icon('flask', 16)}${Images.tag(g ? thumbs[g.id] || '' : '')}</span><span class="added-layer"><strong>#${a.sequence} ${esc(g ? g.name : 'Unknown Glaze')}</strong><span>${methodPrefix(a.method || 'Dip')}${esc(applicationSummary(a))}</span></span>
      <button type="button" class="icon-link muted" data-qe-dup="${esc(a.id)}" aria-label="Duplicate layer" title="Duplicate">${icon('copy', 18)}</button>
      <button type="button" class="icon-link muted" data-qe-edit="${esc(a.id)}" aria-label="Edit layer">${icon('pencil', 18)}</button>
      <button type="button" class="icon-link muted" data-qe-del="${esc(a.id)}" aria-label="Delete layer">${icon('trash', 18)}</button></div>`;
  }).join('')}</div>` : '<div class="caption">No glazes applied yet</div>'}
      <button type="button" class="link-btn" id="qe-add-glaze">${icon('plusCircle', 16)}<span>Add Glaze</span></button></div>`;
  };

  const geoHtml = () => {
    const lb = d.weight_unit === 'lb';
    return `<div class="group">
      <div class="row row-header"><span>Weight</span>${segmented('qe-wunit', ['kg', 'lb'], d.weight_unit)}</div>
      ${weightStageRow('qe', d)}
      <div class="row"><span class="row-value">${lb
    ? `<input class="row-input num" id="qe-lb" inputmode="numeric" placeholder="0" value="${fmtNum(d.weight_pounds)}" aria-label="Pounds"><span class="unit">lb</span><span class="vsep"></span><input class="row-input num" id="qe-oz" inputmode="numeric" placeholder="0" value="${fmtNum(d.weight_ounces)}" aria-label="Ounces"><span class="unit">oz</span>`
    : `<input class="row-input num" id="qe-kg" inputmode="decimal" placeholder="0" value="${fmtNum(d.weight_kg)}" aria-label="Kilograms"><span class="unit">kg</span>`}</span></div>
      <div class="row row-header"><span>Dimensions</span>${segmented('qe-dunit', ['cm', 'in'], d.dim_unit)}</div>
      ${dimStageRow('qe', d)}
      <div class="row"><span class="row-value">
        <span class="unit">L</span><input class="row-input num" id="qe-l" inputmode="decimal" placeholder="0" value="${fmtNum(d.dim_length)}" aria-label="Length"><span class="vsep"></span>
        <span class="unit">W</span><input class="row-input num" id="qe-w" inputmode="decimal" placeholder="0" value="${fmtNum(d.dim_width)}" aria-label="Width"><span class="vsep"></span>
        <span class="unit">H</span><input class="row-input num" id="qe-h" inputmode="decimal" placeholder="0" value="${fmtNum(d.dim_height)}" aria-label="Height"></span></div>
      <div class="row"><label class="row-label" for="qe-garea">Glaze area</label><span class="row-value"><input class="row-input num" id="qe-garea" inputmode="decimal" placeholder="${Math.round(GlazeUsage.area({ ...d, glaze_area_cm2: null })) || 'auto'}" value="${fmtNum(d.glaze_area_cm2)}" aria-label="Glaze area in square centimetres"><span class="unit">cm²</span></span></div>
      ${shapeRowsHtml('qe', d)}
    </div>`;
  };

  const bodyHtml = () => `<div class="field-group">
      <button type="button" class="link-btn" id="qe-open">Open full page (photos, stages, ${isProject ? 'cost' : 'items'})</button>
      <div><label class="field-label" for="qe-name">NAME</label><input class="field" id="qe-name" maxlength="120" value="${esc(d.name || '')}"></div>
      <div><span class="field-label">FORM</span>${formPickerHtml('qe-form', d.form || '')}</div>
      <div><span class="field-label">CLAY BODY</span>${clays.length
    ? `<button type="button" class="picker ${d.clay_body ? 'is-dark' : 'is-placeholder'}" id="qe-clay"><span class="picker-text">${esc(d.clay_body || 'Select…')}</span>${icon('chevrons', 11)}</button>`
    : `<input class="field" id="qe-clay-text" placeholder="Stoneware…" value="${esc(d.clay_body || '')}">`}</div>
      <div><span class="field-label">METHOD</span><button type="button" class="picker" id="qe-method"><span class="picker-text">${esc(d.forming_method || 'Select…')}</span>${icon('chevrons', 11)}</button></div>
      <div><label class="field-label" for="qe-loc">LOCATION</label><input class="field" id="qe-loc" placeholder="Studio shelf…" value="${esc(d.location || '')}"></div>
      ${isProject ? `<div><span class="field-label">FIRING</span>${FiringCost.providers().length > 1 ? `<button type="button" class="picker" id="qe-fprov"><span class="picker-text">${esc(FiringCost.provider(d.firing_provider_id).name)}</span>${icon('chevrons', 11)}</button>` : ''}
        <div class="row"><span class="grow"><span>Single firing</span><span class="caption">Glaze fired on raw clay, no bisque firing in the cost</span></span>${toggle('qe-single', FiringCost.isSingle(d))}</div></div>` : ''}
      ${isProject ? `<div><span class="field-label">SIZE AND WEIGHT</span><div id="qe-geo">${geoHtml()}</div></div>${glazesHtml()}` : ''}
      <div><label class="field-label" for="qe-notes">NOTES</label><textarea class="textarea" id="qe-notes">${esc(d.notes || '')}</textarea></div>
    </div>`;

  /** Làm mới danh sách men sau khi thêm/sửa/xóa/nhân bản/đổi chỗ: tải lại dữ liệu màn hình rồi vẽ lại popup. */
  const loadThumbs = async () => { if (isProject) thumbs = await glazeThumbs(getCtx().glazes || []).catch(() => ({})); };
  await loadThumbs();

  const afterGlazeChange = async () => {
    const wasDirty = sheet.isDirty(); // thao tác men đã lưu ngay vào DB nên vẽ lại không tạo thay đổi chưa lưu
    const edits0 = sheet.editCount();
    collect();
    await reload().catch((e) => toast(`Could not refresh: ${e.message}`, 5000));
    await loadThumbs();
    render();
    if (sheet.editCount() === edits0) sheet.setDirty(wasDirty); // người dùng gõ xen vào lúc chờ thì giữ cờ dirty
  };

  const bind = (el) => {
    const name = field('qe-name');
    name.oninput = () => sheet.setConfirmEnabled(!!name.value.trim());
    sheet.setConfirmEnabled(!!name.value.trim());
    bindFormPicker(el, 'qe-form', () => d.form, (v) => { d.form = v; });
    const clayBtn = field('qe-clay');
    if (clayBtn) clayBtn.onclick = () => openMenu(clayBtn, Library.claySections(clays, (c) => c.name === d.clay_body, (c) => {
      collect(); d.clay_body = c.name; Library.markClayUsed(c); render();
    }));
    const methodBtn = field('qe-method');
    methodBtn.onclick = () => openMenu(methodBtn, [{ items: FORMING_METHODS.map((m) => ({
      label: m, selected: m === d.forming_method, onSelect: () => { collect(); d.forming_method = m; methodChanged = true; render(); },
    })) }]);
    field('qe-open').onclick = async () => { await sheet.requestCancel?.(); if (!sheet.el.isConnected) Router.navigate(page); };
    if (!isProject) return;
    const fpb = field('qe-fprov');
    if (fpb) fpb.onclick = () => openMenu(fpb, [{ items: FiringCost.providers().map((x) => ({ label: x.name, selected: x.id === FiringCost.provider(d.firing_provider_id).id, onSelect: () => { collect(); d.firing_provider_id = x.id; render(); } })) }]);
    field('qe-single').onchange = (e) => { d.single_fire = e.target.checked; };
    bindSegmented(el, 'qe-wunit', (u) => { collect(); convertWeight(d, u); d.weight_unit = u; render(); });
    bindSegmented(el, 'qe-dunit', (u) => {
      collect();
      if (u !== d.dim_unit) {
        const conv = (v) => (v > 0 ? Math.round((u === 'cm' ? v * 2.54 : v / 2.54) * 10) / 10 : v);
        d.dim_length = conv(d.dim_length); d.dim_width = conv(d.dim_width); d.dim_height = conv(d.dim_height);
      }
      d.dim_unit = u;
      render();
    });
    bindShapeRows(el, 'qe', d, collect, render);
    ['qe-l', 'qe-w', 'qe-h'].forEach((id) => { const i = field(id); if (i) i.onchange = () => { collect(); render(); }; });
    field('qe-add-glaze').onclick = () => StageSheets.addGlaze(rec, afterGlazeChange);
    el.querySelectorAll('[data-qe-edit]').forEach((b) => { b.onclick = () => { const a = apps().find((x) => x.id === b.dataset.qeEdit); if (a) StageSheets.editGlaze(a, afterGlazeChange); }; });
    el.querySelectorAll('[data-qe-del]').forEach((b) => { b.onclick = () => { const a = apps().find((x) => x.id === b.dataset.qeDel); if (a) deleteGlazeApp(a, getCtx(), afterGlazeChange); }; });
    let dupBusy = false;
    el.querySelectorAll('[data-qe-dup]').forEach((b) => {
      b.onclick = async () => {
        if (dupBusy) return;
        const a = apps().find((x) => x.id === b.dataset.qeDup);
        if (!a) return;
        dupBusy = true;
        try {
          const top = apps().reduce((m, x) => Math.max(m, x.sequence || 0), 0);
          await Store.save('glaze_applications', Records.glazeApplication({ ...a, result: '', sequence: top + 1 }));
        } catch (e) { toast(`Could not duplicate: ${e.message}`, 5000); }
        dupBusy = false;
        afterGlazeChange();
      };
    });
    const box = field('qe-glazes');
    let chain = Promise.resolve(); // các lần thả nối đuôi nhau
    if (box) enableDragSort(box, {
      onSort: (ids) => {
        chain = chain.then(async () => {
          const recs = ids.map((id) => apps().find((x) => x.id === id));
          if (recs.some((r) => !r)) { await afterGlazeChange(); return; }
          const old = recs.map((r) => r.sequence || 0);
          const slots = [...old].sort((x, y) => x - y);
          const saved = [];
          try {
            for (let i = 0; i < recs.length; i++) {
              if (old[i] !== slots[i]) { await Store.save('glaze_applications', { ...Store.editable(recs[i]), sequence: slots[i] }); saved.push(i); }
            }
          } catch (e) {
            for (const i of saved) await Store.save('glaze_applications', { ...Store.editable(recs[i]), sequence: old[i] }).catch(() => {});
            toast(`Could not reorder: ${e.message}`, 5000);
          }
          await afterGlazeChange();
        });
        return chain;
      },
    });
  };

  const render = () => {
    collect();
    const root = sheet.el.querySelector('#qe-root');
    root.innerHTML = bodyHtml();
    bind(root);
    Images.hydrate(root);
  };

  sheet = openSheet({
    title: isProject ? 'Edit Piece' : 'Edit Collection', confirmLabel: 'Save', size: 'large', body: '<div id="qe-root"></div>',
    onMount(el, h) { sheet = h; const root = el.querySelector('#qe-root'); root.innerHTML = bodyHtml(); bind(root); Images.hydrate(root); }, // onMount chạy trước khi openSheet trả về nên lấy handle từ tham số
    onConfirm: async (h) => {
      h.setBusy(true);
      try {
        collect();
        const cur = (isProject ? getCtx().projectsById : getCtx().collectionsById)?.[rec.id] || rec; // bản mới nhất lúc lưu
        const patch = {
          name: (d.name || '').trim(), form: d.form || '', clay_body: (d.clay_body || '').trim(), location: (d.location || '').trim(), notes: d.notes || '',
          ...(methodChanged ? { forming_method: d.forming_method } : {}),
        };
        if (isProject) {
          for (const k of ['weight_unit', 'weight_stage', 'weight_kg', 'weight_pounds', 'weight_ounces', 'dim_unit', 'dim_stage', 'dim_length', 'dim_width', 'dim_height', 'glaze_area_cm2',
            'wall_cm', 'base_cm', 'handle_l_cm', 'handle_w_cm', 'handle_t_cm', 'handle_weight_g', 'has_handle', 'single_fire', 'firing_provider_id']) patch[k] = d[k];
          const clay = clays.find((c) => c.name === patch.clay_body);
          const sh = clay ? Library.shrinkagePercent(clay) : 0;
          if (clays.length) patch.fired_shrink_pct = sh > 0 ? sh : null; // kho đất không tải được thì giữ độ co cũ
        }
        await Store.save(table, { ...Store.editable(cur), ...patch });
      } catch (e) {
        toast(`Could not save: ${e.message}`, 5000);
        h.setBusy(false);
        return false;
      }
      await reload().catch((e) => toast(`Saved, but could not refresh: ${e.message}`, 5000));
      return true;
    },
  });
}
