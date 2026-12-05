// Công cụ chung cho album ảnh (2026-12-03, chủ dự án yêu cầu):
//   - thứ tự ảnh có thể kéo thả (trường sort_order của bản ghi ảnh, cùng thang với thời gian chụp);
//   - xóa ảnh luôn hỏi xác nhận và có thanh "Undo" vài giây;
//   - nút X nhỏ ở góc ô ảnh.
// sort_order là mili giây kiểu thời gian. Ảnh chưa có sort_order dùng thời gian chụp, nên ảnh mới thêm luôn nằm cuối.
import { Store } from '../core/store.js?v=86a3fff1a9';
import { photoKey, byPhotoOrder } from '../data/derive.js?v=86a3fff1a9';
import { icon } from './icons.js?v=86a3fff1a9';
import { confirmDialog, toast } from './overlay.js?v=86a3fff1a9';

export { photoKey, byPhotoOrder };

/**
 * Ghi thứ tự mới. `ordered` là các bản ghi ảnh theo thứ tự mong muốn (đầu tiên trước).
 * Lấy lại chính các giá trị thời gian đang có rồi gán theo thứ tự mới, nên ảnh thêm sau vẫn nằm cuối.
 * Sửa tại chỗ từng bản ghi trong bộ nhớ (để các màn đang mở thấy ngay) và ghi các bản ghi đổi.
 */
export async function savePhotoOrder(ordered) {
  const pool = ordered.map(photoKey).sort((a, b) => a - b);
  // Giá trị trùng nhau (ảnh nhập cùng lúc) làm thứ tự không ổn định: tách ra từng mili giây.
  for (let i = 1; i < pool.length; i += 1) if (pool[i] <= pool[i - 1]) pool[i] = pool[i - 1] + 1;
  for (let i = 0; i < ordered.length; i += 1) {
    if (ordered[i].sort_order === pool[i]) continue;
    await Store.save('photos', { ...Store.editable(ordered[i]), sort_order: pool[i] }); // ghi trước, rồi mới sửa bản trong bộ nhớ
    ordered[i].sort_order = pool[i];
  }
}

/** Hỏi xác nhận trước khi xóa bất cứ thứ gì. Resolve true khi đồng ý. */
export const confirmRemove = (title, message = '', label = 'Remove') => confirmDialog(title, message, label, true);

/**
 * Gỡ một mục khỏi danh sách đang sửa (dòng, lớp men, thành phần): hỏi xác nhận, gỡ, rồi báo Undo.
 * `after()` vẽ lại màn hình (gọi cả sau khi Undo). Resolve true nếu đã gỡ.
 */
export async function removeListItem(list, index, { what = 'item', after } = {}) {
  if (!(await confirmRemove(`Remove this ${what}?`, 'You can undo for a few seconds afterwards.'))) return false;
  const [item] = list.splice(index, 1);
  after?.();
  undoToast(`${what[0].toUpperCase()}${what.slice(1)} removed`, () => {
    list.splice(Math.min(index, list.length), 0, item);
    try { after?.(); } catch { /* màn hình đã đóng */ }
  });
  return true;
}

/** Hỏi xác nhận xóa ảnh. Resolve true khi đồng ý. */
export const askRemovePhoto = (what = 'photo') => confirmDialog(
  `Delete this ${what}?`, 'It will be removed from the album. You can undo for a few seconds afterwards.', 'Delete', true,
);

let undoTimer = 0;
/** Thanh thông báo có nút Undo. Hết giờ thì tự tắt. onUndo có thể là hàm async. */
export function undoToast(message, onUndo, ms = 8000) {
  document.getElementById('toast-undo')?.remove();
  clearTimeout(undoTimer);
  const node = document.createElement('div');
  node.id = 'toast-undo';
  node.className = 'toast toast--undo';
  node.setAttribute('role', 'status');
  node.innerHTML = '<span></span><button type="button" class="toast-undo-btn">Undo</button>';
  node.firstChild.textContent = message;
  document.body.append(node);
  const close = () => { clearTimeout(undoTimer); node.remove(); };
  node.querySelector('button').onclick = async () => {
    close();
    try { await onUndo(); } catch (e) { toast(`Could not undo: ${e.message}`, 5000); }
  };
  undoTimer = setTimeout(close, ms);
}

/**
 * Xóa một ảnh đã lưu: hỏi xác nhận, xóa mềm, báo Undo (khôi phục lại cả bản ghi).
 * Resolve true nếu đã xóa. `after()` được gọi sau khi xóa và sau khi khôi phục (để vẽ lại màn hình).
 */
export async function removePhotoWithUndo(photo, { after, label = 'Photo deleted' } = {}) {
  if (!(await askRemovePhoto())) return false;
  await Store.remove('photos', photo.id);
  await after?.(true);
  undoToast(label, async () => {
    await Store.restore('photos', photo.id);
    await after?.(false);
  });
  return true;
}

/** Nút X nhỏ góc phải trên của ô ảnh. Là span để đặt được trong ô là <button>. */
export const photoXHtml = (label = 'Delete photo') => `<span class="ph-x" role="button" tabindex="0" data-ph-x aria-label="${label}">${icon('close', 12)}</span>`;

