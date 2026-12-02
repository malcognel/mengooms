// Hero photo reposition and zoom. crop_offset_x/y are stored in points for a square hero about REF wide
// (the iPhone app's frame), and crop_scale in 1-3, so both apps frame a photo the same way.
const REF = 360;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const Crop = {
  transform(ph, size) {
    const k = size / REF;
    return `translate(${(ph.crop_offset_x || 0) * k}px, ${(ph.crop_offset_y || 0) * k}px) scale(${ph.crop_scale || 1})`;
  },

  /** Apply each photo's saved framing to the slides of a hero track. */
  apply(track, photos) {
    if (!track) return;
    const size = track.clientWidth || REF;
    const run = () => track.querySelectorAll('.pd-slide').forEach((slide, i) => {
      const img = slide.querySelector('img');
      if (img && photos[i]) img.style.transform = Crop.transform(photos[i], size);
    });
    run();
    track.querySelectorAll('img').forEach((img) => img.addEventListener('load', run));
  },

  /** Enter reposition mode on one slide. onSave(patch) persists { crop_offset_x, crop_offset_y, crop_scale }. */
  start(hero, track, slide, photo, onSave) {
    const img = slide?.querySelector('img');
    if (!img) return;
    const k = (track.clientWidth || REF) / REF;
    const saved = { x: photo.crop_offset_x || 0, y: photo.crop_offset_y || 0, s: photo.crop_scale || 1 };
    const st = { ...saved };
    const pointers = new Map();
    let origin = null;

    hero.classList.add('is-cropping');
    track.style.overflowX = 'hidden';
    const bar = document.createElement('div');
    bar.className = 'crop-bar';
    bar.innerHTML = `<span>Drag to reposition · Scroll or pinch to zoom</span>
      <button type="button" class="crop-zoom" data-z="-0.2" aria-label="Zoom out">&minus;</button>
      <button type="button" class="crop-zoom" data-z="0.2" aria-label="Zoom in">+</button>
      <button type="button" class="crop-done">Done</button>`;
    hero.appendChild(bar);

    const render = () => { img.style.transform = `translate(${st.x * k}px, ${st.y * k}px) scale(${st.s})`; };
    const limit = () => {
      st.s = clamp(st.s, 1, 3);
      const max = REF * 0.4 * st.s;
      st.x = clamp(st.x, -max, max);
      st.y = clamp(st.y, -max, max);
    };
    const snapshot = () => ({ x: st.x, y: st.y, s: st.s, pts: [...pointers.values()].map((p) => ({ ...p })) });

    const down = (e) => {
      if (e.target.closest('.crop-bar')) return;
      slide.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      origin = snapshot();
      e.preventDefault();
    };
    const move = (e) => {
      if (!pointers.has(e.pointerId) || !origin) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = [...pointers.values()];
      if (pts.length >= 2 && origin.pts.length >= 2) {
        const d0 = Math.hypot(origin.pts[0].x - origin.pts[1].x, origin.pts[0].y - origin.pts[1].y) || 1;
        st.s = origin.s * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / d0);
      } else if (origin.pts.length) {
        st.x = origin.x + (pts[0].x - origin.pts[0].x) / k;
        st.y = origin.y + (pts[0].y - origin.pts[0].y) / k;
      }
      limit();
      render();
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      origin = pointers.size ? snapshot() : null;
    };
    const wheel = (e) => {
      e.preventDefault();
      st.s *= e.deltaY < 0 ? 1.06 : 0.94;
      limit();
      render();
    };
    slide.addEventListener('pointerdown', down);
    slide.addEventListener('pointermove', move);
    slide.addEventListener('pointerup', up);
    slide.addEventListener('pointercancel', up);
    slide.addEventListener('wheel', wheel, { passive: false });
    slide.style.touchAction = 'none';
    slide.style.cursor = 'grab';

    bar.querySelectorAll('.crop-zoom').forEach((b) => { b.onclick = () => { st.s += Number(b.dataset.z); limit(); render(); }; });
    bar.querySelector('.crop-done').onclick = async () => {
      slide.removeEventListener('pointerdown', down);
      slide.removeEventListener('pointermove', move);
      slide.removeEventListener('pointerup', up);
      slide.removeEventListener('pointercancel', up);
      slide.removeEventListener('wheel', wheel);
      slide.style.touchAction = '';
      slide.style.cursor = 'zoom-in';
      track.style.overflowX = '';
      hero.classList.remove('is-cropping');
      bar.remove();
      if (st.x !== saved.x || st.y !== saved.y || st.s !== saved.s) {
        await onSave({ crop_offset_x: Math.round(st.x * 10) / 10, crop_offset_y: Math.round(st.y * 10) / 10, crop_scale: Math.round(st.s * 100) / 100 });
      }
    };
  },
};
