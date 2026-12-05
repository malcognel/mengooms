// Full-screen photo viewer dạng carousel: lướt ngang (vuốt trên điện thoại, cuộn ngang trên máy tính), mũi tên, phím, bấm nền để đóng.
import { Images } from '../core/images.js?v=6e4f14e9e6';
import { icon } from './icons.js?v=6e4f14e9e6';
import { esc } from '../core/dom.js?v=6e4f14e9e6';

/** `paths` are storage paths; opens at `start`. */
export async function openLightbox(paths, start = 0) {
  const all = await Promise.all(paths.map((p) => Images.url(p).catch(() => null)));
  // Ảnh lỗi bị bỏ, nên chỉ số `start` phải quy về vị trí trong danh sách ảnh còn lại.
  const urls = all.filter(Boolean);
  if (!urls.length) return;
  const startOk = all.slice(0, Math.max(0, start) + 1).filter(Boolean).length - 1;
  let i = Math.min(Math.max(0, startOk), urls.length - 1);
  const many = urls.length > 1;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Photo viewer');
  box.innerHTML = `<div class="lightbox-track">${urls.map((u) => `<div class="lightbox-slide"><img src="${esc(u)}" alt="" draggable="false"></div>`).join('')}</div>
    <button type="button" class="lightbox-close" aria-label="Close">${icon('close', 20)}</button>
    ${many ? `<button type="button" class="lightbox-nav prev" aria-label="Previous">${icon('chevronRight', 24)}</button>
      <button type="button" class="lightbox-nav next" aria-label="Next">${icon('chevronRight', 24)}</button>
      <span class="lightbox-count"></span>` : ''}`;
  document.body.append(box);
  document.body.classList.add('lightbox-open'); // khóa cuộn trang phía sau
  const track = box.querySelector('.lightbox-track');
  const count = box.querySelector('.lightbox-count');
  // Chặn con lăn ở mức tài liệu (pha capture), kể cả khi sự kiện không rơi đúng vào khung xem ảnh.
  const blockScroll = (e) => { if (e.cancelable) e.preventDefault(); };
  document.addEventListener('wheel', blockScroll, { passive: false, capture: true });
  const close = () => {
    box.remove(); document.body.classList.remove('lightbox-open');
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('wheel', blockScroll, true);
  };
  const show = () => { if (count) count.textContent = `${i + 1}/${urls.length}`; };
  // Trong lúc đang trượt do mũi tên/phím, bỏ qua sự kiện scroll để số thứ tự không nhảy theo vị trí giữa đường.
  let sliding = null;
  const goTo = (n, smooth = true) => {
    const next = (n + urls.length) % urls.length;
    const far = Math.abs(next - i) > 1; // vòng quanh đầu/cuối: nhảy thẳng, không trượt qua mọi ảnh
    i = next;
    clearTimeout(sliding);
    if (smooth && !far) sliding = setTimeout(() => { sliding = null; }, 450); else sliding = null;
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !far ? 'smooth' : 'auto' });
    show();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'ArrowLeft' && many) goTo(i - 1);
    if (e.key === 'ArrowRight' && many) goTo(i + 1);
  };
  document.addEventListener('keydown', onKey, true);
  box.querySelector('.lightbox-close').onclick = close;
  box.querySelector('.prev')?.addEventListener('click', (e) => { e.stopPropagation(); goTo(i - 1); });
  box.querySelector('.next')?.addEventListener('click', (e) => { e.stopPropagation(); goTo(i + 1); });
  // Con lăn chuột: không cho cuộn trang phía sau; cuộn lên/xuống (hoặc ngang) thì chuyển ảnh, cách nhau 350ms.
  let wheelAt = 0;
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!many || Date.now() - wheelAt < 350) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 4) return;
    wheelAt = Date.now();
    goTo(i + (d > 0 ? 1 : -1));
  }, { passive: false });
  // Vuốt xong thì cập nhật số thứ tự theo ảnh đang nằm giữa màn hình.
  track.addEventListener('scroll', () => {
    if (sliding) return;
    const n = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (n !== i && n >= 0 && n < urls.length) { i = n; show(); }
  }, { passive: true });
  // Bấm vào vùng đen quanh ảnh (không phải ảnh) thì đóng.
  box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('lightbox-slide') || e.target === track) close(); });
  goTo(i, false);
}
