// Hero photo reposition/zoom, matching ProjectDetailView's crop mode.
// iOS stores crop_offset_x/y in points for a square hero roughly REF points wide, and crop_scale in 1–3;
// the web scales offsets to its own hero size so both platforms frame the photo the same way.
const Crop = {
  REF: 360,

  transform(ph, size, extra = { dx: 0, dy: 0, s: 1 }) {
    const k = size / this.REF;
    const x = ((ph.crop_offset_x || 0) * k) + extra.dx;
    const y = ((ph.crop_offset_y || 0) * k) + extra.dy;
    const s = (ph.crop_scale || 1) * extra.s;
    return `translate(${x}px, ${y}px) scale(${s})`;
  },

  apply(track, photos) {
    if (!track) return;
    const size = track.clientWidth || this.REF;
    track.querySelectorAll('.cmd-slide').forEach((slide, i) => {
      const img = slide.querySelector('img');
      if (img && photos[i]) img.style.transform = this.transform(photos[i], size);
    });
  },

  // Enter reposition mode on one slide. onSave(patch) persists { crop_offset_x, crop_offset_y, crop_scale }.
  start(hero, track, slide, photo, onSave) {
    const img = slide.querySelector('img');
    if (!img) return;
    const size = track.clientWidth || this.REF;
    const k = size / this.REF;
    const saved = { x: photo.crop_offset_x || 0, y: photo.crop_offset_y || 0, s: photo.crop_scale || 1 };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const st = { ...saved };
    const pointers = new Map();
    let start = null;

    hero.classList.add('is-cropping');
    track.style.overflowX = 'hidden';
    const bar = document.createElement('div');
    bar.className = 'crop-bar';
    bar.innerHTML = `<span>Drag to reposition · Scroll or pinch to zoom</span>
      <button type="button" class="crop-zoom" data-z="-0.2" aria-label="Zoom out">&minus;</button>
      <button type="button" class="crop-zoom" data-z="0.2" aria-label="Zoom in">+</button>
      <button type="button" class="crop-done">Done</button>`;
    hero.appendChild(bar);

    const render = () => {
      img.style.transform = `translate(${st.x * k}px, ${st.y * k}px) scale(${st.s})`;
    };
    const clampAll = () => {
      st.s = clamp(st.s, 1, 3);
      const max = this.REF * 0.4 * st.s;
      st.x = clamp(st.x, -max, max);
      st.y = clamp(st.y, -max, max);
    };

    const down = (e) => {
      if (e.target.closest('.crop-bar')) return;
      slide.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      start = { x: st.x, y: st.y, s: st.s, pts: [...pointers.values()].map(p => ({ ...p })) };
      e.preventDefault();
    };
    const move = (e) => {
      if (!pointers.has(e.pointerId) || !start) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = [...pointers.values()];
      if (pts.length >= 2 && start.pts.length >= 2) {
        const d0 = Math.hypot(start.pts[0].x - start.pts[1].x, start.pts[0].y - start.pts[1].y) || 1;
        const d1 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        st.s = start.s * (d1 / d0);
      } else if (start.pts.length) {
        st.x = start.x + (pts[0].x - start.pts[0].x) / k;
        st.y = start.y + (pts[0].y - start.pts[0].y) / k;
      }
      clampAll();
      render();
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      start = pointers.size ? { x: st.x, y: st.y, s: st.s, pts: [...pointers.values()].map(p => ({ ...p })) } : null;
    };
    const wheel = (e) => {
      e.preventDefault();
      st.s *= e.deltaY < 0 ? 1.06 : 0.94;
      clampAll();
      render();
    };
    slide.addEventListener('pointerdown', down);
    slide.addEventListener('pointermove', move);
    slide.addEventListener('pointerup', up);
    slide.addEventListener('pointercancel', up);
    slide.addEventListener('wheel', wheel, { passive: false });
    slide.style.touchAction = 'none';
    slide.style.cursor = 'grab';

    bar.querySelectorAll('.crop-zoom').forEach(b => {
      b.onclick = () => { st.s += Number(b.dataset.z); clampAll(); render(); };
    });
    bar.querySelector('.crop-done').onclick = async () => {
      slide.removeEventListener('pointerdown', down);
      slide.removeEventListener('pointermove', move);
      slide.removeEventListener('pointerup', up);
      slide.removeEventListener('pointercancel', up);
      slide.removeEventListener('wheel', wheel);
      slide.style.touchAction = '';
      slide.style.cursor = '';
      track.style.overflowX = '';
      hero.classList.remove('is-cropping');
      bar.remove();
      if (st.x !== saved.x || st.y !== saved.y || st.s !== saved.s) {
        await onSave({ crop_offset_x: Math.round(st.x * 10) / 10, crop_offset_y: Math.round(st.y * 10) / 10, crop_scale: Math.round(st.s * 100) / 100 });
      }
    };
  },
};

window.Crop = Crop;
