// Full-screen photo viewer: arrows, keys, backdrop click to close.
import { Images } from '../core/images.js?v=3e013ffdfb';
import { icon } from './icons.js?v=3e013ffdfb';
import { esc } from '../core/dom.js?v=3e013ffdfb';

/** `paths` are storage paths; opens at `start`. */
export async function openLightbox(paths, start = 0) {
  const urls = (await Promise.all(paths.map((p) => Images.url(p).catch(() => null)))).filter(Boolean);
  if (!urls.length) return;
  let i = Math.min(Math.max(0, start), urls.length - 1);
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Photo viewer');
  document.body.append(box);

  const close = () => { box.remove(); document.removeEventListener('keydown', onKey, true); };
  const draw = () => {
    box.innerHTML = `<img src="${esc(urls[i])}" alt="">
      <button type="button" class="lightbox-close" aria-label="Close">${icon('close', 20)}</button>
      ${urls.length > 1 ? `<button type="button" class="lightbox-nav prev" aria-label="Previous">${icon('chevronRight', 24)}</button>
        <button type="button" class="lightbox-nav next" aria-label="Next">${icon('chevronRight', 24)}</button>
        <span class="lightbox-count">${i + 1}/${urls.length}</span>` : ''}`;
    box.querySelector('.lightbox-close').onclick = close;
    const go = (d) => { i = (i + d + urls.length) % urls.length; draw(); };
    box.querySelector('.prev')?.addEventListener('click', (e) => { e.stopPropagation(); go(-1); });
    box.querySelector('.next')?.addEventListener('click', (e) => { e.stopPropagation(); go(1); });
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'ArrowLeft' && urls.length > 1) { i = (i - 1 + urls.length) % urls.length; draw(); }
    if (e.key === 'ArrowRight' && urls.length > 1) { i = (i + 1) % urls.length; draw(); }
  };
  document.addEventListener('keydown', onKey, true);
  box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
  draw();
}
