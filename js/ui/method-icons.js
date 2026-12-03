// Thẻ chọn Method (Application Method) có icon, dùng chung cho các sheet thêm men. Mặc định hiện 3 thẻ đầu + "More", bấm để mở hết rồi "Less".
// Icon vẽ tay kiểu nét mảnh 24x24, cùng bộ với icon còn lại của app.
const ICONS = {
  Brush: '<path d="M6 10h10l-1 10H7z"/><path d="M5 10h12"/><path d="M15 3l3 3-5 6"/>',
  Dip: '<path d="M5 14h14l-1 6H6z"/><path d="M5 17c2-1.2 3 1.2 5 0s3 1.2 5 0 3 1.2 4 0"/><rect x="9" y="3" width="6" height="7" rx="1.5"/>',
  Pour: '<path d="M4 16h14c0 3-3 5-7 5s-7-2-7-5z"/><path d="M9 10h6a3 3 0 0 1 3 3v0"/><path d="M9 10c0-3 2-5 5-5"/><path d="M18 8c2 1 2 3 0 4"/>',
  Sponge: '<rect x="5" y="6" width="14" height="12" rx="3" transform="rotate(-20 12 12)"/><path d="M9 11h.01M12 9h.01M14 13h.01M10 14h.01M16 10h.01"/>',
  Splatter: '<path d="M7 17l-2-2M9 14l-4 1M10 12l-3-4M11 14l-1 4"/><circle cx="8" cy="15" r="1.5"/><path d="M13 11l6-6M15 7l2 2"/><path d="M5 20h.01M8 20h.01M4 12h.01"/>',
  Stipple: '<path d="M14 3l5 5-7 7-3-1-1-3z"/><path d="M6 17h.01M9 19h.01M5 20h.01M12 20h.01M8 22h.01"/>',
  Trail: '<path d="M16 3l5 5-9 9H8v-4z"/><path d="M3 19c2-3 4 1 6-1s3-3 5-1"/>',
  Spray: '<rect x="10" y="9" width="8" height="12" rx="1.5"/><path d="M12 9V6h4v3M13 6V4h2v2"/><path d="M6 6h.01M4 8h.01M6 10h.01M8 8h.01"/>',
  Bubble: '<path d="M6 12h12l-1 9H7z"/><circle cx="9" cy="9" r="2"/><circle cx="13" cy="7" r="1.5"/><circle cx="16" cy="10" r="1.2"/><path d="M15 3l2 2"/>',
  'Top Coat': '<path d="M4 6h16v5H4z" fill="currentColor" fill-opacity=".25"/><path d="M4 15h16v5H4z"/>',
  'Bottom Coat': '<path d="M4 6h16v5H4z"/><path d="M4 15h16v5H4z" fill="currentColor" fill-opacity=".25"/>',
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function methodIcon(name, size = 28) {
  const body = ICONS[name] || ICONS.Brush;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** Lưới thẻ Method. `state` là đối tượng của sheet (có `method`); cờ mở/thu `_methodsOpen` lưu trên đó, nên mỗi sheet có trạng thái riêng.
 *  Chưa bấm More/Less thì tự mở khi method đang chọn nằm ngoài 3 thẻ đầu. */
export function methodCardsHtml(methods, state) {
  const selected = state.method;
  const open = state._methodsOpen ?? methods.indexOf(selected) >= 3;
  const list = open ? methods : methods.slice(0, 3);
  const card = (m) => `<button type="button" class="method-card ${m === selected ? 'active' : ''}" data-method="${esc(m)}">${methodIcon(m)}<span>${esc(m)}</span></button>`;
  const toggle = `<button type="button" class="method-card method-card--more" data-method-more="${open ? 'less' : 'more'}">${open ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>' : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>'}<span>${open ? 'Less' : 'More'}</span></button>`;
  return `<div class="method-grid">${list.map(card).join('')}${toggle}</div>`;
}

/** Gắn sự kiện: chọn method và More/Less. `onPick(m)` đổi method rồi vẽ lại. */
export function bindMethodCards(root, state, onPick, rerender) {
  root.querySelectorAll('.method-card[data-method]').forEach((b) => { b.onclick = () => onPick(b.dataset.method); });
  const more = root.querySelector('[data-method-more]');
  if (more) more.onclick = () => { state._methodsOpen = more.dataset.methodMore === 'more'; rerender(); };
}
