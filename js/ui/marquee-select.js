// Kéo khung chọn nhiều thẻ (2026-12-06), như Google Drive: bấm giữ chuột trên vùng trống hoặc trên thẻ rồi kéo.
// Giữ Ctrl, Cmd hoặc Shift để đảo thêm vào lựa chọn đang có. Cảm ứng không kéo khung (để cuộn trang): nhấn giữ một thẻ ~0,45 giây để chọn thẻ đó (rung nhẹ),
// rồi bấm các thẻ khác để thêm/bỏ.
// Trong lúc kéo chỉ đổi class is-selected và nút tick (.pj-check) trên thẻ; khi thả chuột mới gọi onCommit(Set id) để trang tự cập nhật trạng thái.

const THRESHOLD = 6;   // px phải kéo xa hơn mới tính là kéo khung (dưới ngưỡng vẫn là bấm thường)
const HOLD = 450;      // ms nhấn giữ trên cảm ứng để chọn thẻ
const SLOP = 10;       // px ngón tay được xê dịch mà vẫn tính là nhấn giữ
const EDGE = 48;       // px sát mép vùng cuộn thì tự cuộn
const SKIP = 'button, a, input, select, textarea, label, [contenteditable="true"], [data-more], [data-next]';

/** Đổi viền chọn và nút tick (.pj-check) của một thẻ. */
function mark(card, on) {
  card.classList.toggle('is-selected', on);
  card.querySelector('.pj-check')?.classList.toggle('is-on', on);
}

// Chặn contextmenu/click đến lần pointerdown kế tiếp. Để ở cấp module vì trang vẽ lại danh sách thì bindMarquee chạy lại và gỡ bộ cũ, nhưng click sau nhấn giữ vẫn đến.
let guardOff = null;
const guard = (types) => {
  guardOff?.();
  const eat = (c) => { c.stopPropagation(); c.preventDefault(); };
  const off = () => { types.forEach((t) => window.removeEventListener(t, eat, true)); window.removeEventListener('pointerdown', off, true); if (guardOff === off) guardOff = null; };
  types.forEach((t) => window.addEventListener(t, eat, true));
  window.addEventListener('pointerdown', off, { capture: true, once: true });
  guardOff = off;
};
const holdOff = () => { if (hold) { clearTimeout(hold.t); window.removeEventListener('pointermove', hold.mv); window.removeEventListener('pointerup', holdOff); window.removeEventListener('pointercancel', holdOff); hold = null; } };

const noDrag = (e) => e.preventDefault();

function scrollerOf(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null; // cuộn cả trang
}

/**
 * @param {HTMLElement} box vùng chứa các thẻ. Bộ nghe gắn ở cả trang chứa box (`#view-...`) để bắt đầu kéo được từ lề trống; gọi lại thì bộ nghe cũ bị gỡ
 * @param {{cardSel:string, idOf:(card:HTMLElement)=>string, canSelect?:(card:HTMLElement)=>boolean, getSelected:()=>Iterable<string>, onCommit:(ids:Set<string>)=>void}} o
 * @returns {() => void} hàm hủy (gỡ bộ nghe, dừng lần kéo đang dở)
 */
