// Settings > Firing Costs (2026-12-03): giá nung thuê, chủ dự án tự cài số (js/data/firing-cost.js).
// Gồm nung lẻ theo kích thước, giới hạn lò, charm theo số lượng, giá theo vỉ, thuê nguyên lò.
import { esc } from '../core/dom.js?v=47e3510d30';
import { Money } from '../core/money.js?v=47e3510d30';
import { FiringCost, DEFAULT_FIRING, DEFAULT_SHELVES } from '../data/firing-cost.js?v=47e3510d30';
import { openSheet, openMenu, toast, confirmDialog } from '../ui/overlay.js?v=47e3510d30';
import { icon } from '../ui/icons.js?v=47e3510d30';
import { uuid } from '../data/records.js?v=47e3510d30';
import { toggle } from '../ui/controls.js?v=47e3510d30';

// Nhóm ô số: [tiêu đề, [[khóa, nhãn, đơn vị]], chú thích]
const SECTIONS = [
  ['Price per piece', [
    ['bisque', 'Bisque firing factor', '₫ per cm³'],
    ['glaze', 'Glaze firing factor', '₫ per cm³'],
    ['minPerPiece', 'Minimum per piece', '₫'],
    ['minHeight', 'Pieces lower than', 'cm'],
    ['shortHeight', '… count as height', 'cm'],
    ['smallMax', 'Small piece (charm, pendant) up to', 'cm'],
    ['smallPrice', 'Small piece price', '₫'],
    ['outsidePct', 'Extra for materials bought elsewhere', '%'],
    ['roundTo', 'Round to', '₫'],
  ], 'Each firing of a piece costs length × width × height (cm, the size you entered) × the factor. Set a factor to 0 to leave that firing out, for example if you bisque fire at home. Pieces lower than the height above are charged at the lower height. Small pieces get the fixed price. Anything below the minimum is charged the minimum.'],
  ['Kiln limits', [
    ['maxSize', 'Largest length, width or height', 'cm'],
    ['maxWeight', 'Heaviest piece', 'kg'],
  ], 'Pieces over these limits show a warning in MATERIAL COST. Set 0 to turn a warning off.'],
  ['Small pieces in a collection', [
    ['bulkMin', 'From this many small pieces', 'pcs'],
    ['bulkPrice', '… each costs', '₫'],
    ['bulkMax', 'Up to', 'pcs'],
    ['bulkSurcharge', 'More than that: lowest shelf price plus', '₫'],
  ], 'Used when a collection is fired Per piece. Fewer small pieces than the first number are charged the small piece price above.'],
  ['Full shelf', [
    ['shelfFactor', 'Mixed heights factor', '₫ per cm³'],
    ['shelfL', 'Shelf length', 'cm'],
    ['shelfW', 'Shelf width', 'cm'],
  ], 'For a collection that fills a shelf, with the shop\'s materials only. Mixed heights: each piece is length × width × height × this factor instead of the per piece factor. Same height: the price of a shelf from the table below, picked by the tallest piece; the number of shelves is the total base area (length × width of every piece) divided by the shelf area, rounded up.'],
];
const KILN = [
  ['Small', [['kilnSmallPrice', 'Price', '₫'], ['kilnSmallSelf', 'Off if you load it yourself', '%'], ['kilnSmallL', 'Length', 'cm'], ['kilnSmallW', 'Width', 'cm'], ['kilnSmallH', 'Height', 'cm']]],
  ['Large', [['kilnLargePrice', 'Price', '₫'], ['kilnLargeSelf', 'Off if you load it yourself', '%'], ['kilnLargeL', 'Length', 'cm'], ['kilnLargeW', 'Width', 'cm'], ['kilnLargeH', 'Height', 'cm']]],
];
const FIELDS = [...SECTIONS.flatMap((s) => s[1]), ...KILN.flatMap((k) => k[1])];
const SHELF_COLS = [['maxH', 'Pieces up to', 'cm'], ['post', 'Post', 'cm'], ['price', 'Shelf price', '₫']];

// Ví dụ của tiệm: ly đường kính 7 cm, cao 9 cm.
const EX = { dim_length: 7, dim_width: 7, dim_height: 9, dim_unit: 'cm' };
const EX_SMALL = { dim_length: 3, dim_width: 3, dim_height: 4, dim_unit: 'cm' };

