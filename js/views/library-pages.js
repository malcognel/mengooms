// Settings sub-pages: Glaze Components, Clay Costs and Edit Stages.
import { Pack } from '../core/money.js?v=86a3fff1a9';
import { Money } from '../core/money.js?v=86a3fff1a9';
import { esc } from '../core/dom.js?v=86a3fff1a9';
import { Store } from '../core/store.js?v=86a3fff1a9';
import { Router } from '../core/router.js?v=86a3fff1a9';
import { MATERIAL_CATEGORIES, STAGE_COLOR_VAR } from '../data/constants.js?v=86a3fff1a9';
import { Library } from '../data/library.js?v=86a3fff1a9';
import { Records, uuid } from '../data/records.js?v=86a3fff1a9';
import { icon } from '../ui/icons.js?v=86a3fff1a9';
import { Images } from '../core/images.js?v=86a3fff1a9';
import { matThumb } from '../ui/mat-chips.js?v=86a3fff1a9';
import { openSheet, alertDialog, confirmDialog, toast } from '../ui/overlay.js?v=86a3fff1a9';
import { segmented, bindSegmented, selectField } from '../ui/controls.js?v=86a3fff1a9';
import { mount, loadingHtml, emptyHtml, errorHtml, backHeader, bindBack } from './support.js?v=86a3fff1a9';

const go = (hash) => Router.navigate(hash);

/** Load, then draw; failures get the shared error state with retry. */
async function load(host, work, draw, retry) {
  host.innerHTML = loadingHtml();
  try {
    await work();
  } catch (e) {
    host.innerHTML = errorHtml(e);
    host.querySelector('[data-act="retry"]').onclick = retry;
    return;
  }
  draw();
}

const attempt = async (work, what) => {
  try { await work(); return true; } catch (e) { toast(`Could not ${what}: ${e.message}`, 5000); return false; }
};

