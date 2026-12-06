// Giao diện Excel dùng chung cho các trang chính (2026-12-05): nút Excel, menu, xem trước khi nhập, bảng kết quả từng dòng.
// Mọi thứ chạy trong máy: đọc file cậu chọn, tải file về qua hộp thoại của trình duyệt, không gửi đi đâu.
import { esc } from '../core/dom.js?v=ba33e1a028';
import { icon } from './icons.js?v=ba33e1a028';
import { openMenu, openSheet, toast, alertDialog } from './overlay.js?v=ba33e1a028';
import { downloadXlsx, readXlsx } from '../core/xlsx.js?v=ba33e1a028';
import { DOMAINS, buildExport, buildTemplate, planImport, runPlan } from '../data/excel-io.js?v=ba33e1a028';

const MAX_FILE = 8 * 1024 * 1024;

export const excelButton = (id) => `<button type="button" class="icon-btn" id="${id}" aria-label="Excel: export and import" title="Excel: export and import" aria-haspopup="menu">${icon('tray', 17)}</button>`;

const guard = async (what, fn) => { try { await fn(); } catch (e) { toast(`${what}: ${e.message || e}`, 6000); } };

/** Menu Excel của một trang. key: 'pieces' | 'glazes' | 'clays' | 'tiles'; onDone chạy lại trang sau khi nhập. */
export function openExcelMenu(anchor, key, onDone) {
  const d = DOMAINS[key];
  openMenu(anchor, [{ title: `Excel · ${d.title}`, items: [
    { label: 'Export data (.xlsx)', icon: 'share', onSelect: () => guard('Could not export', async () => {
      const f = await buildExport(key); downloadXlsx(f.filename, f.sheets); toast('Exported. Check your Downloads folder.');
    }) },
    { label: 'Import from Excel…', icon: 'tray', onSelect: () => pickFile(key, onDone) },
    { label: 'Download blank template (.xlsx)', icon: 'list', onSelect: () => guard('Could not make the template', async () => {
      const f = await buildTemplate(key); downloadXlsx(f.filename, f.sheets); toast('Template saved. Fill it in, then use Import.');
    }) },
  ] }]);
}

/** Xuất riêng các mục đã chọn (ids: Set). */
export const exportSelected = (key, ids) => guard('Could not export', async () => {
  const f = await buildExport(key, ids); downloadXlsx(f.filename, f.sheets); toast(`Exported ${ids.size} selected. Check your Downloads folder.`);
});

function pickFile(key, onDone) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; input.style.display = 'none';
  document.body.append(input);
  input.onchange = () => guard('Could not read the file', async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE) throw new Error('File lớn hơn 8 MB');
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Chỉ nhận file .xlsx (không nhận .xls hoặc .csv)');
    const sheets = await readXlsx(await file.arrayBuffer());
    const plan = await planImport(key, sheets);
    showPreview(key, plan, file.name, onDone);
  }).finally(() => input.remove());
  input.click();
}

// ---------- Bảng ----------
const row = (it, result) => {
  const ok = result ? it.result === 'ok' : !it.error;
  const status = result ? (ok ? 'Thành công' : 'Thất bại') : (ok ? 'Sẽ thêm' : 'Lỗi, không thêm');
  const note = result ? it.reason : it.error || it.note;
  return `<tr class="${ok ? 'is-ok' : 'is-bad'}"><td>${esc(it.sheet)}</td><td>${it.line}</td><td>${esc(it.label)}</td>
    <td class="xl-st ${ok ? 'xl-st--ok' : 'xl-st--bad'}">${status}</td><td class="xl-note">${esc(note || '')}</td></tr>`;
};
const tableHtml = (items, result) => `<div class="xl-wrap"><table class="xl-table"><thead><tr><th>Sheet</th><th>Dòng</th><th>Mục</th><th>Kết quả</th><th>Ghi chú</th></tr></thead>
  <tbody>${items.map((it) => row(it, result)).join('')}</tbody></table></div>`;
