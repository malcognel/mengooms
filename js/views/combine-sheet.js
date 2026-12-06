// Combine selected pieces into a new or existing collection. Photos are shared by storage path, not re-uploaded.
import { esc } from '../core/dom.js?v=fd6302d638';
import { Store } from '../core/store.js?v=fd6302d638';
import { Router } from '../core/router.js?v=fd6302d638';
import { Images } from '../core/images.js?v=fd6302d638';
import { Records, uuid } from '../data/records.js?v=fd6302d638';
import { displayPhoto, projectStage, stageChip } from '../data/derive.js?v=fd6302d638';
import { icon } from '../ui/icons.js?v=fd6302d638';
import { openSheet, toast } from '../ui/overlay.js?v=fd6302d638';
import { segmented, bindSegmented, toggle } from '../ui/controls.js?v=fd6302d638';
import { deleteSilently } from './piece-actions.js?v=fd6302d638';

const pos = (v) => (v > 0 ? v : null);

export function openCombineSheet(pieces, ctx, stages, onDone) {
  const same = (k) => new Set(pieces.map((p) => p[k] || '')).size <= 1;
  const first = pieces[0] || {};
  const st = { mode: 'new', name: pieces.length === 1 ? first.name || '' : '', target: null, removeOriginals: true };
  const collections = [...ctx.collections].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  let sheet;

  const shared = (label, k) => `<div class="row"><span class="row-label">${label}</span><span class="row-value">${same(k) ? esc(first[k] || '—') : '<span class="muted">Varies — stored per item</span>'}</span></div>`;

  const draw = () => {
    const r = sheet.el.querySelector('#cb-root');
    r.innerHTML = `
      <div class="section">${segmented('cb-mode', [{ value: 'new', label: 'New Collection' }, { value: 'existing', label: 'Existing Collection' }], st.mode, 'segmented--full')}</div>
      ${st.mode === 'new'
    ? `<div class="section"><div class="section-title">Name</div><div class="group"><div class="row"><input class="row-input left" id="cb-name" placeholder="Collection Name" value="${esc(st.name)}"></div></div></div>`
    : `<div class="section"><div class="section-title">Select Collection</div><div class="group">${collections.length ? collections.map((c) => `
        <button type="button" class="row cb-col" data-col="${c.id}"><span class="grow" style="text-align:left"><strong>${esc(c.name || 'Untitled Collection')}</strong><span class="caption">${c.quantity} items${c.form ? ` · ${esc(c.form)}` : ''}</span></span>${st.target === c.id ? icon('check', 16) : ''}</button>`).join('') : '<div class="row"><span class="caption">No collections yet</span></div>'}</div></div>`}
      <div class="section"><div class="section-title">${pieces.length} Piece${pieces.length === 1 ? '' : 's'}</div><div class="group">${pieces.map((p) => {
    const ph = displayPhoto(p, ctx.photosByProject[p.id]);
    return `<div class="row"><span class="pj-thumb" style="width:40px;height:40px">${icon('cup', 14)}${ph ? Images.tag(ph.thumbnail_path || ph.image_path) : ''}</span>
          <span class="grow"><strong>${esc(p.name || 'Untitled')}</strong><span class="caption">${esc([p.form, p.clay_body].filter(Boolean).join(' · '))}</span></span>
          ${stageChip(stages, projectStage(ctx.stagesByProject[p.id]))}</div>`;
  }).join('')}</div></div>
      <div class="section"><div class="section-title">Shared Properties</div><div class="group">${shared('Form', 'form')}${shared('Clay Body', 'clay_body')}${shared('Method', 'forming_method')}</div>
        <div class="section-footer">When all items share the same value, it shows at the collection level. Otherwise each item keeps its own.</div></div>
      <div class="section"><div class="group"><div class="row"><span class="grow">Remove original projects</span>${toggle('cb-remove', st.removeOriginals)}</div></div>
        <div class="section-footer">${st.removeOriginals ? 'The original projects will be deleted after combining. All photos, glazes, and stage history are preserved.' : 'The original projects will be kept alongside the collection.'}</div></div>`;
    Images.hydrate(r);
    bindSegmented(r, 'cb-mode', (m) => { st.mode = m; draw(); });
    const name = r.querySelector('#cb-name');
    if (name) name.oninput = () => { st.name = name.value; sync(); };
    r.querySelectorAll('[data-col]').forEach((b) => { b.onclick = () => { st.target = b.dataset.col; draw(); }; });
    r.querySelector('#cb-remove').onchange = (e) => { st.removeOriginals = e.target.checked; draw(); };
    sync();
  };
  const sync = () => {
    sheet.setConfirmLabel(st.mode === 'new' ? 'Create' : 'Add');
    sheet.setConfirmEnabled(st.mode === 'new' ? !!st.name.trim() : !!st.target);
  };

  sheet = openSheet({
    title: 'Combine', confirmLabel: 'Create', size: 'large', body: '<div id="cb-root"></div>',
    async onConfirm(h) {
      h.setBusy(true);
      try {
        const id = await save(pieces, ctx, st);
        toast('Combined into collection');
        onDone?.();
        Router.navigate(`#collection/${id}`);
        return true;
      } catch (e) {
        toast(`Could not combine: ${e.message}`, 5000);
        h.setBusy(false);
        return false;
      }
    },
  });
  draw();
}