/** Gắn xử lý cho mọi nút X trong `root`: bấm hoặc Enter/Space thì gọi onRemove(ô ảnh). Không để sự kiện lan ra ô. */
export function bindPhotoX(root, onRemove) {
  root.querySelectorAll('[data-ph-x]').forEach((x) => {
    const go = (e) => {
      e.preventDefault(); e.stopPropagation();
      Promise.resolve(onRemove(x.parentElement)).catch((err) => toast(`Could not delete: ${err.message}`, 5000));
    };
    x.addEventListener('click', go);
    x.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    x.addEventListener('pointerdown', (e) => e.stopPropagation()); // không bắt đầu kéo khi bấm X
  });
}

/**
 * Kéo thả đổi chỗ các ô trong `box`. `item` là selector của ô, mỗi ô có data-sort="<khóa>".
 * Chuột: kéo là đổi chỗ. Cảm ứng: giữ lâu rồi kéo (để vẫn cuộn trang được).
 * Khi thả, nếu thứ tự đổi thì gọi onSort(mảng khóa theo thứ tự trên màn hình). Bấm thường vẫn hoạt động.
 */
export function enableDragSort(box, { item = '[data-sort]', onSort }) {
  box.classList.add('is-sortable');
  let d = null;
  const items = () => [...box.querySelectorAll(item)];
  const keys = () => items().map((n) => n.dataset.sort);

  const activate = () => {
    if (!d || d.on) return;
    d.on = true;
    d.el.classList.add('is-dragging');
    box.classList.add('is-sorting');
    d.before = keys().join('|');
  };
  const finish = (commit) => {
    if (!d) return;
    clearTimeout(d.timer);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', cancel);
    const was = d;
    d = null;
    if (!was.on) return;
    was.el.classList.remove('is-dragging');
    box.classList.remove('is-sorting');
    // Chặn cú bấm sinh ra ngay sau khi thả.
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    box.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => box.removeEventListener('click', stop, { capture: true }), 0);
    if (commit && keys().join('|') !== was.before) Promise.resolve(onSort(keys())).catch((err) => toast(`Could not reorder: ${err.message}`, 5000));
  };
  const move = (e) => {
    if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      const far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (d.mouse && far > 6) activate();
      else if (!d.mouse && far > 10) finish(false); // đang cuộn, không phải kéo
      if (!d.on) return;
    }
    e.preventDefault();
    d.el.style.pointerEvents = 'none';
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest(item);
    d.el.style.pointerEvents = '';
    if (!under || under === d.el || !box.contains(under)) return;
    const list = items();
    if (list.indexOf(under) > list.indexOf(d.el)) under.after(d.el); else under.before(d.el);
  };
  const up = (e) => { if (d && e.pointerId === d.pid) finish(true); };
  const cancel = (e) => { if (d && e.pointerId === d.pid) finish(false); };

  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.target.closest(item);
    if (!el || !box.contains(el) || items().length < 2) return;
    if (d) finish(false); // cử chỉ cũ chưa kết thúc (ngón tay thứ hai, mất pointerup)
    d = { el, pid: e.pointerId, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', on: false, timer: 0, before: '' };
    if (!d.mouse) d.timer = setTimeout(activate, 350);
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
  });
  // Khi đã kéo bằng cảm ứng thì không cho trang cuộn.
  box.addEventListener('touchmove', (e) => { if (d?.on) e.preventDefault(); }, { passive: false });
  box.addEventListener('dragstart', (e) => e.preventDefault()); // không kéo ảnh ra ngoài của trình duyệt
}

/**
 * Dán ảnh (Ctrl+V / Cmd+V) vào một khung ảnh (2026-12-03). scope: phần tử chứa khung (sheet hoặc trang);
 * onFiles(files): nhận mọi ảnh trong clipboard, trả khi xử lý xong. Chỉ nhận khi scope đang hiện và nằm trong sheet trên cùng
 * (hoặc không có sheet nào mở), không có hộp thoại, menu, xem ảnh. Clipboard kèm chữ mà đang gõ trong ô nhập thì để yên.
 * Gọi lại với cùng scope thì thay listener cũ. Trả hàm gỡ listener.
 */
export function bindPasteImages(scope, onFiles, { enabled = () => true } = {}) {
  scope._pasteOff?.();
  let busy = false;
  const off = () => { document.removeEventListener('paste', fn); if (scope._pasteOff === off) scope._pasteOff = null; };
  async function fn(e) {
    if (!scope.isConnected) { off(); return; }
    if (e.defaultPrevented) return; // đã có nơi khác nhận ảnh dán này
    if (!enabled() || !scope.getClientRects().length) return;
    const sheets = document.querySelectorAll('.sheet');
    if (sheets.length && !sheets[sheets.length - 1].contains(scope)) return;
    if (document.querySelector('.alert-backdrop, .menu, .lightbox')) return;
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    if (e.clipboardData.getData('text/plain') && /^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) return;
    e.preventDefault();
    if (busy) { toast('Still saving the previous photo.'); return; }
    busy = true;
    try { await onFiles(files); } catch (err) { toast(err.message); } finally { busy = false; }
  }
  scope._pasteOff = off;
  document.addEventListener('paste', fn);
  return off;
}