// Ô tiền (₫) hiện số có dấu chấm ngăn nghìn (320.000) và rộng hơn; Money.parse đọc lại được.
const input = (id, value, label, money = false) => `<input class="row-input num gr-num${money ? ' fc-money' : ''}" id="${id}" inputmode="decimal" autocomplete="off" aria-label="${esc(label)}" value="${esc(money && Number.isFinite(value) ? Math.round(value).toLocaleString('vi-VN') : value)}">`;
const num = (el, id) => Money.parse(el.querySelector(`#${id}`).value);

/** Bộ quy tắc từ các ô đang gõ; ô không đọc được thì giữ số đã lưu. strict: trả null khi có ô sai. */
function read(el, st, strict = false) {
  const r = { ...st.list[st.cur].rules, outsideMaterials: st.outside, singleFire: st.single };
  for (const [k] of FIELDS) {
    const v = num(el, `fc-${k}`);
    if (Number.isFinite(v) && v >= 0) r[k] = v; else if (strict) return null;
  }
  const shelves = [];
  for (let i = 0; i < st.rows; i += 1) {
    const row = {};
    for (const [k] of SHELF_COLS) {
      const v = num(el, `fc-s-${i}-${k}`);
      if (Number.isFinite(v) && v >= 0) row[k] = v; else if (strict) return null;
    }
    if (Object.keys(row).length === SHELF_COLS.length) shelves.push(row);
  }
  r.shelves = shelves.sort((a, b) => a.maxH - b.maxH);
  return r;
}

function exampleHtml(r) {
  const tr = (label, how, amount) => `<div class="row"><span class="grow"><span>${label}</span>${how ? `<span class="caption">${esc(how)}</span>` : ''}</span><span class="row-value">${amount == null ? 'not charged' : Money.vnd(amount)}</span></div>`;
  const q = (p, w) => FiringCost.quote(p, w, r);
  const cupB = q(EX, 'bisque'), cupG = q(EX, 'glaze'), charm = q(EX_SMALL, 'glaze');
  const cups = Array.from({ length: 40 }, (_, i) => ({ piece: EX, n: i + 1 }));
  const shelf = FiringCost.collection(cups, 'shelf-same', false, r).find((l) => l.label === 'Glaze firing');
  const kiln = FiringCost.collection(cups, 'kiln-small', true, r).find((l) => l.label === 'Glaze firing');
  return `<div class="section"><div class="section-title">Example</div><div class="group">
    ${r.singleFire ? '' : tr('Cup 7 × 7 × 9 cm, bisque firing', cupB?.how, cupB?.amount)}
    ${tr('Cup 7 × 7 × 9 cm, glaze firing', cupG?.how, cupG?.amount)}
    ${tr('Charm 3 × 3 × 4 cm, glaze firing', charm?.how, charm?.amount)}
    ${tr('40 cups, full shelf same height', shelf?.detail || shelf?.hint, shelf?.amount)}
    ${tr('40 cups, whole small kiln, self-loaded', kiln?.detail, kiln?.amount)}
  </div><div class="section-footer">Changes show here as you type. Press Save to keep them.</div></div>`;
}

const rowHtml = ([k, label, unit], r) => `<div class="row"><span class="grow">${esc(label)}</span><span class="row-value">${input(`fc-${k}`, r[k], label, unit === '₫')}<span class="unit">${esc(unit)}</span></span></div>`;

function shelfRowsHtml(shelves) {
  const cell = (i, s, [k, label, unit]) => input(`fc-s-${i}-${k}`, s[k], `Row ${i + 1} ${label}`, unit === '₫');
  return shelves.map((s, i) => `<div class="row fc-shelf-row">
    <span class="fc-shelf-h"><span class="unit">up to</span>${cell(i, s, SHELF_COLS[0])}<span class="unit">cm, post</span>${cell(i, s, SHELF_COLS[1])}<span class="unit">cm</span></span>
    <span class="row-value">${cell(i, s, SHELF_COLS[2])}<span class="unit">₫</span></span></div>`).join('');
}

