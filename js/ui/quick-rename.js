// Đổi tên nhanh ngay trên thẻ (2026-12-05): bấm vào tên thẻ thì tên biến thành ô nhập; Enter hoặc bấm ra ngoài để lưu, Esc để hủy.
// Bấm vào chỗ khác của thẻ vẫn mở thẻ như cũ. Chạy trong máy, không gửi đi đâu.
import { toast } from './overlay.js?v=47e3510d30';

/**
 * root: vùng chứa thẻ. sel: bộ chọn phần tử tên. current(el): tên hiện tại (có thể rỗng).
 * save(el, value): lưu và trả chữ hiện lại trên thẻ (null: không đổi chữ, bên gọi tự vẽ lại). enabled(el): false thì bấm vào tên vẫn mở thẻ.
 * allowEmpty: cho lưu tên rỗng (test tile không bắt buộc có tên).
 */
export function bindQuickRename(root, { sel, current, save, enabled = () => true, allowEmpty = false }) {
  root.querySelectorAll(sel).forEach((el) => {
    el.classList.add('qr-target');
    if (enabled(el)) el.title = 'Click to rename';
    el.addEventListener('click', (e) => {
      if (!enabled(el)) return;
      e.stopPropagation();
      e.preventDefault();
      if (el.nextElementSibling?.classList.contains('qr-input')) return;
      start(el, current(el) || '', save, allowEmpty);
    });
  });
}

function start(el, value, save, allowEmpty) {
  const input = document.createElement('input');
  input.type = 'text'; input.className = 'qr-input'; input.value = value; input.maxLength = 120;
  input.placeholder = el.textContent.trim(); input.setAttribute('aria-label', 'Name');
  const shown = el.style.display;
  el.style.display = 'none';
  el.after(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (commit) => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    const changed = commit && v !== value.trim() && (v || allowEmpty);
    if (!changed) { input.remove(); el.style.display = shown; return; }
    input.disabled = true;
    try {
      const text = await save(el, v);
      if (text != null && el.isConnected) el.textContent = text;
    } catch (err) {
      toast(`Could not rename: ${err.message || err}`, 5000);
    }
    input.remove();
    if (el.isConnected) el.style.display = shown;
  };
  // Chặn sự kiện lan lên thẻ để gõ phím và bấm trong ô không mở thẻ.
  for (const ev of ['click', 'mousedown', 'pointerdown', 'keyup', 'dblclick']) input.addEventListener(ev, (e) => e.stopPropagation());
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}
