// Settings > Glaze Usage Rules: sửa số g/100 cm², hao hụt, tỉ lệ vùng tráng, SG, chất rắn (js/data/glaze-usage.js).
import { esc } from '../core/dom.js';
import { Money } from '../core/money.js';
import { GLAZE_METHODS } from '../data/constants.js';
import { GlazeUsage, DEFAULT_RULES } from '../data/glaze-usage.js';
import { openSheet, toast } from '../ui/overlay.js';
import { segmented, bindSegmented } from '../ui/controls.js';

// Số hình học và hao hụt cân (2026-12-03): [khóa, nhãn, đơn vị].
const GEO_FIELDS = [
  ['bisqueShrink', 'Shrinkage wet → bisque', '%'],
  ['firedShrink', 'Shrinkage wet → fired, if the clay has none', '%'],
  ['wall', 'Wall thickness, if the piece has none', 'cm'],
  ['base', 'Base thickness, if the piece has none', 'cm'],
  ['foot', 'Unglazed foot on the outside', 'cm'],
  ['handleArea', 'Handle area, if no handle size', 'cm²'],
  ['weightLoss', 'Weight lost wet → fired', '%'],
];

const input = (id, value, label) => `<input class="row-input num gr-num" id="${id}" inputmode="decimal" autocomplete="off" aria-label="${esc(label)}" value="${esc(value)}">`;