export function bindMarquee(box, { cardSel, idOf, canSelect = () => true, getSelected, onCommit }) {
  const area = box.closest('main') || box.closest('[id^="view-"]') || box; // lề trang nằm ngoài #view-..., trong <main>
  area._marqueeOff?.();
  area.addEventListener('dragstart', noDrag); // ảnh trên thẻ không kéo như ảnh rời
  let abort = null;

  // Nhấn giữ trên cảm ứng: chọn thẻ (dùng chung onCommit với kéo khung).
  let hold = null;
  // Sau nhấn giữ hoặc kéo khung, trình duyệt còn bắn contextmenu/click: chặn đến lần pointerdown kế tiếp (không dùng hẹn giờ, vì thả muộn thì click đến muộn).
  const holdDown = (e) => {
    holdOff();
    const card = e.target.closest(cardSel);
    if (!card || !box.contains(card) || !box.isConnected || !box.offsetParent || !canSelect(card)) return;
    if (e.target.closest(SKIP)) return;
    guard(['contextmenu']); // Android bắn contextmenu quanh 400-500 ms, có thể trước hẹn giờ: chặn ngay từ lúc chạm
    const sx = e.clientX, sy = e.clientY;
    const mv = (ev) => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > SLOP) holdOff(); };
    const t = setTimeout(() => {
      holdOff();
      const ids = new Set(getSelected());
      ids.add(idOf(card));
      navigator.vibrate?.(15);
      guard(['contextmenu', 'click']);
      onCommit(ids);
    }, HOLD);
    hold = { t, mv };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', holdOff);
    window.addEventListener('pointercancel', holdOff);
  };

  const down = (e) => {
    if (e.pointerType === 'touch') { holdDown(e); return; }
    if (e.button !== 0 || e.target.closest(SKIP) || !box.isConnected || !box.offsetParent) return; // trang đang ẩn thì thôi
    abort?.(); // lần kéo trước còn dở (mất pointerup) thì dừng hẳn
    const sc = scrollerOf(box);
    const top0 = sc ? sc.scrollTop : window.scrollY;
    const left0 = sc ? sc.scrollLeft : window.scrollX;
    const sx = e.clientX, sy = e.clientY;
    const additive = e.ctrlKey || e.metaKey || e.shiftKey;
    const prev = new Set(getSelected()); // để trả lại nếu bị hủy
    const base = additive ? new Set(prev) : new Set();
    let cx = sx, cy = sy, active = false, dirty = false, raf = 0, ids = base, band = null;

    const compute = () => {
      dirty = false;
      const dy = (sc ? sc.scrollTop : window.scrollY) - top0;
      const dx = (sc ? sc.scrollLeft : window.scrollX) - left0;
      const ax = sx - dx, ay = sy - dy; // điểm bắt đầu theo màn hình hiện tại (trang đã cuộn)
      const r = { l: Math.min(ax, cx), t: Math.min(ay, cy), r: Math.max(ax, cx), b: Math.max(ay, cy) };
      band.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.r - r.l}px;height:${r.b - r.t}px`;
      const hit = new Set();
      const cards = box.querySelectorAll(cardSel);
      cards.forEach((c) => {
        if (!canSelect(c)) return;
        const b = c.getBoundingClientRect();
        if (b.right >= r.l && b.left <= r.r && b.bottom >= r.t && b.top <= r.b) hit.add(idOf(c)); // khung kéo dài theo nội dung, kể cả phần đã cuộn khỏi màn hình
      });
      ids = new Set(base);
      hit.forEach((id) => { if (additive && base.has(id)) ids.delete(id); else ids.add(id); });
      cards.forEach((c) => mark(c, ids.has(idOf(c))));
    };

    const tick = () => { // một lần mỗi khung hình: tự cuộn khi kéo sát mép, rồi vẽ lại nếu có đổi
      if (!active) return;
      const view = sc ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      let v = 0;
      if (cy < view.top + EDGE) v = -Math.ceil((view.top + EDGE - cy) / 4);
      else if (cy > view.bottom - EDGE) v = Math.ceil((cy - (view.bottom - EDGE)) / 4);
      if (v) { if (sc) sc.scrollTop += v; else window.scrollBy(0, v); dirty = true; }
      if (dirty) compute();
      raf = requestAnimationFrame(tick);
    };

    const move = (ev) => {
      if (!(ev.buttons & 1)) { end({ type: 'pointerup' }); return; } // nút chuột đã nhả mà không nhận pointerup (thả ngoài cửa sổ)
      cx = ev.clientX; cy = ev.clientY;
      if (!active) {
        if (Math.hypot(cx - sx, cy - sy) < THRESHOLD) return;
        active = true;
        band = document.createElement('div');
        band.className = 'marquee-band';
        document.body.append(band);
        document.body.classList.add('is-marquee');
        getSelection()?.removeAllRanges();
        compute();
        raf = requestAnimationFrame(tick);
        return;
      }
      dirty = true;
    };

    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey, true);
      cancelAnimationFrame(raf);
      abort = null;
    };
    const onBlur = () => end({ type: 'pointercancel' });
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); end({ type: 'pointercancel' }); } }; // Esc hủy lần kéo

    function end(ev) {
      stop();
      if (!active) return;
      band?.remove();
      document.body.classList.remove('is-marquee');
      guard(['click']); // thả chuột xong trình duyệt bắn thêm một click: bỏ nó
      if (ev.type === 'pointercancel' || !box.isConnected) {
        if (box.isConnected) box.querySelectorAll(cardSel).forEach((c) => mark(c, prev.has(idOf(c))));
        return;
      }
      onCommit(ids);
    }
    abort = () => end({ type: 'pointercancel' });

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey, true);
  };

  area.addEventListener('pointerdown', down);
  const destroy = () => { holdOff(); abort?.(); area.removeEventListener('pointerdown', down); area.removeEventListener('dragstart', noDrag); area._marqueeOff = null; };
  area._marqueeOff = destroy;
  return destroy;
}
