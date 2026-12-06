// Chuột phải (2026-12-06), một bộ nghe chung cho cả app:
// - Không chọn nhiều: chuột phải vào thẻ/dòng nào có nút ⋯ ([data-more], [data-tile-more]) thì mở đúng menu ⋯ của nó, tại chỗ con trỏ.
// - Đang chọn nhiều (My Pieces, Glazes, Clays, Test Tiles): chuột phải mở menu Actions của lựa chọn, tại chỗ con trỏ.
//   Chuột phải vào thẻ chưa chọn thì chọn riêng thẻ đó trước (như Google Drive).
// Ô nhập, link, chữ đang chọn... giữ menu chuột phải của trình duyệt.
import { armMenuAt } from './overlay.js?v=2b3a161763';

const TRIGGER = '[data-more], [data-tile-more]';
const NATIVE = 'input, textarea, select, a[href], [contenteditable="true"], .menu, .sheet-backdrop, .alert-backdrop';

let selection = null; // { box, cardSel, count(), selectOnly(card), openActions(anchor) } khi đang chọn nhiều

/** Các trang đăng ký/gỡ ngữ cảnh chọn nhiều ở đây. */
export function setSelectionContext(ctx) { selection = ctx; }
export function clearSelectionContext(ctx) { if (!ctx || selection === ctx) selection = null; }

/** Phần tử gần nhất bao quanh `el` mà chỉ chứa đúng một nút ⋯ (tức là thẻ hoặc dòng), hoặc null. */
function rowOf(el, stop) {
  for (let p = el; p && p !== stop && p !== document.body; p = p.parentElement) {
    if (p.querySelectorAll(TRIGGER).length === 1) return p;
    if (p.querySelectorAll(TRIGGER).length > 1) return null; // đã lên tới danh sách chứa nhiều thẻ
  }
  return null;
}

/** Điểm neo ảo để openMenu mở menu ngay tại con trỏ. */
const anchorAt = (x, y) => ({ menuAlign: 'left', getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }), contains: () => false, focus() {} });

function onContextMenu(e) {
  if (e.defaultPrevented || e.shiftKey || e.target.closest?.(NATIVE)) return; // Shift+chuột phải: menu gốc của trình duyệt
  const x = e.clientX, y = e.clientY;
  if (selection && selection.box.isConnected && selection.box.offsetParent) {
    if (!selection.box.contains(e.target)) return; // ngoài danh sách (header, thanh bên): giữ menu mặc định
    const card = e.target.closest(selection.cardSel);
    if (card && selection.box.contains(card)) selection.selectOnly(card);
    if (!selection.count()) return;
    e.preventDefault();
    selection.openActions(anchorAt(x, y));
    return;
  }
  const main = document.querySelector('main') || document.body;
  const row = rowOf(e.target, main);
  const btn = row?.querySelector(TRIGGER);
  if (!btn || btn.disabled || !btn.offsetParent) return;
  e.preventDefault();
  armMenuAt(anchorAt(x, y));
  btn.click();
}

let started = false;
/** Gọi một lần lúc khởi động (main.js). Dùng import có tên để bản đẩy lên GitHub gắn ?v= và chỉ có một bản module. */
export function initContextMenu() {
  if (started) return;
  started = true;
  document.addEventListener('contextmenu', onContextMenu);
}