export function openGlazeRules() {
  return new Promise((resolve) => {
    const r = GlazeUsage.rules();
    const st = { weightPriceIs: r.weightPriceIs };
    const body = (rules) => `
      <div class="section"><div class="section-title">Per application method</div><div class="group">
        ${GLAZE_METHODS.map((m, i) => `<div class="row"><span class="row-label">${esc(m)}</span><span class="row-value">
          ${input(`gr-g-${i}`, rules.methods[m].g100, `${m} grams of dry glaze per 100 square centimetres`)}<span class="unit">g/100 cm²</span>
          ${input(`gr-w-${i}`, rules.methods[m].waste, `${m} waste percent`)}<span class="unit">% lost</span></span></div>`).join('')}
      </div><div class="section-footer">Grams of dry glaze per 100 cm² for one dip or pour, or for one coat. Brush, Spray, Top Coat and Bottom Coat are multiplied by the number of coats. Waste covers drips, the bucket and overspray.</div></div>
      <div class="section"><div class="section-title">Area by glaze location</div><div class="group">
        ${Object.keys(rules.locations).map((k, i) => `<div class="row"><span class="grow">${esc(k)}</span><span class="row-value">${input(`gr-l-${i}`, rules.locations[k], `${k} percent of area`)}<span class="unit">%</span></span></div>`).join('')}
      </div><div class="section-footer">Share of the whole surface (inside and outside) that the location covers. "Other" is used for locations you typed yourself.</div></div>
      <div class="section"><div class="section-title">Glaze slurry</div><div class="group">
        <div class="row"><span class="grow">Specific gravity (SG)</span><span class="row-value">${input('gr-sg', rules.sg, 'Specific gravity')}</span></div>
        <div class="row"><span class="grow">Solids in wet glaze</span><span class="row-value">${input('gr-solids', rules.solids, 'Solids percent')}<span class="unit">%</span></span></div>
        <div class="row"><span class="grow">Price per kg or lb is for</span>${segmented('gr-weight', [{ value: 'dry', label: 'Dry powder' }, { value: 'wet', label: 'Wet glaze' }], st.weightPriceIs)}</div>
      </div><div class="section-footer">Used to turn dry grams into wet grams and ml. To find the solids: weigh 100 ml of your glaze, dry it, weigh again. Prices per ml or L always use the wet volume.</div></div>
      <div class="section"><div class="section-title">Piece size and weight</div><div class="group">
        ${GEO_FIELDS.map(([k, label, unit]) => `<div class="row"><span class="grow">${esc(label)}</span><span class="row-value">${input(`gr-geo-${k}`, rules.geometry[k] ?? '', label).replace('value=""', 'value="" placeholder="not set"')}<span class="unit">${esc(unit)}</span></span></div>`).join('')}
      </div><div class="section-footer">Glazing is done at bisque size: wet size − bisque shrinkage. Sizes measured after firing are turned back into wet size with the clay's shrinkage, or the number above. Weight lost wet → fired turns a weight taken after firing back into wet clay for the clay cost; weigh a piece wet and again after firing to find it. Leave it empty to use wet weights only.</div></div>
      <button type="button" class="link-btn" id="gr-reset">Reset to defaults</button>
      <div class="section-footer">Defaults per 100 cm² of bisque surface (1 ml wet = 0.725 g dry): Dip 4.7 g (6.5 ml), Pour 5.4 g (7.5 ml), Brush 1.9 g (2.6 ml) per coat, Spray 8 g (11 ml, overspray included), Top Coat 2.2 g, Bottom Coat 2.5 g, SG 1.45. These are amounts used, so waste starts at 0. The glaze area uses bisque size (wet size − 7%), the wall and base thickness and no glaze on the foot. To measure your own: weigh a 5 × 5 cm bisque tile before and after glazing, let it dry, and multiply the gain by 4. Solids and location shares are starting guesses: change them to match your studio. Example cost: a 10 cm mug glazed all over by dipping uses about ${Math.round(GlazeUsage.estimate({ method: 'Dip', glaze_location: 'All Over' }, { dim_length: 10, dim_width: 10, dim_height: 10, dim_unit: 'cm' }, null, rules).dryG)} g of dry glaze with these rules.</div>`;

    openSheet({
      title: 'Glaze Usage Rules', confirmLabel: 'Save', size: 'large',
      body: body(r),
      onMount(el) {
        bindSegmented(el, 'gr-weight', (v) => { st.weightPriceIs = v; });
        el.querySelector('#gr-reset').onclick = async () => {
          await GlazeUsage.reset();
          const d = GlazeUsage.rules();
          GLAZE_METHODS.forEach((m, i) => { el.querySelector(`#gr-g-${i}`).value = d.methods[m].g100; el.querySelector(`#gr-w-${i}`).value = d.methods[m].waste; });
          Object.keys(d.locations).forEach((k, i) => { el.querySelector(`#gr-l-${i}`).value = d.locations[k]; });
          el.querySelector('#gr-sg').value = d.sg;
          el.querySelector('#gr-solids').value = d.solids;
          el.querySelector(`.segmented[data-name="gr-weight"] [data-value="${d.weightPriceIs}"]`)?.click();
          GEO_FIELDS.forEach(([k]) => { el.querySelector(`#gr-geo-${k}`).value = d.geometry[k] ?? ''; });
          toast('Glaze usage rules reset to the defaults.');
        };
      },
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const el = sheet.el;
        const n = (id) => Money.parse(el.querySelector(`#${id}`).value);
        const next = { methods: {}, locations: {}, weightPriceIs: st.weightPriceIs };
        GLAZE_METHODS.forEach((m, i) => { next.methods[m] = { g100: n(`gr-g-${i}`), waste: n(`gr-w-${i}`) }; });
        Object.keys(r.locations).forEach((k, i) => { next.locations[k] = n(`gr-l-${i}`); });
        next.sg = n('gr-sg');
        next.solids = n('gr-solids');
        next.geometry = {};
        for (const [k] of GEO_FIELDS) {
          const raw = el.querySelector(`#gr-geo-${k}`).value.trim();
          next.geometry[k] = raw === '' ? null : Money.parse(raw);
        }
        const g = next.geometry;
        const geoBad = Object.entries(g).some(([k, v]) => v !== null && (!Number.isFinite(v) || v < 0))
          || g.bisqueShrink === null || g.bisqueShrink >= 50 || g.firedShrink === null || g.firedShrink >= 50 || (g.weightLoss !== null && g.weightLoss >= 90);
        if (geoBad) { toast('Piece size and weight: shrinkage must be below 50% and weight lost below 90%. Only weight lost may be empty.', 5000); return false; }
        const bad = [...Object.values(next.methods).flatMap((x) => [x.g100, x.waste]), ...Object.values(next.locations), next.sg, next.solids]
          .some((x) => !Number.isFinite(x) || x < 0);
        if (bad || !(next.sg > 0) || !(next.solids > 0) || next.solids > 100) { toast('Please enter numbers of 0 or more. SG and solids must be above 0, solids at most 100%.', 5000); return false; }
        const ok = await GlazeUsage.save(next);
        if (!ok) toast('Saved on this device. Could not reach your account.');
        resolve(true);
        return true;
      },
    });
  });
}
