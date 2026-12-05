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
  // Văng: hình vệt men bắn tung tóe (vẽ lại từ ảnh cậu gửi 2026-12-05, đã trace thành đường SVG đặc)
  Splatter: '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M14.7 1.4L15.2 1.4L15.6 1.6L15.9 2.0L16.2 2.7L16.2 3.4L16.0 4.4L15.6 5.4L15.2 5.7L14.9 5.7L14.6 5.5L14.2 4.0L13.9 3.5L13.6 2.9L13.6 2.4L13.9 1.9L14.3 1.5zM19.9 1.5L20.8 1.5L21.2 1.6L21.7 1.9L22.2 2.4L22.6 3.1L22.7 3.6L22.7 4.3L22.4 5.2L22.0 6.0L21.3 6.8L20.4 7.3L17.6 8.6L16.4 9.5L16.3 9.8L16.3 10.0L16.4 10.2L16.8 10.1L17.8 9.6L18.6 9.3L19.5 9.3L20.0 9.4L20.5 9.6L21.1 10.0L21.4 10.8L21.4 11.4L21.2 11.9L20.9 12.3L20.2 12.6L19.4 12.8L18.4 12.7L16.8 12.0L16.3 12.0L16.1 12.2L16.1 12.5L17.1 12.8L18.1 13.4L18.6 14.0L18.8 14.4L18.8 15.2L18.6 15.8L18.1 16.2L17.4 16.5L16.3 16.5L15.3 16.1L14.5 15.4L14.2 14.7L14.1 13.8L13.8 13.8L13.5 14.0L13.4 14.9L13.9 16.3L14.4 17.6L15.7 19.5L16.0 20.4L16.0 21.1L15.9 21.4L15.4 22.1L14.5 22.6L13.6 22.6L13.0 22.4L12.6 22.0L12.3 21.6L11.8 20.6L11.7 19.5L11.7 15.9L11.5 14.7L11.3 14.2L11.1 14.1L10.9 14.1L10.5 14.5L10.3 15.2L9.7 17.6L9.2 18.4L8.8 18.7L8.1 19.0L7.6 19.0L7.0 18.8L6.2 18.2L5.9 17.7L5.8 17.1L5.8 16.2L6.0 15.5L6.3 14.8L6.5 14.7L7.3 13.5L7.4 13.1L7.3 12.8L7.2 12.7L6.6 12.5L3.7 12.0L2.5 11.5L1.8 10.9L1.5 10.3L1.4 9.8L1.4 8.9L1.8 8.2L2.1 7.9L2.7 7.6L3.0 7.5L4.0 7.5L4.4 7.6L5.6 8.2L6.3 9.0L7.1 10.0L7.7 10.8L8.3 11.1L8.7 11.0L9.0 10.7L9.1 10.0L8.8 9.0L8.3 8.0L7.7 7.4L7.2 7.0L6.8 6.8L5.8 6.5L5.1 6.2L4.5 5.5L4.5 4.7L4.7 4.2L5.1 3.8L5.9 3.3L6.4 3.2L7.2 3.2L7.9 3.4L8.8 3.9L9.5 4.5L10.2 5.5L10.7 6.6L11.1 8.0L11.3 8.2L11.4 8.1L11.4 6.5L11.8 5.7L12.1 5.4L12.5 5.2L13.2 5.1L13.6 5.2L14.2 5.6L14.5 6.3L14.4 6.8L13.9 7.7L13.9 8.1L14.1 8.2L14.4 8.1L14.9 7.7L15.8 6.7L16.7 5.2L17.6 3.6L18.1 2.7L18.8 2.1L19.6 1.6zM14.8 2.4L14.7 2.4L14.7 2.8L15.1 3.6L15.2 2.7L15.0 2.4zM20.3 2.5L19.5 2.8L18.9 3.4L18.1 4.7L17.4 6.0L16.4 7.5L15.4 8.5L14.9 8.9L14.3 9.1L13.7 9.1L13.3 8.9L12.9 8.3L12.9 7.5L13.4 6.4L13.3 6.2L12.8 6.1L12.5 6.3L12.4 6.9L12.4 8.2L12.3 8.6L12.0 9.0L11.7 9.1L11.3 9.2L10.8 9.0L10.4 8.7L10.1 8.3L9.8 7.1L9.3 5.9L8.8 5.2L8.3 4.7L7.8 4.4L7.2 4.2L6.2 4.3L5.8 4.4L5.5 4.7L5.5 5.2L5.6 5.4L7.0 5.8L7.6 6.1L8.2 6.5L9.0 7.3L9.7 8.6L10.0 9.6L10.0 10.7L9.6 11.6L9.3 11.8L8.8 12.0L8.3 12.1L7.8 12.0L8.2 12.3L8.3 12.6L8.4 13.1L8.2 13.7L7.9 14.4L7.1 15.5L6.8 16.2L6.8 17.2L7.3 17.9L7.6 18.0L8.0 18.0L8.3 17.9L8.5 17.7L8.8 17.0L9.2 15.3L9.6 14.1L9.8 13.6L10.2 13.3L10.6 13.1L11.2 13.0L11.7 13.2L12.1 13.7L12.4 14.6L12.5 13.7L12.9 13.1L13.7 12.7L14.3 12.8L14.9 13.2L15.1 13.7L15.2 14.6L15.4 15.0L15.8 15.3L16.3 15.5L17.1 15.5L17.8 15.2L17.8 14.6L17.4 14.1L16.8 13.7L15.5 13.3L15.1 12.8L15.1 12.1L15.3 11.6L15.7 11.2L16.1 11.1L15.5 10.7L15.3 10.3L15.3 9.7L15.8 8.7L16.4 8.2L18.2 7.2L19.9 6.4L20.9 5.8L20.9 5.7L21.2 5.4L21.6 4.5L21.6 3.5L21.4 3.0L21.1 2.6L20.6 2.5zM2.8 4.5L3.3 4.6L3.8 5.0L4.3 6.1L4.9 6.7L4.9 7.0L4.7 7.3L4.0 7.4L2.8 7.2L2.0 6.8L1.7 6.4L1.5 6.0L1.5 5.6L1.7 5.2L2.2 4.7zM2.8 5.6L2.6 5.7L2.6 6.0L2.7 6.1L3.4 6.2L3.0 5.7zM3.3 8.5L3.0 8.5L2.6 8.8L2.4 9.2L2.4 9.8L2.8 10.5L3.2 10.8L3.9 11.1L6.2 11.4L7.2 11.6L6.6 11.1L5.7 9.8L5.0 9.0L4.2 8.5zM18.9 10.3L18.2 10.5L16.9 11.1L17.3 11.2L18.6 11.8L19.4 11.8L20.0 11.7L20.3 11.4L20.3 10.8L20.1 10.5L19.7 10.4zM5.3 13.5L5.8 13.5L6.0 13.6L6.2 13.9L6.1 14.7L5.7 15.7L5.2 16.2L4.8 16.5L3.9 16.6L3.6 16.4L3.3 16.1L3.0 15.7L3.0 15.0L3.3 14.6L3.8 14.1L4.4 13.8zM5.0 14.6L4.2 15.0L4.0 15.2L4.0 15.5L4.4 15.6L4.7 15.4L5.0 15.0L5.1 14.7zM12.7 15.9L12.7 19.7L12.8 20.3L13.1 21.2L13.5 21.5L13.7 21.6L14.3 21.6L14.7 21.4L15.0 21.1L15.0 20.4L13.5 18.1L12.9 16.7zM17.0 17.7L17.5 17.8L18.4 18.5L19.6 18.9L20.1 19.3L20.3 19.7L20.3 20.3L19.9 20.9L19.3 21.2L18.8 21.2L18.3 21.0L17.8 20.5L17.2 19.7L16.7 18.6L16.6 18.1L16.8 17.8zM10.1 18.5L10.6 18.6L10.8 18.9L10.9 20.4L10.7 21.3L10.5 21.9L10.0 22.4L9.4 22.7L8.9 22.6L8.5 22.4L8.2 22.2L8.0 21.8L8.0 21.2L8.3 20.5L9.3 19.7L9.9 18.7zM18.3 19.4L18.2 19.5L18.4 19.7L18.7 20.1L18.9 20.2L19.3 20.1L19.3 19.9L19.1 19.7zM9.8 20.6L9.2 21.1L9.0 21.3L9.0 21.6L9.2 21.7L9.5 21.5L9.7 21.0z"/>',
  // Chấm: cọ đầu tròn chấm xuống, các chấm bên dưới
  Stipple: '<path d="M12 2v6"/><path d="M8 8h8l-1 4.5H9z"/><circle cx="7" cy="17" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="18" r="1.3" fill="currentColor" stroke="none"/><circle cx="17" cy="17" r="1.3" fill="currentColor" stroke="none"/><circle cx="9.5" cy="21" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="21" r="1.1" fill="currentColor" stroke="none"/>',
  // Vẽ đường slip: bình bóp cao su có kim (slip trailer), đường men uốn lượn
  Trail: '<g transform="rotate(-135 12 12)"><path d="M12 9.5c-3.8 0-6 3.4-6 7a6 6 0 0 0 12 0c0-3.6-2.2-7-6-7z"/><path d="M10.2 9.5V7.5h3.6v2"/><path d="M11 7.5V5.5h2v2"/><path d="M12 5.5V2"/></g><path d="M3 21.5c1.5-2 3 1 4.5-.5s3-1.5 4.5 0 3 1 4.5-.5"/>',
  // Phun: chai xịt có vòi, hạt sương phun ra bên trái (theo hình mẫu cậu gửi 2026-12-05)
  Spray: '<rect x="8" y="11" width="10" height="10.5" rx="2.5"/><path d="M8 15c3.3 1.2 6.7-1.2 10 0M8 18.5c3.3 1.2 6.7-1.2 10 0"/><path d="M10 11V8.5h6V11"/><path d="M11 8.5V5.5h4v3"/><path d="M11 6.8H9.2"/><circle cx="7" cy="6.8" r="1" fill="currentColor" stroke="none"/><circle cx="4.8" cy="5.2" r="1" fill="currentColor" stroke="none"/><circle cx="4.8" cy="8.4" r="1" fill="currentColor" stroke="none"/><circle cx="2.6" cy="6.8" r="1" fill="currentColor" stroke="none"/><circle cx="2.6" cy="3.8" r=".8" fill="currentColor" stroke="none"/><circle cx="2.6" cy="9.8" r=".8" fill="currentColor" stroke="none"/><circle cx="7" cy="3.8" r=".8" fill="currentColor" stroke="none"/><circle cx="7" cy="9.8" r=".8" fill="currentColor" stroke="none"/>',
  // Bong bóng
  Bubble: '<circle cx="9" cy="14.5" r="5"/><circle cx="17" cy="8.5" r="3.5"/><circle cx="17.5" cy="17.5" r="2"/><circle cx="6" cy="5.5" r="1.5"/><path d="M6.5 13a3 3 0 0 1 2-2"/>',
  // Lớp men trên cùng (tô lớp trên)
  'Top Coat': '<path d="M12 3l9 4-9 4-9-4z" fill="currentColor" fill-opacity=".3"/><path d="M3 12l9 4 9-4"/><path d="M3 16.5l9 4 9-4"/>',
  // Lớp men dưới cùng (tô lớp dưới)
  'Bottom Coat': '<path d="M12 3l9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4v4.5l-9 4-9-4z" fill="currentColor" fill-opacity=".3"/><path d="M3 12l9 4 9-4"/>',
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function methodIcon(name, size = 28) {
  const body = Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS.Brush;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** Icon nhỏ đứng trước tên method ở dòng chi tiết lớp men; method lạ (không có icon) thì bỏ trống. */
export function methodPrefix(name, size = 14) {
  return Object.hasOwn(ICONS, name) ? `<span class="m-ico">${methodIcon(name, size)}</span>` : '';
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