// ---------------------------------------------------------------------
// Glaze Components
// ---------------------------------------------------------------------
export const GlazeComponentsView = (() => {
  let host = null;
  let materials = [];
  let search = '';

  const draw = () => {
    const q = search.trim().toLowerCase();
    const list = materials.filter((m) => !q || (m.name || '').toLowerCase().includes(q));
    const groups = MATERIAL_CATEGORIES.map((cat) => [cat, list.filter((m) => (m.category || 'Other') === cat)]).filter(([, l]) => l.length);
    host.innerHTML = `${backHeader('Settings', '#settings')}
      <div class="page-header"><h1 class="page-title">Glaze Components</h1>
        <button type="button" class="btn btn-primary btn-sm" id="gc-add">${icon('plus', 14)} Component</button></div>
      <div class="search-row"><div class="search">${icon('search', 16)}<input type="text" id="gc-q" placeholder="Search materials…" value="${esc(search)}" aria-label="Search materials"></div></div>
      <p class="caption page-caption">Only enabled materials appear when you add ingredients to a glaze recipe. Turn off built-in materials you don't use; custom materials can be deleted.</p>
      ${groups.length ? groups.map(([cat, items]) => `
        <div class="section"><div class="section-title">${esc(cat)}</div><div class="group">${items.map((m) => `
          <div class="row">
            <span class="grow">${esc(m.name)} <span class="badge ${m.is_default ? 'badge--muted' : 'badge--cobalt'}">${m.is_default ? 'Default' : 'Custom'}</span></span>
            <label class="switch" title="Enabled"><input type="checkbox" data-toggle="${esc(m.id)}" ${m.is_enabled !== false ? 'checked' : ''} aria-label="Enable ${esc(m.name)}"><span class="switch-track"></span></label>
            ${m.is_default ? '<span class="icon-spacer"></span>' : `<button type="button" class="icon-link danger" data-del="${esc(m.id)}" aria-label="Delete ${esc(m.name)}">${icon('trash', 16)}</button>`}
          </div>`).join('')}</div></div>`).join('')
    : emptyHtml({ icon: 'search', title: q ? 'No matches' : 'No Components', text: q ? `Nothing matches "${search.trim()}".` : 'Tap + to add glaze materials.' })}`;
    bindBack(host, go);
    const input = host.querySelector('#gc-q');
    input.oninput = () => {
      search = input.value;
      const at = input.selectionStart;
      draw();
      const n = host.querySelector('#gc-q');
      n.focus();
      n.setSelectionRange(at, at);
    };
    host.querySelectorAll('[data-toggle]').forEach((cb) => {
      cb.onchange = async () => {
        const m = materials.find((x) => x.id === cb.dataset.toggle);
        const want = cb.checked;
        const ok = await attempt(async () => { Object.assign(m, await Library.saveMaterial(m, { is_enabled: want }), { virtual: false }); }, 'update the material');
        if (!ok) cb.checked = !want;
      };
    });
    host.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = async () => {
        const m = materials.find((x) => x.id === b.dataset.del);
        if (!(await confirmDialog(`Delete "${m.name}"?`, 'It will no longer appear in the ingredient list. Existing recipes keep it.', 'Delete', true))) return;
        if (await attempt(() => Store.remove('glaze_component_materials', m.id), 'delete the material')) view.render();
      };
    });
    host.querySelector('#gc-add').onclick = addSheet;
  };

  const addSheet = () => {
    openSheet({
      title: 'Add Component', confirmLabel: 'Save',
      body: `<div class="field-group">
        <div><label class="field-label" for="gca-name">NAME</label><input class="field" id="gca-name" placeholder="Material name…"></div>
        <div><label class="field-label" for="gca-cat">CATEGORY</label>${selectField('gca-cat', MATERIAL_CATEGORIES, 'Other')}</div></div>`,
      onMount(el, sheet) {
        sheet.setConfirmEnabled(false);
        const n = el.querySelector('#gca-name');
        n.oninput = () => sheet.setConfirmEnabled(!!n.value.trim());
      },
      async onConfirm(sheet) {
        const name = sheet.el.querySelector('#gca-name').value.trim();
        if (materials.some((m) => (m.name || '').toLowerCase() === name.toLowerCase())) { toast('That material is already in your list.'); return false; }
        sheet.setBusy(true);
        const order = materials.reduce((m, x) => Math.max(m, x.sort_order || 0), 0) + 1;
        const ok = await attempt(() => Store.save('glaze_component_materials', Records.componentMaterial({ name, category: sheet.el.querySelector('#gca-cat').value, sort_order: order })), 'save the material');
        if (!ok) { sheet.setBusy(false); return false; }
        view.render();
        return true;
      },
    });
  };

  const view = {
    render() {
      host = mount('glaze-components', { narrow: true });
      return load(host, async () => { materials = await Library.materials(); }, draw, () => view.render());
    },
    cleanup() { host = null; },
  };
  return view;
})();