async function save(pieces, ctx, st) {
  const same = (k) => new Set(pieces.map((p) => p[k] || '')).size <= 1;
  const first = pieces[0];
  let col;
  let startIndex = 0;
  if (st.mode === 'new') {
    col = Records.collection({
      name: st.name.trim(), form: same('form') ? first.form : '', clay_body: same('clay_body') ? first.clay_body : '',
      forming_method: same('forming_method') ? first.forming_method : 'Wheel Thrown', quantity: pieces.length,
      location: first.location || '', studio_name: same('studio_name') ? first.studio_name : '', cone_temp: same('cone_temp') ? first.cone_temp : '',
      weight_unit: first.weight_unit, dim_unit: first.dim_unit, all_weights_same: false, all_dimensions_same: false,
    });
    await Store.save('collections', col);
    const firstStage = projectStage(ctx.stagesByProject[first.id]);
    if (firstStage) await Store.save('stage_entries', Records.stageEntry({ collection_id: col.id, stage: firstStage }));
  } else {
    col = Store.editable(ctx.collectionsById[st.target]);
    const existing = ctx.itemsByCollection[col.id] || [];
    startIndex = existing.reduce((m, i) => Math.max(m, i.item_index + 1), 0);
    for (const field of ['form', 'clay_body', 'forming_method']) {
      if (!pieces.some((p) => (p[field] || '') !== (col[field] || ''))) continue;
      for (const it of existing) if (!it[field]) await Store.save('collection_items', { ...Store.editable(it), [field]: col[field] });
    }
    col.quantity = startIndex + pieces.length;
    col.all_weights_same = false;
    col.all_dimensions_same = false;
    await Store.save('collections', col);
  }

  for (let n = 0; n < pieces.length; n++) {
    const p = pieces[n];
    const itemId = uuid();
    const photos = ctx.photosByProject[p.id] || [];
    const cover = displayPhoto(p, photos) || photos[0];
    await Store.save('collection_items', Records.collectionItem({
      id: itemId, collection_id: col.id, item_index: startIndex + n, notes: p.notes, stage: projectStage(ctx.stagesByProject[p.id]),
      clay_body: p.clay_body !== col.clay_body ? p.clay_body : null,
      forming_method: p.forming_method !== col.forming_method ? p.forming_method : null,
      form: p.form !== col.form ? p.form : null,
      cone_temp: p.cone_temp !== col.cone_temp ? p.cone_temp : null,
      weight_pounds: pos(p.weight_pounds), weight_ounces: pos(p.weight_ounces), weight_kg: pos(p.weight_kg),
      dim_length: pos(p.dim_length), dim_width: pos(p.dim_width), dim_height: pos(p.dim_height),
      sale_price: p.sale_price ?? null,
      image_path: cover?.image_path ?? null, thumbnail_path: cover?.thumbnail_path ?? null,
    }));
    for (const a of ctx.appsByProject[p.id] || []) {
      await Store.save('glaze_applications', {
        ...Records.glazeApplication({
          collection_item_id: itemId, glaze_id: a.glaze_id, sequence: a.sequence, glaze_location: a.glaze_location,
          method: a.method, dip_time_seconds: a.dip_time_seconds, coats: a.coats, notes: a.notes,
        }),
        result: a.result || '',
      });
    }
    for (const ph of photos) {
      await Store.save('photos', Records.photo({ collection_id: col.id, category: ph.category || 'Process', image_path: ph.image_path, thumbnail_path: ph.thumbnail_path }));
    }
  }
  if (st.removeOriginals) {
    for (const p of pieces) await deleteSilently('project', p);
  }
  return col.id;
}
