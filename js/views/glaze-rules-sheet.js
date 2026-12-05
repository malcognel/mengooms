// Settings > Glaze Usage Rules: sửa số g/100 cm², hao hụt, tỉ lệ vùng tráng, SG, chất rắn, số hình học,
// hệ số công thức diện tích theo hình dáng (js/data/glaze-usage.js). Mọi quy tắc tính men và đất nằm ở đây (2026-12-03).
import { esc } from '../core/dom.js?v=4f2cc08c2a';
import { Money } from '../core/money.js?v=4f2cc08c2a';
import { GLAZE_METHODS } from '../data/constants.js?v=4f2cc08c2a';
import { GlazeUsage, DEFAULT_RULES } from '../data/glaze-usage.js?v=4f2cc08c2a';
import { openSheet, toast } from '../ui/overlay.js?v=4f2cc08c2a';
import { segmented, bindSegmented } from '../ui/controls.js?v=4f2cc08c2a';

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

// Công thức diện tích theo nhóm hình dáng (js/data/glaze-usage.js), hệ số sửa được: [khóa, nhóm, công thức, đơn vị].
const SHAPE_FIELDS = [
  ['bowlFactor', 'Bowl', '(outside + inside + rim) × factor', '×'],
  ['linerShare', 'Vase, jar, pitcher', 'outside + share of inside + rim', '%'],
  ['teapotFactor', 'Teapot', '(outside + share of inside + rim) × factor', '×'],
  ['planterBand', 'Planter', 'outside + inside band under the rim + rim', 'cm'],
  ['sculptFactor', 'Sculpture, spoon', '2 × (L·W + L·H + W·H) × factor', '×'],
];
const ALL_GEO = [...GEO_FIELDS, ...SHAPE_FIELDS];

const input = (id, value, label) => `<input class="row-input num gr-num" id="${id}" inputmode="decimal" autocomplete="off" aria-label="${esc(label)}" value="${esc(value)}">`;

// Ví dụ tính từng bước (2026-12-03, chủ dự án yêu cầu, viết tiếng Việt cho dễ hiểu): cốc Mug 10 × 10 × 11 cm ướt,
// tráng All Over, Brush 3 lớp. Tính lại theo số đang gõ trong sheet (chưa cần Save), bằng chính GlazeUsage.
const EX = { form: 'Mug', dim_length: 10, dim_width: 10, dim_height: 11, dim_unit: 'cm' };
const EX_COATS = { Brush: 3 };
const vn = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('vi-VN');

/** Bộ quy tắc từ các ô đang gõ; ô không đọc được thì giữ số của base. */
function draftRules(el, base) {
  const r = structuredClone(base);
  const n = (id, d) => { const i = el.querySelector(`#${id}`); const v = i ? Money.parse(i.value) : NaN; return Number.isFinite(v) && v >= 0 ? v : d; };
  GLAZE_METHODS.forEach((m, i) => { r.methods[m] = { g100: n(`gr-g-${i}`, r.methods[m].g100), waste: n(`gr-w-${i}`, r.methods[m].waste) }; });
  Object.keys(r.locations).forEach((k, i) => { r.locations[k] = n(`gr-l-${i}`, r.locations[k]); });
  r.sg = n('gr-sg', r.sg) || base.sg;
  r.solids = Math.min(100, n('gr-solids', r.solids)) || base.solids;
  for (const [k] of ALL_GEO) {
    const g = n(`gr-geo-${k}`, r.geometry[k]);
    if (k !== 'weightLoss' || g > 0) r.geometry[k] = g;
  }
  return r;
}