// ---------------------------------------------------------------------
// Clay Costs
// ---------------------------------------------------------------------
export const ClayCostsView = (() => {
  let host = null;
  let costs = [];
  let clays = [];

  const draw = () => {
    host.innerHTML = `${backHeader('Settings', '#settings')}
      <div class="page-header"><h1 class="page-title">Clay Costs</h1>
        <button type="button" class="btn btn-primary btn-sm" id="cc-add">${icon('plus', 14)} Cost</button></div>
      ${costs.length ? `<div class="group">${costs.map((c) => {
    const clayRec = clays.find((x) => x.name === c.material_name);
    const linked = !!clayRec;
    return `<button type="button" class="row cc-row" data-id="${esc(c.id)}">${matThumb(clayRec ? clayRec.thumbnail_path || clayRec.image_path : '', 'clay')}
      <span class="grow" style="text-align:left"><strong>${esc(c.material_name)}</strong><span class="caption">Clay${linked ? ' · Linked to Clay Library' : ''}${Pack.describe(c) ? ` · ${esc(Pack.describe(c))}` : ''}</span></span>
      <span class="gd-amt">${Money.both(c.cost_per_unit)}/${esc(c.unit)}</span>${icon('chevronRight', 14)}</button>`;
  }).join('')}</div>` : emptyHtml({ icon: 'shapes', title: 'No Clay Costs', text: 'Add your clay costs to track cost per piece.' })}`;
    bindBack(host, go);
    Images.hydrate(host);
    host.querySelector('#cc-add').onclick = () => sheet(null);
    host.querySelectorAll('.cc-row').forEach((b) => { b.onclick = () => sheet(costs.find((c) => c.id === b.dataset.id)); });
  };

  const sheet = (cost) => {
    const st = { unit: cost ? (cost.pack_unit || cost.unit) : 'kg' };
    const linkedId = cost ? clays.find((c) => c.name === cost.material_name)?.id || '' : '';
    openSheet({
      title: cost ? 'Edit Clay Cost' : 'Add Clay Cost', confirmLabel: 'Save',
      body: `<div class="section"><div class="section-title">Clay</div><div class="group">
          ${clays.length ? `<div class="row"><span class="row-label">${cost ? 'Link to Clay' : 'Select Clay'}</span><span class="row-value">
            <select class="select-inline" id="cc-clay"><option value="">${cost ? 'Custom name' : 'Choose from library…'}</option>${clays.map((c) => `<option value="${esc(c.id)}" ${c.id === linkedId ? 'selected' : ''}>${esc(c.name)}${c.brand ? ` · ${esc(c.brand)}` : ''}</option>`).join('')}</select></span></div>`
    : '<div class="row"><span class="caption">No clays in library yet</span></div>'}
          <div class="row"><input class="row-input left" id="cc-name" placeholder="Clay name…" value="${esc(cost ? cost.material_name : '')}"></div>
        </div><div class="section-footer">Select from your library to link the cost, or enter a name manually.</div></div>
        <div class="section"><div class="section-title">Cost</div><div class="group"><div class="row">
          <span class="unit">₫</span><input class="row-input left" id="cc-cost" inputmode="decimal" placeholder="0" value="${cost ? (cost.pack_price ?? cost.cost_per_unit) : ''}">
          <span class="unit">for</span><input class="row-input left" id="cc-pack" inputmode="decimal" placeholder="1" value="${cost ? (cost.pack_size ?? 1) : 1}" aria-label="Pack size">
          ${segmented('cc-unit', Pack.UNITS, st.unit)}</div></div>
          <div class="section-footer">The price of one pack and its size, for example 500.000 ₫ for 12.5 kg or 120.000 ₫ for 500 g. The cost per kg or lb is worked out for you.</div></div>
        ${cost ? '<button type="button" class="link-btn link-btn--danger" id="cc-del">Delete Cost</button>' : ''}`,
      onMount(el, sh) {
        bindSegmented(el, 'cc-unit', (u) => { st.unit = u; });
        const sel = el.querySelector('#cc-clay');
        if (sel) sel.onchange = () => { const c = clays.find((x) => x.id === sel.value); if (c) el.querySelector('#cc-name').value = c.name; };
        const del = el.querySelector('#cc-del');
        if (del) {
          del.onclick = async () => {
            if (!(await confirmDialog('Delete this cost?', 'The clay stays; only its price is removed.', 'Delete', true))) return;
            if (await attempt(() => Store.remove('material_costs', cost.id), 'delete the cost')) { sh.close(); view.render(); }
          };
        }
      },
      async onConfirm(sh) {
        const name = sh.el.querySelector('#cc-name').value.trim();
        const f = Pack.fields(sh.el.querySelector('#cc-cost').value, sh.el.querySelector('#cc-pack').value, st.unit);
        if (!name || !f) { toast('Enter a clay name, a price above 0 and a pack size above 0.'); return false; }
        sh.setBusy(true);
        const rec = cost
          ? { ...Store.editable(cost), material_name: name, ...f }
          : Records.materialCost({ material_name: name, ...f, category: 'Clay' });
        if (!(await attempt(() => Store.save('material_costs', rec), 'save the cost'))) { sh.setBusy(false); return false; }
        view.render();
        return true;
      },
    });
  };

  const view = {
    render() {
      host = mount('clay-costs', { narrow: true });
      return load(host, async () => {
        const [c, l] = await Promise.all([Store.list('material_costs').catch(() => []), Library.clays().catch(() => [])]);
        costs = c.filter((x) => (x.category || 'Clay') === 'Clay').sort((a, b) => (a.material_name || '').localeCompare(b.material_name || ''));
        clays = l;
      }, draw, () => view.render());
    },
    cleanup() { host = null; },
  };
  return view;
})();