const toggleHtml = '<label class="xl-only"><input type="checkbox" id="xl-only"> Chỉ hiện dòng lỗi</label>';
const problemsHtml = (p) => (p.length ? `<div class="xl-warn">${p.map((x) => `<div>${esc(x)}</div>`).join('')}</div>` : '');

function reportSheets(items) {
  return [{
    name: 'Import result', freezeHeader: true, widths: [16, 8, 34, 14, 80],
    rows: [['Sheet', 'Dòng', 'Mục', 'Kết quả', 'Ghi chú'].map((v) => ({ v, s: 'head' })),
      ...items.map((it) => [it.sheet, it.line, it.label, { v: it.result === 'ok' ? 'Thành công' : 'Thất bại', s: it.result === 'ok' ? 'ok' : 'bad' }, it.reason || ''])],
  }];
}

function showPreview(key, { items, problems }, fileName, onDone) {
  const d = DOMAINS[key];
  const okN = items.filter((i) => !i.error).length, badN = items.length - okN;
  if (!items.length) {
    alertDialog({ title: 'Nothing to import', message: problems.join('\n') || 'Không có dòng dữ liệu nào trong file. Dòng bắt đầu bằng # là ví dụ nên bị bỏ qua.' });
    return;
  }
  let ran = false, finished = false, running = null;
  const summary = (a, b, verb) => `<div class="xl-sum"><span><b>${a}</b> ${verb}</span><span class="${b ? 'xl-bad' : ''}"><b>${b}</b> lỗi</span><span class="xl-file">${esc(fileName)}</span></div>`;
  const wire = (el) => { el.querySelector('#xl-only')?.addEventListener('change', (e) => el.querySelector('.xl-table')?.classList.toggle('xl--errs', e.target.checked)); };
  openSheet({
    title: `Import Excel · ${d.title}`, size: 'large', cancelLabel: 'Cancel', confirmLabel: okN ? `Add ${okN}` : undefined, confirmDiscard: false,
    body: `${summary(okN, badN, 'dòng sẽ thêm')}${problemsHtml(problems)}
      <p class="caption xl-hint">Import luôn tạo mới, không ghi đè dữ liệu đang có. Dòng lỗi sẽ không được thêm.</p>
      ${badN ? toggleHtml : ''}<div id="xl-body">${tableHtml(items, false)}</div><div class="xl-prog caption" id="xl-prog"></div>`,
    onMount: (el) => wire(el),
    onCancel: () => { if (running) running.then(() => onDone?.()); else if (ran) onDone?.(); }, // đóng giữa chừng: ghi vẫn chạy tiếp, xong mới tải lại trang
    onConfirm: async (h) => {
      if (running) return false; // đang ghi thì bỏ qua lần bấm nữa
      if (finished) { onDone?.(); return undefined; }
      h.setBusy(true); ran = true;
      h.el.querySelector('.sheet-cancel').disabled = true;
      const prog = h.el.querySelector('#xl-prog');
      running = runPlan(items, (n, t) => { prog.textContent = `Đang thêm ${n}/${t}...`; });
      await running;
      running = null;
      h.el.querySelector('.sheet-cancel').disabled = false;
      const good = items.filter((i) => i.result === 'ok').length, bad = items.length - good;
      h.el.querySelector('.sheet-body').innerHTML = `${summary(good, bad, 'dòng thành công')}
        <div class="xl-actions"><button type="button" class="link-btn" id="xl-report">Download report (.xlsx)</button>${bad ? toggleHtml : ''}</div>
        <div id="xl-body">${tableHtml(items, true)}</div>`;
      wire(h.el);
      h.el.querySelector('#xl-report').onclick = () => downloadXlsx(`${d.file}-import-result.xlsx`, reportSheets(items));
      h.setBusy(false); h.setConfirmLabel('Done'); h.setCancelLabel('Close');
      finished = true;
      toast(bad ? `Đã thêm ${good} dòng, ${bad} dòng thất bại. Xem lý do ở cột Ghi chú.` : `Đã thêm ${good} dòng.`, 5000);
      return false;
    },
  });
}