function exampleHtml(rules) {
  const G = rules.geometry;
  const a = GlazeUsage.areaParts(EX, rules);
  if (!a) return '';
  const k = 1 - G.bisqueShrink / 100;
  const tr = (label, how, v) => `<div class="row"><span class="grow"><span>${label}</span>${how ? `<span class="caption">${how}</span>` : ''}</span><span class="row-value">${v}</span></div>`;
  const methods = GLAZE_METHODS.map((m) => {
    const coats = EX_COATS[m] || 1;
    const e = GlazeUsage.estimate({ method: m, coats, glaze_location: 'All Over' }, EX, null, rules);
    const rm = rules.methods[m];
    const how = `${vn(a.total, 0)} ÷ 100 × ${vn(rm.g100, 2)} g${coats > 1 ? ` × ${coats} lớp` : ''}${rm.waste ? ` × (1 + ${vn(rm.waste)}% hao hụt)` : ''}`;
    return tr(`${m}${coats > 1 ? ` (${coats} lớp)` : ''}`, how, `${vn(e.dryG)} g khô · ${vn(e.ml)} ml`);
  }).join('');
  return `<div class="section"><div class="section-title">Ví dụ tính từng bước</div>
    <div class="section-footer">Cốc Mug 10 × 10 × 11 cm (đo lúc ướt), có quai, tráng All Over. Số dưới đây tính theo các ô ở trên, đổi số là thấy ngay, bấm Save mới lưu.</div>
    <div class="group">
      ${tr('Bước 1. Kích thước mộc', `ướt × (100% − ${vn(G.bisqueShrink)}% co mộc)`, `${vn(a.D)} × ${vn(a.H)} cm`)}
      ${tr('Lòng trong', `đường kính − 2 × thành ${vn(G.wall)} cm; cao − đế ${vn(G.base)} cm`, `${vn(a.Din)} × ${vn(a.Hin)} cm`)}
      ${tr('Bước 2. Thành ngoài', `π × ${vn(a.D)} × (${vn(a.H)} − ${vn(G.foot)} cm chân không tráng)`, `${vn(a.out)} cm²`)}
      ${tr('Lòng trong (thành + đáy)', `π × ${vn(a.Din)} × ${vn(a.Hin)} + π × ${vn(a.Din)}² ÷ 4`, `${vn(a.inner)} cm²`)}
      ${tr('Miệng cốc', `π ÷ 4 × (${vn(a.D)}² − ${vn(a.Din)}²)`, `${vn(a.rim)} cm²`)}
      ${tr('Quai', 'số "Handle area" ở trên', `${vn(a.handle)} cm²`)}
      ${tr('<strong>Diện tích tráng</strong>', '', `<strong>${vn(a.total)} cm²</strong>`)}
    </div>
    <div class="section-footer">Bước 3. Men khô (g) = diện tích ÷ 100 × số g/100 cm² của cách tráng × số lớp × % vùng tráng (All Over ${vn(rules.locations['All Over'])}%) × (1 + % hao hụt). Bước 4. Men ướt (g) = men khô ÷ ${vn(rules.solids)}% chất rắn; ml = men ướt ÷ SG ${vn(rules.sg, 2)}.</div>
    <div class="group">${methods}</div>
    <div class="section-footer">Tự đo số g/100 cm²: cân một miếng mộc 5 × 5 cm (25 cm²) trước khi tráng và khi men đã khô, lấy phần tăng × 4. Ví dụ tăng 1,2 g thì nhập 4,8.</div></div>`;
}