/** Hộp chọn nhà cung cấp: chọn, đổi tên, thêm (nhân bản bộ giá đang mở), đặt mặc định, xóa. */
function providerBoxHtml(st) {
  const cur = st.list[st.cur];
  return `<div class="row"><span class="row-label">Provider</span><span class="row-value"><button type="button" class="picker" id="fc-pick"><span class="picker-text">${esc(cur.name)}${cur.id === st.defId ? ' (default)' : ''}</span>${icon('chevrons', 11)}</button></span></div>
    <div class="row"><label class="row-label" for="fc-pname">Name</label><span class="row-value"><input class="row-input" id="fc-pname" maxlength="60" value="${esc(cur.name)}"></span></div>
    <div class="row"><span class="grow"><button type="button" class="link-btn" id="fc-padd">New provider (copy of these prices)</button></span></div>
    ${cur.id === st.defId ? '' : '<div class="row"><span class="grow"><button type="button" class="link-btn" id="fc-pdef">Make default</button></span></div>'}
    ${st.list.length > 1 ? '<div class="row"><span class="grow"><button type="button" class="link-btn link-btn--danger" id="fc-pdel">Delete this provider</button></span></div>' : ''}`;
}

export function openFiringCosts() {
  return new Promise((resolve) => {
    const list = FiringCost.providers().map((x) => ({ id: x.id, name: x.name, rules: { ...x.rules, shelves: x.rules.shelves.map((v) => ({ ...v })) } }));
    const st = { list, cur: Math.max(0, list.findIndex((x) => x.id === FiringCost.defaultId())), defId: FiringCost.defaultId() };
    const r = list[st.cur].rules;
    Object.assign(st, { outside: r.outsideMaterials, single: r.singleFire, rows: r.shelves.length });
    openSheet({
      title: 'Firing Costs', confirmLabel: 'Save', size: 'large',
      body: `<div class="section"><div class="section-title">Provider</div><div class="group" id="fc-prov-box">${providerBoxHtml(st)}</div>
        <div class="section-footer">Each kiln or shop you fire with has its own prices. Pick which one a piece uses in the piece's Firing provider row. The default is used when none is chosen.</div></div>
        ${SECTIONS.map(([title, fields, foot], n) => `<div class="section"><div class="section-title">${esc(title)}</div><div class="group">
          ${fields.map((f) => rowHtml(f, r)).join('')}
          ${n === 0 ? `<div class="row"><span class="grow"><span>Single firing (glaze only)</span><span class="caption">Some kilns fire the glaze straight onto raw clay: MATERIAL COST then has no bisque firing line</span></span>${toggle('fc-single', st.single)}</div><div class="row"><span class="grow"><span>I use materials bought elsewhere</span><span class="caption">Adds the extra % above to every firing; shelf prices are then not used</span></span>${toggle('fc-outside', st.outside)}</div>` : ''}
        </div><div class="section-footer">${esc(foot)}</div></div>`).join('')}
        <div class="section"><div class="section-title">Shelf prices (same height)</div>
          <div class="group" id="fc-shelves">${shelfRowsHtml(r.shelves)}</div>
          <div class="section-footer">Each row: pieces up to this height (cm) use a post of this height and cost this much per shelf. Leave a row's numbers empty to drop it.</div></div>
        ${KILN.map(([size, fields]) => `<div class="section"><div class="section-title">Whole ${size.toLowerCase()} kiln</div><div class="group">${fields.map((f) => rowHtml(f, r)).join('')}</div></div>`).join('')}
        <div class="section-footer">A collection picks how it is fired in its MATERIAL COST: per piece, full shelf (mixed or same height) or a whole kiln. Single pieces are always per piece.</div>
        <div id="fc-example">${exampleHtml(r)}</div>
        <button type="button" class="link-btn" id="fc-reset">Reset to defaults</button>
        <div class="section-footer">Defaults come from the shop's price list: factor 65 per firing, minimum 20.000 ₫, under 5 cm counts as 4 cm, charms up to 5 cm 7.000 ₫ (20–50 pieces 6.000 ₫, more: lowest shelf + 70.000 ₫), +15% for materials bought elsewhere, rounded to 1.000 ₫, limits 35 cm and 4 kg, full shelf factor 55, shelf 49 × 52 cm, small kiln 1.500.000 ₫ (−5% self-loaded), large kiln 4.800.000 ₫ (−10%).</div>`,
      onMount(el) {
        const ex = el.querySelector('#fc-example');
        const box = el.querySelector('#fc-prov-box');
        const redo = () => { ex.innerHTML = exampleHtml(read(el, st)); };
        // Ghi các ô đang gõ vào nhà cung cấp hiện tại, rồi nạp nhà khác vào các ô.
        const commit = () => { const cur = st.list[st.cur]; cur.rules = read(el, st); };
        const fill = (rr) => {
          for (const [k, , unit] of FIELDS) el.querySelector(`#fc-${k}`).value = unit === '₫' ? Math.round(rr[k]).toLocaleString('vi-VN') : rr[k];
          st.rows = rr.shelves.length;
          el.querySelector('#fc-shelves').innerHTML = shelfRowsHtml(rr.shelves);
          el.querySelector('#fc-outside').checked = rr.outsideMaterials; st.outside = rr.outsideMaterials;
          el.querySelector('#fc-single').checked = rr.singleFire; st.single = rr.singleFire;
        };
        const redrawProv = () => { box.innerHTML = providerBoxHtml(st); bindProv(); };
        const switchTo = (i) => { commit(); st.cur = i; fill(st.list[i].rules); redrawProv(); redo(); };
        function bindProv() {
          const cur = st.list[st.cur];
          box.querySelector('#fc-pick').onclick = (e) => openMenu(e.currentTarget, [{ items: st.list.map((x, i) => ({ label: x.name + (x.id === st.defId ? ' (default)' : ''), selected: i === st.cur, onSelect: () => switchTo(i) })) }]);
          box.querySelector('#fc-pname').oninput = (e) => { cur.name = e.target.value.trim() || cur.name; };
          box.querySelector('#fc-padd').onclick = () => { commit(); st.list.push({ id: uuid(), name: `Provider ${st.list.length + 1}`, rules: { ...st.list[st.cur].rules, shelves: st.list[st.cur].rules.shelves.map((v) => ({ ...v })) } }); switchTo(st.list.length - 1); };
          box.querySelector('#fc-pdef').onclick = () => { st.defId = cur.id; redrawProv(); };
          const del = box.querySelector('#fc-pdel');
          if (del) del.onclick = async () => {
            if (!(await confirmDialog('Delete this provider?', `${cur.name} is removed. Pieces that use it fall back to the default provider${cur.id === st.defId ? ` (${(st.list.find((x) => x.id !== cur.id) || cur).name} becomes the default)` : ''}.`, 'Delete', true))) return;
            st.list.splice(st.cur, 1);
            if (!st.list.some((x) => x.id === st.defId)) st.defId = st.list[0].id;
            st.cur = Math.min(st.cur, st.list.length - 1);
            fill(st.list[st.cur].rules); redrawProv(); redo();
          };
        }
        bindProv();
        el.addEventListener('input', (e) => { if (e.target.closest?.('.gr-num')) redo(); });
        el.querySelector('#fc-single').onchange = (e) => { st.single = e.target.checked; redo(); };
        el.querySelector('#fc-outside').onchange = (e) => { st.outside = e.target.checked; redo(); };
        el.querySelector('#fc-reset').onclick = () => {
          for (const [k, , unit] of FIELDS) el.querySelector(`#fc-${k}`).value = unit === '₫' ? DEFAULT_FIRING[k].toLocaleString('vi-VN') : DEFAULT_FIRING[k];
          st.rows = DEFAULT_SHELVES.length;
          el.querySelector('#fc-shelves').innerHTML = shelfRowsHtml(DEFAULT_SHELVES);
          const t = el.querySelector('#fc-outside');
          t.checked = DEFAULT_FIRING.outsideMaterials;
          st.outside = t.checked;
          const sg = el.querySelector('#fc-single');
          sg.checked = DEFAULT_FIRING.singleFire;
          st.single = sg.checked;
          redo();
          toast('Defaults filled in. Press Save to keep them.');
        };
      },
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const el = sheet.el;
        const cur = st.list[st.cur];
        cur.rules = read(el, st, false);
        const badField = FIELDS.some(([k]) => { const v = num(el, `fc-${k}`); return !Number.isFinite(v) || v < 0; });
        if (badField) { toast('Please enter numbers of 0 or more.', 4000); return false; }
        const ok = await FiringCost.saveProviders(st.list, st.defId);
        if (!ok) toast('Saved on this device. Could not reach your account.');
        resolve(true);
        return true;
      },
    });
  });
}