// ---------------------------------------------------------------------
// Edit Stages
// ---------------------------------------------------------------------
const GLYPHS = {
  'circle.fill': '●', 'square.fill': '■', 'triangle.fill': '▲', 'diamond.fill': '◆', 'star.fill': '★', 'heart.fill': '♥',
  'leaf.fill': '❦', 'drop.fill': '◉', flame: '♨︎', 'flame.fill': '♨︎', paintbrush: '✎', 'paintbrush.fill': '✐',
  'hands.sparkles': '✋︎', 'hammer.fill': '⚒︎', 'wrench.fill': '⚙︎', scissors: '✂︎', eye: '◎', lightbulb: '☀︎',
  'bolt.fill': 'ϟ', sparkles: '✦', 'sun.max.fill': '☼', 'moon.fill': '☾', wind: '≋', snowflake: '❄︎',
  'cube.fill': '❒', 'cylinder.fill': '▮', 'cone.fill': '▼', 'pyramid.fill': '△',
  'checkmark.circle': '✓', 'dollarsign.circle': '$', archivebox: '▤',
};
const ICON_OPTIONS = Object.keys(GLYPHS).slice(0, 28);
const glyph = (name) => GLYPHS[name] || '●';
const CATS = [{ value: 'planning', label: 'Planning' }, { value: 'active', label: 'Active' }, { value: 'firing', label: 'Firing' }, { value: 'complete', label: 'Complete' }];
const isDefault = (s) => String(s.id).startsWith('default-');

