// Settings > Firing Costs (2026-12-03): giá nung thuê theo kích thước, chủ dự án tự cài số (js/data/firing-cost.js).
import { esc } from '../core/dom.js';
import { Money } from '../core/money.js';
import { FiringCost, DEFAULT_FIRING } from '../data/firing-cost.js';
import { openSheet, toast } from '../ui/overlay.js';
import { toggle } from '../ui/controls.js';

// [khóa, nhãn, đơn vị]
const FIELDS = [
  ['bisque', 'Bisque firing factor', '₫ per cm³'],
  ['glaze', 'Glaze firing factor', '₫ per cm³'],
  ['minPerPiece', 'Minimum per piece', '₫'],
  ['minHeight', 'Pieces lower than', 'cm'],
  ['shortHeight', '… count as height', 'cm'],
  ['smallMax', 'Small piece (charm, pendant) up to', 'cm'],
  ['smallPrice', 'Small piece price', '₫'],
  ['outsidePct', 'Extra for materials bought elsewhere', '%'],
  ['roundTo', 'Round to', '₫'],
  ['maxSize', 'Largest size the kiln takes', 'cm'],
];

// Ví dụ của tiệm: ly đường kính 7 cm, cao 9 cm.
const EX = { dim_length: 7, dim_width: 7, dim_height: 9, dim_unit: 'cm' };
const EX_SMALL = { dim_length: 3, dim_width: 3, dim_height: 4, dim_unit: 'cm' };

const input = (id, value, label) => `<input class="row-input num gr-num" id="${id}" inputmode="decimal" autocomplete="off" aria-label="${esc(label)}" value="${esc(value)}">`;

function draft(el, st) {
  const r = { ...FiringCost.rules(), outsideMaterials: st.outside };
  for (const [k] of FIELDS) {
    const v = Money.parse(el.querySelector(`#fc-${k}`).value);
    if (Number.isFinite(v) && v >= 0) r[k] = v;
  }
  return r;
}

function exampleHtml(r) {
  const tr = (label, q) => `<div class="row"><span class="grow"><span>${label}</span>${q?.how ? `<span class="caption">${esc(q.how)}</span>` : ''}</span><span class="row-value">${q ? Money.vnd(q.amount) : 'not charged'}</span></div>`;
  return `<div class="section"><div class="section-title">Example</div><div class="group">
    ${tr('Cup 7 × 7 × 9 cm, bisque firing', FiringCost.quote(EX, 'bisque', r))}
    ${tr('Cup 7 × 7 × 9 cm, glaze firing', FiringCost.quote(EX, 'glaze', r))}
    ${tr('Charm 3 × 3 × 4 cm, glaze firing', FiringCost.quote(EX_SMALL, 'glaze', r))}
  </div><div class="section-footer">Changes show here as you type. Press Save to keep them.</div></div>`;
}

export function openFiringCosts() {
  return new Promise((resolve) => {
    const r = FiringCost.rules();
    const st = { outside: r.outsideMaterials };
    openSheet({
      title: 'Firing Costs', confirmLabel: 'Save', size: 'large',
      body: `<div class="section"><div class="section-title">Price per piece</div><div class="group">
          ${FIELDS.map(([k, label, unit]) => `<div class="row"><span class="grow">${esc(label)}</span><span class="row-value">${input(`fc-${k}`, r[k], label)}<span class="unit">${esc(unit)}</span></span></div>`).join('')}
          <div class="row"><span class="grow"><span>I use materials bought elsewhere</span><span class="caption">Adds the extra % above to every firing</span></span>${toggle('fc-outside', st.outside)}</div>
        </div><div class="section-footer">Each firing of a piece costs length × width × height (cm, the size you entered) × the factor. Set a factor to 0 to leave that firing out, for example if you bisque fire at home. Pieces lower than the height above are charged at the lower height. Small pieces get the fixed price. Anything below the minimum is charged the minimum. The cost shows in MATERIAL COST on each piece and collection.</div></div>
        <div id="fc-example">${exampleHtml(r)}</div>
        <button type="button" class="link-btn" id="fc-reset">Reset to defaults</button>
        <div class="section-footer">Defaults: factor 65 for each firing, minimum 20.000 ₫, under 5 cm counts as 4 cm, charms up to 5 cm 7.000 ₫, +15% for materials bought elsewhere, rounded to 1.000 ₫, kiln limit 35 cm. Not included yet: renting a whole shelf or a whole kiln.</div>`,
      onMount(el) {
        const ex = el.querySelector('#fc-example');
        const redo = () => { ex.innerHTML = exampleHtml(draft(el, st)); };
        el.addEventListener('input', (e) => { if (e.target.closest?.('.gr-num')) redo(); });
        el.querySelector('#fc-outside').onchange = (e) => { st.outside = e.target.checked; redo(); };
        el.querySelector('#fc-reset').onclick = () => {
          for (const [k] of FIELDS) el.querySelector(`#fc-${k}`).value = DEFAULT_FIRING[k];
          const t = el.querySelector('#fc-outside');
          if (t.checked !== DEFAULT_FIRING.outsideMaterials) { t.checked = DEFAULT_FIRING.outsideMaterials; st.outside = t.checked; }
          redo();
          toast('Defaults filled in. Press Save to keep them.');
        };
      },
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const el = sheet.el;
        const next = { outsideMaterials: st.outside };
        for (const [k] of FIELDS) {
          const v = Money.parse(el.querySelector(`#fc-${k}`).value);
          if (!Number.isFinite(v) || v < 0) { toast('Please enter numbers of 0 or more.', 4000); return false; }
          next[k] = v;
        }
        const ok = await FiringCost.save(next);
        if (!ok) toast('Saved on this device. Could not reach your account.');
        resolve(true);
        return true;
      },
    });
  });
}
