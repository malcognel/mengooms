// Thẻ chọn Method (Application Method) có icon, dùng chung cho các sheet thêm men. Mặc định hiện 3 thẻ đầu + "More", bấm để mở hết rồi "Less".
// Icon vẽ tay kiểu nét mảnh 24x24, cùng bộ với icon còn lại của app.
const ICONS = {
  // Cọ vẽ: cán chéo, đầu kim loại, lông cọ
  Brush: '<path d="M18.4 2.6 14 7l-1.6-1.6a2 2 0 0 0-2.8 0L8 7l9 9 1.6-1.6a2 2 0 0 0 0-2.8L17 10l4.4-4.4a2.1 2.1 0 1 0-3-3z"/><path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"/><path d="M14.5 17.5 4.5 15"/>',
  // Nhúng: mũi tên xuống vào thùng men
  Dip: '<path d="M12 2v6M9 5.5 12 8.5l3-3"/><path d="M4 12h16l-1.6 8.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M6.5 15.5c1.5-1.2 2.5 1.2 4 0s2.5 1.2 4 0 2.5 1.2 3 0"/>',
  // Rót: bình nghiêng, dòng men chảy xuống bát
  Pour: '<path d="M3 5.5 9.5 3l3 8-6.5 2.5z"/><path d="M12.2 9.5c3 .5 4.8 2 5.3 4"/><path d="M17.5 16.5v1.5"/><path d="M13.5 19h8a4 4 0 0 1-8 0z"/>',
  // Bọt biển: miếng bọt biển có lỗ
  Sponge: '<path d="M4 9a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="14" cy="9.5" r="1"/><circle cx="16.5" cy="14" r="1.4"/><circle cx="10.5" cy="14.5" r="1"/>',
  // Văng: vệt lớn ở giữa, giọt bắn ra xung quanh
  Splatter: '<path d="M12 7.5l1.4 2.4 2.7-.5-.9 2.7 2.2 1.6-2.8.9-.4 2.8-2.2-1.8-2.2 1.8-.4-2.8-2.8-.9 2.2-1.6-.9-2.7 2.7.5z" fill="currentColor" fill-opacity=".3"/><circle cx="5" cy="5.5" r="1.2"/><circle cx="19.5" cy="5" r="1.5"/><circle cx="20" cy="17" r="1"/><circle cx="5.5" cy="19" r="1.5"/><circle cx="13.5" cy="21" r=".9"/><circle cx="3.5" cy="12.5" r=".8"/>',
  // Chấm: cọ đầu tròn chấm xuống, các chấm bên dưới
  Stipple: '<path d="M12 2v6"/><path d="M8 8h8l-1 4.5H9z"/><circle cx="7" cy="17" r="1" fill="currentColor"/><circle cx="12" cy="18" r="1" fill="currentColor"/><circle cx="17" cy="17" r="1" fill="currentColor"/><circle cx="9.5" cy="21" r=".9" fill="currentColor"/><circle cx="14.5" cy="21" r=".9" fill="currentColor"/>',
  // Vẽ đường slip: chai bóp, đường men uốn lượn
  Trail: '<rect x="11" y="2.5" width="6" height="9" rx="1.5" transform="rotate(40 14 7)"/><path d="m9.3 11.5-2.8 3"/><path d="M3 21c2.5-3.5 4.5 1 7-1.5s3.5-2.5 5.5-.5"/>',
  // Phun: chai xịt, hạt sương bên trái
  Spray: '<rect x="9" y="12" width="8" height="9" rx="1.5"/><path d="M11 12V9h4v3"/><path d="M10 9V6h7v3z"/><path d="M10 7.5H7"/><circle cx="4.5" cy="6" r=".8" fill="currentColor"/><circle cx="3" cy="8.5" r=".8" fill="currentColor"/><circle cx="5" cy="9.5" r=".8" fill="currentColor"/><circle cx="3.5" cy="11.5" r=".8" fill="currentColor"/>',
  // Bong bóng
  Bubble: '<circle cx="9" cy="14.5" r="5"/><circle cx="17" cy="8.5" r="3.5"/><circle cx="17.5" cy="17.5" r="2"/><circle cx="6" cy="5.5" r="1.5"/><path d="M6.5 13a3 3 0 0 1 2-2"/>',
  // Lớp men trên cùng (tô lớp trên)
  'Top Coat': '<path d="M12 3l9 4-9 4-9-4z" fill="currentColor" fill-opacity=".3"/><path d="M3 12l9 4 9-4"/><path d="M3 16.5l9 4 9-4"/>',
  // Lớp men dưới cùng (tô lớp dưới)
  'Bottom Coat': '<path d="M12 3l9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4v4.5l-9 4-9-4z" fill="currentColor" fill-opacity=".3"/><path d="M3 12l9 4 9-4"/>',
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