export const EditStagesView = (() => {
  let host = null;
  let stages = [];

  /** Built-in defaults live only in memory until the first edit; write them all then so order and ids are stable. */
  const materialize = async () => {
    if (!stages.some(isDefault)) return;
    for (const s of stages) {
      if (!isDefault(s)) continue;
      const rec = { ...Records.stageConfig({ ...s, id: undefined }), id: uuid(), is_built_in: true };
      await Store.save('stage_configurations', rec);
      Object.assign(s, rec);
    }
  };

  const save = (s) => Store.save('stage_configurations', Store.editable(s));

  const draw = () => {
    const visible = stages.filter((s) => s.is_visible !== false).length;
    host.innerHTML = `${backHeader('Settings', '#settings')}
      <div class="page-header"><h1 class="page-title">Edit Stages</h1></div>
      <div class="section"><div class="section-title">Workflow Stages · ${visible} of ${stages.length} visible</div>
        <div class="group">${stages.map((s, i) => `<div class="row es-row ${s.is_visible === false ? 'is-dim' : ''}">
          <span class="es-icon" style="color:${STAGE_COLOR_VAR[s.color_category] || 'var(--cobalt)'}">${glyph(s.icon)}</span>
          <button type="button" class="es-main grow" data-edit="${i}"><span>${esc(s.display_name)}${!s.is_built_in && !isDefault(s) ? ' <span class="badge badge--cobalt">Custom</span>' : ''}</span>
            ${s.is_built_in && s.display_name !== s.base_name ? `<span class="caption">${esc(s.base_name)}</span>` : ''}</button>
          <button type="button" class="icon-link muted" data-up="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>&uarr;</button>
          <button type="button" class="icon-link muted" data-down="${i}" aria-label="Move down" ${i === stages.length - 1 ? 'disabled' : ''}>&darr;</button>
          <label class="switch" title="Visible"><input type="checkbox" data-vis="${i}" ${s.is_visible !== false ? 'checked' : ''} aria-label="Show ${esc(s.display_name)}"><span class="switch-track"></span></label>
        </div>`).join('')}</div>
        <div class="section-footer">Use the arrows to reorder. Click a stage to edit it. Hidden stages are skipped when advancing.</div></div>
      <button type="button" class="link-btn link-btn--medium" id="es-add">${icon('plusCircle', 16)}<span>Add Custom Stage</span></button>`;
    bindBack(host, go);
    const move = async (i, d) => {
      if (!(await attempt(async () => {
        await materialize();
        [stages[i], stages[i + d]] = [stages[i + d], stages[i]];
        for (let n = 0; n < stages.length; n++) if (stages[n].sort_order !== n) { stages[n].sort_order = n; await save(stages[n]); }
      }, 'reorder stages'))) await view.render();
      else draw();
    };
    host.querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => move(+b.dataset.up, -1); });
    host.querySelectorAll('[data-down]').forEach((b) => { b.onclick = () => move(+b.dataset.down, 1); });
    host.querySelectorAll('[data-vis]').forEach((cb) => {
      cb.onchange = async () => {
        const ok = await attempt(async () => {
          await materialize();
          const s = stages[+cb.dataset.vis];
          s.is_visible = cb.checked;
          await save(s);
        }, 'update the stage');
        if (ok) draw(); else view.render();
      };
    });
    host.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => stageSheet(stages[+b.dataset.edit]); });
    host.querySelector('#es-add').onclick = () => stageSheet(null);
  };

  const stageSheet = (stage) => {
    const st = { icon: stage ? stage.icon || 'circle.fill' : 'circle.fill', cat: stage ? stage.color_category : 'active' };
    const custom = stage && !stage.is_built_in && !isDefault(stage);
    openSheet({
      title: stage ? 'Edit Stage' : 'Add Stage', confirmLabel: 'Save',
      body: `<div class="field-group">
        <div><label class="field-label" for="es-name">NAME</label><input class="field" id="es-name" placeholder="${stage ? 'Stage name' : 'e.g. Drying, Trimming, Sanding'}" value="${esc(stage ? stage.display_name : '')}">
          ${stage && (stage.is_built_in || isDefault(stage)) ? `<div class="caption">Original name: ${esc(stage.base_name)}</div>` : ''}</div>
        <div><span class="field-label">ICON</span><div class="es-icons">${ICON_OPTIONS.map((ic) => `<button type="button" class="es-icon-opt ${ic === st.icon ? 'is-on' : ''}" data-icon="${ic}" aria-label="${ic}">${glyph(ic)}</button>`).join('')}</div></div>
        <div><span class="field-label">CATEGORY</span>${segmented('es-cat', CATS, st.cat, 'segmented--full')}</div>
        ${custom ? '<button type="button" class="link-btn link-btn--danger" id="es-del">Delete Stage</button><div class="caption">Projects currently at this stage keep their stage history. The stage will no longer appear in pickers.</div>' : ''}
      </div>`,
      onMount(el, sh) {
        const name = el.querySelector('#es-name');
        sh.setConfirmEnabled(!!name.value.trim());
        name.oninput = () => sh.setConfirmEnabled(!!name.value.trim());
        el.querySelectorAll('[data-icon]').forEach((b) => {
          b.onclick = () => { st.icon = b.dataset.icon; el.querySelectorAll('[data-icon]').forEach((x) => x.classList.toggle('is-on', x === b)); };
        });
        bindSegmented(el, 'es-cat', (v) => { st.cat = v; });
        const del = el.querySelector('#es-del');
        if (del) {
          del.onclick = () => alertDialog({
            title: 'Delete Stage?', message: `This will remove "${stage.display_name}" from your workflow. Existing stage entries will be preserved.`,
            buttons: [{ label: 'Cancel', role: 'cancel' }, { label: 'Delete', role: 'destructive', onClick: async () => {
              if (await attempt(() => Store.remove('stage_configurations', stage.id), 'delete the stage')) { sh.close(); view.render(); }
            } }],
          });
        }
      },
      async onConfirm(sh) {
        const name = sh.el.querySelector('#es-name').value.trim();
        if (!name) return false;
        sh.setBusy(true);
        const ok = await attempt(async () => {
          await materialize();
          if (stage) {
            Object.assign(stage, { display_name: name, icon: st.icon, color_category: st.cat });
            if (!stage.is_built_in) stage.base_name = name;
            await save(stage);
          } else {
            await Store.save('stage_configurations', {
              ...Records.stageConfig({ base_name: name, display_name: name, icon: st.icon, color_category: st.cat, sort_order: stages.reduce((m, s) => Math.max(m, s.sort_order), -1) + 1 }),
              is_built_in: false,
            });
          }
        }, 'save the stage');
        if (!ok) { sh.setBusy(false); return false; }
        view.render();
        return true;
      },
    });
  };

  const view = {
    render() {
      host = mount('edit-stages', { narrow: true });
      return load(host, async () => { stages = (await Library.stages()).slice(); }, draw, () => view.render());
    },
    cleanup() { host = null; },
  };
  return view;
})();
