// Đọc và ghi file .xlsx, tự viết, không thư viện ngoài, không gửi gì ra ngoài (2026-12-05).
// Ghi: ZIP không nén (store) + XML tối thiểu. Đọc: ZIP (store hoặc deflate qua DecompressionStream) + DOMParser.
// Một sheet: { name, rows: [[ô, ...]], widths?: [số], dropdowns?: [{ col, list }], freezeHeader?: bool }.
// Một ô: chuỗi, số, hoặc { v, s } với s = 'head' | 'hint' | 'wrap' | 'ok' | 'bad'.

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8');
const MAX_UNZIPPED = 30 * 1024 * 1024; // chặn file nén phình to
const STYLE = { head: 1, hint: 2, wrap: 3, ok: 4, bad: 5 };

// ---------- CRC32 ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (bytes) => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

// ---------- ZIP ghi (không nén) ----------
function zipStore(files) {
  const parts = [], central = [];
  let offset = 0;
  const date = (46 << 9) | (1 << 5) | 1; // 2026-01-01
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true); head.setUint16(8, 0, true);
    head.setUint16(10, 0, true); head.setUint16(12, date, true); head.setUint32(14, crc, true);
    head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, name.length, true); head.setUint16(28, 0, true);
    parts.push(new Uint8Array(head.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, 0, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
    c.setUint32(38, 0, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

// ---------- XML ghi ----------
const xmlEsc = (s) => String(s).slice(0, 32767).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const safeSheetName = (n, used) => {
  let base = String(n || 'Sheet').replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Sheet', name = base, i = 2;
  while (used.has(name.toLowerCase())) name = `${base.slice(0, 28)} ${i++}`;
  used.add(name.toLowerCase());
  return name;
};

function sheetXml(sh) {
  const rows = sh.rows || [];
  const cells = rows.map((row, r) => {
    const cs = (row || []).map((cell, c) => {
      const spec = cell !== null && typeof cell === 'object' ? cell : { v: cell };
      const v = spec.v;
      if (v === undefined || v === null || v === '') return spec.s ? `<c r="${colName(c)}${r + 1}" s="${STYLE[spec.s]}"/>` : '';
      const s = spec.s ? ` s="${STYLE[spec.s]}"` : '';
      const ref = `${colName(c)}${r + 1}`;
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`;
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    }).join('');
    return `<row r="${r + 1}">${cs}</row>`;
  }).join('');
  const text = new Set(sh.textCols || []); // cột định dạng Text: gõ 06 hay 5-6 thì Excel giữ nguyên, không đổi thành số hoặc ngày
  const widths = (sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${text.has(i) ? ' style="6"' : ''}/>`).join('');
  const dv = (sh.dropdowns || []).filter((d) => d.range || (d.list?.length && d.list.join(',').length <= 250 && !d.list.some((x) => String(x).includes(','))));
  const dvXml = dv.length
    ? `<dataValidations count="${dv.length}">${dv.map((d) => `<dataValidation type="list" errorStyle="warning" allowBlank="1" showErrorMessage="1" sqref="${colName(d.col)}2:${colName(d.col)}2000"><formula1>${d.range ? xmlEsc(d.range) : `"${xmlEsc(d.list.join(','))}"`}</formula1></dataValidation>`).join('')}</dataValidations>`
    : '';
  const view = sh.freezeHeader ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${view}${widths ? `<cols>${widths}</cols>` : ''}<sheetData>${cells}</sheetData>${dvXml}</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="11"/><color rgb="FF808080"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF1E7B34"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FFC0392B"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EDF7"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Tạo file .xlsx từ danh sách sheet. Trả về Uint8Array. */
export function buildXlsx(sheets) {
  const used = new Set();
  const named = sheets.map((s) => ({ ...s, name: safeSheetName(s.name, used) }));
  const files = [
    { name: '[Content_Types].xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${named.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${named.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${named.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${named.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', text: STYLES },
    ...named.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXml(s) })),
  ];
  return zipStore(files.map((f) => ({ name: f.name, data: enc.encode(f.text) })));
}

/** Lưu file về máy (hộp thoại tải của trình duyệt), không gửi đi đâu. */
export function downloadXlsx(filename, sheets) {
  const blob = new Blob([buildXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------- ZIP đọc ----------
async function inflateRaw(bytes, limit) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này chưa đọc được file nén. Hãy dùng Chrome hoặc Edge mới.');
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > limit) { reader.cancel(); throw new Error('File quá lớn để đọc.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

async function unzip(buffer) {
  const u8 = new Uint8Array(buffer), dv = new DataView(buffer);
  let end = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('Đây không phải file .xlsx hợp lệ.');
  const count = dv.getUint16(end + 10, true);
  let p = dv.getUint32(end + 16, true), total = 0;
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('File .xlsx bị hỏng.');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (!/^(\[Content_Types\]\.xml|xl\/(workbook\.xml|styles\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml))$/.test(name)) continue;
    total += usize;
    if (total > MAX_UNZIPPED) throw new Error('File quá lớn để đọc.');
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = u8.subarray(start, start + csize);
    if (method === 0) out.set(name, raw);
    else if (method === 8) { const b = await inflateRaw(raw, MAX_UNZIPPED - total + usize); total += b.length - usize; out.set(name, b); }
    else throw new Error('File .xlsx dùng kiểu nén chưa hỗ trợ.');
  }
  return out;
}

// ---------- XML đọc ----------
const els = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const parseXml = (bytes) => {
  const doc = new DOMParser().parseFromString(dec.decode(bytes), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('File .xlsx bị hỏng (XML lỗi).');
  return doc;
};
const textOf = (node) => els(node, 't').filter((t) => !t.closest?.('rPh') && t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
const colIndex = (ref) => { let n = 0; for (const ch of /^[A-Z]+/i.exec(ref)?.[0] || 'A') n = n * 26 + ch.toUpperCase().charCodeAt(0) - 64; return n - 1; };
const rowIndex = (ref) => Number(/\d+/.exec(ref)?.[0] || 0) - 1;
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** Đọc .xlsx → [{ name, rows: [[giá trị]] }]. Giá trị là chuỗi hoặc số; ô trống là ''. */
export async function readXlsx(buffer) {
  const files = await unzip(buffer);
  const book = files.get('xl/workbook.xml'), rels = files.get('xl/_rels/workbook.xml.rels');
  if (!book || !rels) throw new Error('Đây không phải file .xlsx hợp lệ.');
  const target = new Map(els(parseXml(rels), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') || '']));
  // Kiểu ô: ô ngày đọc thành YYYY-MM-DD, ô phần trăm thành "12%" (không thể biết người gõ định ghi gì, nên cột chữ trong mẫu đặt sẵn kiểu Text).
  const kindOf = [];
  if (files.has('xl/styles.xml')) {
    const st = parseXml(files.get('xl/styles.xml'));
    const custom = new Map(els(st, 'numFmt').map((n) => [n.getAttribute('numFmtId'), n.getAttribute('formatCode') || '']));
    els(els(st, 'cellXfs')[0] || st, 'xf').forEach((x, i) => {
      const id = Number(x.getAttribute('numFmtId') || 0), code = (custom.get(String(id)) || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      if (id === 9 || id === 10 || /%/.test(code)) kindOf[i] = 'pct';
      else if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (custom.has(String(id)) && /[dmy]/i.test(code) && !/[#0]/.test(code))) kindOf[i] = 'date';
    });
  }
  const shared = files.has('xl/sharedStrings.xml') ? els(parseXml(files.get('xl/sharedStrings.xml')), 'si').map(textOf) : [];
  const sheets = [];
  for (const s of els(parseXml(book), 'sheet')) {
    const rid = s.getAttributeNS(REL_NS, 'id') || s.getAttribute('r:id');
    let path = target.get(rid) || '';
    path = path.startsWith('/') ? path.slice(1) : `xl/${path}`;
    const bytes = files.get(path);
    if (!bytes) continue;
    const rows = [];
    for (const c of els(parseXml(bytes), 'c')) {
      const ref = c.getAttribute('r') || '';
      const r = rowIndex(ref), ci = colIndex(ref), t = c.getAttribute('t');
      const vEl = els(c, 'v')[0];
      let val = '';
      if (t === 'inlineStr') val = textOf(c);
      else if (!vEl) val = '';
      else if (t === 's') val = shared[Number(vEl.textContent)] ?? '';
      else if (t === 'str') val = vEl.textContent;
      else if (t === 'b') val = vEl.textContent === '1' ? 'TRUE' : 'FALSE';
      else if (t === 'e') val = '';
      else {
        const n = Number(vEl.textContent), kind = kindOf[Number(c.getAttribute('s'))];
        if (!Number.isFinite(n)) val = vEl.textContent;
        else if (kind === 'date') { const t = new Date(Math.round((n - 25569) * 86400000)); val = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`; }
        else if (kind === 'pct') val = `${Math.round(n * 10000) / 100}%`;
        else val = n;
      }
      if (r < 0 || r > 20000 || ci < 0 || ci > 200) continue;
      (rows[r] ||= [])[ci] = val;
    }
    const dense = Array.from(rows, (row) => Array.from(row || [], (v) => (v === undefined ? '' : v)));
    while (dense.length && dense[dense.length - 1].every((v) => v === '')) dense.pop();
    sheets.push({ name: s.getAttribute('name') || '', rows: dense });
  }
  return sheets;
}
