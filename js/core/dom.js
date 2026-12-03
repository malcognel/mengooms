// Small DOM helpers shared by every view.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for safe use in HTML text or a quoted attribute. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Ngày dạng dd/mm/yyyy (2026-12-03, cậu yêu cầu); '' khi không phải ngày hợp lệ. */
export const fmtDate = (value) => {
  // Chuỗi 'yyyy-mm-dd' (ô chọn ngày) đọc thẳng, tránh lệch ngày do múi giờ.
  const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};
/** dd/mm/yyyy HH:mm */
export const fmtDateTime = (value) => {
  const day = fmtDate(value);
  if (!day) return '';
  const d = new Date(value);
  return `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Parse an HTML string into a single element. */
export function el(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export const debounce = (fn, ms) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};

export const byName = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });

/**
 * Tải lại app lấy bản mới nhất (app cài ở Màn hình chính của iPhone không có nút tải lại).
 * Đổi địa chỉ bằng tham số r để trình duyệt hỏi lại máy chủ thay vì dùng bản đã nhớ. Dữ liệu không mất.
 */
export function reloadApp() {
  const url = new URL(window.location.href);
  url.searchParams.set('r', String(Date.now()));
  window.location.replace(url.href);
}