export function openGlazeRules() {
  return new Promise((resolve) => {
    const r = GlazeUsage.rules();
    const st = { weightPriceIs: r.weightPriceIs };
    const body = (rules) => `
      <div class="section"><div class="section-title">Per application method</div><div class="group">
        ${GLAZE_METHODS.map((m, i) => `<div class="row"><span class="row-label">${esc(m)}</span><span class="row-value">
          ${input(`gr-g-${i}`, rules.methods[m].g100, `${m} grams of dry glaze per 100 square centimetres`)}<span class="unit">g/100 cm²</span>
          ${input(`gr-w-${i}`, rules.methods[m].waste, `${m} waste percent`)}<span class="unit">% lost</span></span></div>`).join('')}
      </div><div class="section-footer">Grams of dry glaze per 100 cm² for one dip or pour, or for one coat. Every other method (Brush, Sponge, Splatter, Stipple, Trail, Spray, Bubble, Top Coat, Bottom Coat) is multiplied by the number of coats. Waste covers drips, the bucket and overspray.</div></div>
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
      <div class="section"><div class="section-title">Glaze area formulas</div><div class="group">
        <div class="row"><span class="grow"><span>Cup, mug</span><span class="caption">outside + inside + rim (+ handle)</span></span></div>
        ${SHAPE_FIELDS.map(([k, label, formula, unit]) => `<div class="row"><span class="grow"><span>${esc(label)}</span><span class="caption">${esc(formula)}</span></span><span class="row-value">${input(`gr-geo-${k}`, rules.geometry[k], `${label} ${unit === '×' ? 'factor' : unit}`)}<span class="unit">${esc(unit)}</span></span></div>`).join('')}
        <div class="row"><span class="grow"><span>Plate, platter, saucer, lid</span><span class="caption">top (π·D²/4) + rim (π·D·H); bottom unglazed</span></span></div>
        <div class="row"><span class="grow"><span>Tile</span><span class="caption">L × W</span></span></div>
      </div><div class="section-footer">All sizes are bisque sizes, in cm. Outside = π·D·(H − foot); inside = π·D_in·H_in + π·D_in²/4 with D_in = D − 2·wall, H_in = H − base; rim = π/4·(D² − D_in²). Handle = 2·(W + T)·L of the handle, or the handle area above. Which formula a form uses is set in Settings › Forms.</div></div>
      <div id="gr-example">${exampleHtml(rules)}</div>
      <button type="button" class="link-btn" id="gr-reset">Reset to defaults</button>
      <div class="section-footer">Defaults per 100 cm² of bisque surface (1 ml wet = 0.725 g dry): Dip 4.7 g (6.5 ml), Pour 5.4 g (7.5 ml), Brush 1.0 g (1.4 ml) per coat, Spray 8 g (11 ml, overspray included), Top Coat 2.2 g, Bottom Coat 2.5 g, Sponge 1.0 g, Splatter 0.5 g, Stipple 1.0 g, Trail 0.5 g, Bubble 1.0 g (these five are guesses, adjust them), SG 1.45. These are amounts used, so waste starts at 0. The glaze area uses bisque size (wet size − 7%), the wall and base thickness and no glaze on the foot. To measure your own: weigh a 5 × 5 cm bisque tile before and after glazing, let it dry, and multiply the gain by 4. Solids and location shares are starting guesses: change them to match your studio. Example cost: a 10 cm mug glazed all over by dipping uses about ${Math.round(GlazeUsage.estimate({ method: 'Dip', glaze_location: 'All Over' }, { dim_length: 10, dim_width: 10, dim_height: 10, dim_unit: 'cm' }, null, rules).dryG)} g of dry glaze with these rules.</div>`;

    openSheet({
      title: 'Glaze Usage Rules', confirmLabel: 'Save', size: 'large',
      body: body(r),
      onMount(el) {
        bindSegmented(el, 'gr-weight', (v) => { st.weightPriceIs = v; });
        const ex = el.querySelector('#gr-example');
        const redo = () => { ex.innerHTML = exampleHtml(draftRules(el, GlazeUsage.rules())); };
        el.addEventListener('input', (e) => { if (e.target.closest?.('.gr-num')) redo(); });
        el.querySelector('#gr-reset').onclick = async () => {
          await GlazeUsage.reset();
          const d = GlazeUsage.rules();
          GLAZE_METHODS.forEach((m, i) => { el.querySelector(`#gr-g-${i}`).value = d.methods[m].g100; el.querySelector(`#gr-w-${i}`).value = d.methods[m].waste; });
          Object.keys(d.locations).forEach((k, i) => { el.querySelector(`#gr-l-${i}`).value = d.locations[k]; });
          el.querySelector('#gr-sg').value = d.sg;
          el.querySelector('#gr-solids').value = d.solids;
          el.querySelector(`.segmented[data-name="gr-weight"] [data-value="${d.weightPriceIs}"]`)?.click();
          ALL_GEO.forEach(([k]) => { el.querySelector(`#gr-geo-${k}`).value = d.geometry[k] ?? ''; });
          redo();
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
        for (const [k] of ALL_GEO) {
          const raw = el.querySelector(`#gr-geo-${k}`).value.trim();
          next.geometry[k] = raw === '' ? null : Money.parse(raw);
        }
        const g = next.geometry;
        // Chỉ hao hụt cân được để trống; chân đế được bằng 0; số khác phải lớn hơn 0.
        const geoBad = Object.entries(g).some(([k, v]) => (v === null ? k !== 'weightLoss' : !Number.isFinite(v) || v < 0 || (v === 0 && k !== 'foot' && k !== 'weightLoss')))
          || g.bisqueShrink >= 50 || g.firedShrink >= 50 || (g.weightLoss !== null && g.weightLoss >= 90) || g.linerShare > 100;
        if (geoBad) { toast('Piece size and formulas: numbers must be above 0 (foot may be 0). Shrinkage below 50%, weight lost below 90%, inside share at most 100%. Only weight lost may be empty.', 6000); return false; }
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
