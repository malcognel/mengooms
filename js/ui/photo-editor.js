// Trình sửa ảnh dùng chung (2026-12-04): cắt thật (crop), xoay 90°, lật, sáng, tương phản, bão hòa.
// editPhoto(file) mở một sheet và trả về File đã sửa (JPEG). "Use original" hoặc đóng sheet thì trả lại file gốc.
// Cắt thật: ảnh lưu ra là ảnh đã sửa, phần đã cắt bỏ không lấy lại được.
import { openSheet } from './overlay.js?v=e323606318';
import { esc } from '../core/dom.js?v=e323606318';
import { Images } from '../core/images.js?v=e323606318';
import { Store } from '../core/store.js?v=e323606318';

const MAX_EDGE = 2400;   // cạnh dài tối đa của ảnh làm việc (giữ bộ nhớ vừa phải trên điện thoại)
const MIN_CROP = 24;     // cạnh nhỏ nhất của khung cắt, tính bằng px trên màn hình
const RATIOS = [{ id: 'free', label: 'Free', r: 0 }, { id: '1:1', label: '1:1', r: 1 }, { id: '4:3', label: '4:3', r: 4 / 3 }, { id: '3:4', label: '3:4', r: 3 / 4 }];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = url;
  });
}

/** Ảnh gốc đã xoay (rot 0-3 bước 90°) và lật ngang, vẽ vào canvas có cạnh dài tối đa MAX_EDGE. */
function renderBase(img, rot, flip) {
  const k = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const swap = rot % 2 === 1;
  const c = document.createElement('canvas');
  c.width = swap ? h : w; c.height = swap ? w : h;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  if (flip) x.scale(-1, 1); // lật ngang theo hình đang xem (sau khi xoay), nên khai báo trước rotate
  x.rotate((rot * Math.PI) / 2);
  x.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}

/** Áp sáng, tương phản, bão hòa lên canvas (cùng công thức với CSS filter dùng để xem trước, chạy được cả trên Safari). */
function applyAdjust(canvas, { bright, contrast, sat }) {
  if (!bright && !contrast && !sat) return;
  const x = canvas.getContext('2d');
  const d = x.getImageData(0, 0, canvas.width, canvas.height);
  const p = d.data;
  const b = 1 + bright / 100, c = 1 + contrast / 100, s = 1 + sat / 100;
  for (let i = 0; i < p.length; i += 4) {
    let r = clamp(p[i] * b, 0, 255), g = clamp(p[i + 1] * b, 0, 255), bl = clamp(p[i + 2] * b, 0, 255); // kẹp từng bước như CSS filter
    r = clamp((r - 128) * c + 128, 0, 255); g = clamp((g - 128) * c + 128, 0, 255); bl = clamp((bl - 128) * c + 128, 0, 255);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    p[i] = clamp(l + (r - l) * s, 0, 255); p[i + 1] = clamp(l + (g - l) * s, 0, 255); p[i + 2] = clamp(l + (bl - l) * s, 0, 255);
  }
  x.putImageData(d, 0, 0);
}

const cssFilter = ({ bright, contrast, sat }) => `brightness(${1 + bright / 100}) contrast(${1 + contrast / 100}) saturate(${1 + sat / 100})`;

/** Mở trình sửa. Resolve File (đã sửa hoặc gốc). Lỗi đọc ảnh thì trả file gốc. */
export async function editPhoto(file) {
  const url = URL.createObjectURL(file);
  let img;
  try { img = await loadImage(url); } catch { URL.revokeObjectURL(url); return file; }

  const S = { rot: 0, flip: false, bright: 0, contrast: 0, sat: 0, ratio: 'free', base: null, crop: { x: 0, y: 0, w: 0, h: 0 }, W: 0, H: 0 };
  let done = false;
  let resolveFn;
  const result = new Promise((res) => { resolveFn = res; });
  const finish = (v) => { if (done) return; done = true; URL.revokeObjectURL(url); resolveFn(v); };

  const sheetOpts = {
    title: 'Edit Photo', confirmLabel: 'Done', cancelLabel: 'Use original', size: 'large', confirmDiscard: false,
    body: `<div class="pe">
      <div class="pe-stage"><canvas class="pe-canvas"></canvas><div class="pe-crop" hidden>
        <i class="pe-h" data-c="nw"></i><i class="pe-h" data-c="ne"></i><i class="pe-h" data-c="sw"></i><i class="pe-h" data-c="se"></i></div></div>
      <div class="pe-row"><span class="caption">Crop</span><div class="pe-chips">${RATIOS.map((r) => `<button type="button" class="chip" data-ratio="${r.id}">${esc(r.label)}</button>`).join('')}</div></div>
      <div class="pe-row"><span class="caption">Rotate</span><div class="pe-chips">
        <button type="button" class="chip" data-act="rl">Left</button><button type="button" class="chip" data-act="rr">Right</button><button type="button" class="chip" data-act="flip">Flip</button><button type="button" class="chip" data-act="reset">Reset</button></div></div>
      <label class="pe-slider"><span>Brightness</span><input type="range" min="-60" max="60" value="0" data-adj="bright"></label>
      <label class="pe-slider"><span>Contrast</span><input type="range" min="-60" max="60" value="0" data-adj="contrast"></label>
      <label class="pe-slider"><span>Saturation</span><input type="range" min="-100" max="100" value="0" data-adj="sat"></label>
      <div class="caption pe-note">Cropping is permanent: the saved photo keeps only what is inside the frame.</div>
    </div>`,
    onCancel: () => finish(file),
    async onConfirm() {
      try { finish(await exportFile()); } catch { finish(file); }
    },
    onMount(el) {
      const stage = el.querySelector('.pe-stage');
      const canvas = el.querySelector('.pe-canvas');
      const box = el.querySelector('.pe-crop');
      const ctx = canvas.getContext('2d');

      const setRatioUi = () => el.querySelectorAll('[data-ratio]').forEach((b) => b.classList.toggle('active', b.dataset.ratio === S.ratio));
      const ratioVal = () => RATIOS.find((r) => r.id === S.ratio).r;

      /** Khung cắt mặc định: lớn nhất có thể theo tỉ lệ, đặt giữa ảnh. */
      const resetCrop = () => {
        const r = ratioVal();
        let w = S.W, h = S.H;
        if (r) { if (w / h > r) w = h * r; else h = w / r; }
        S.crop = { x: (S.W - w) / 2, y: (S.H - h) / 2, w, h };
        drawCrop();
      };
      const drawCrop = () => {
        const c = S.crop;
        box.hidden = false;
        box.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
      };
      const layout = () => {
        S.base = renderBase(img, S.rot, S.flip);
        const maxW = Math.max(200, Math.min(stage.parentElement.clientWidth || 520, 560));
        const maxH = Math.max(200, Math.round(window.innerHeight * 0.5));
        const k = Math.min(maxW / S.base.width, maxH / S.base.height, 1);
        S.W = Math.round(S.base.width * k); S.H = Math.round(S.base.height * k);
        canvas.width = S.W; canvas.height = S.H;
        ctx.drawImage(S.base, 0, 0, S.W, S.H);
        stage.style.width = `${S.W}px`; stage.style.height = `${S.H}px`;
        resetCrop();
      };
      const refreshFilter = () => { canvas.style.filter = cssFilter(S); };

      // ----- kéo khung cắt -----
      let drag = null;
      box.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        box.setPointerCapture(e.pointerId);
        const h = e.target.dataset?.c;
        const c = S.crop;
        const rect = stage.getBoundingClientRect();
        drag = { h, sx: e.clientX, sy: e.clientY, c: { ...c }, rect };
      });
      box.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const { c, rect } = drag;
        if (!drag.h) { // dời khung
          S.crop = { ...c, x: clamp(c.x + e.clientX - drag.sx, 0, S.W - c.w), y: clamp(c.y + e.clientY - drag.sy, 0, S.H - c.h) };
        } else { // kéo góc; góc đối diện đứng yên
          const ax = drag.h.includes('w') ? c.x + c.w : c.x;
          const ay = drag.h.includes('n') ? c.y + c.h : c.y;
          const px = clamp(e.clientX - rect.left, 0, S.W), py = clamp(e.clientY - rect.top, 0, S.H);
          const sx = px >= ax ? 1 : -1, sy = py >= ay ? 1 : -1;
          let w = Math.abs(px - ax), h = Math.abs(py - ay);
          const r = ratioVal();
          if (r) {
            if (w / Math.max(1, h) > r) w = h * r; else h = w / r;
            const mw = sx > 0 ? S.W - ax : ax, mh = sy > 0 ? S.H - ay : ay;
            const f = Math.min(1, mw / Math.max(1, w), mh / Math.max(1, h));
            w *= f; h *= f;
          }
          w = Math.max(MIN_CROP, w); h = Math.max(r ? MIN_CROP / r : MIN_CROP, h);
          S.crop = { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
          S.crop.x = clamp(S.crop.x, 0, S.W - S.crop.w); S.crop.y = clamp(S.crop.y, 0, S.H - S.crop.h);
        }
        drawCrop();
      });
      const end = () => { drag = null; };
      box.addEventListener('pointerup', end);
      box.addEventListener('pointercancel', end);

      // ----- nút -----
      el.querySelectorAll('[data-ratio]').forEach((b) => { b.onclick = () => { S.ratio = b.dataset.ratio; setRatioUi(); resetCrop(); }; });
      el.querySelectorAll('[data-act]').forEach((b) => {
        b.onclick = () => {
          const a = b.dataset.act;
          if (a === 'rl') S.rot = (S.rot + 3) % 4;
          else if (a === 'rr') S.rot = (S.rot + 1) % 4;
          else if (a === 'flip') S.flip = !S.flip;
          else if (a === 'reset') {
            Object.assign(S, { rot: 0, flip: false, bright: 0, contrast: 0, sat: 0, ratio: 'free' });
            el.querySelectorAll('[data-adj]').forEach((i) => { i.value = 0; });
            setRatioUi(); refreshFilter();
          }
          layout();
        };
      });
      el.querySelectorAll('[data-adj]').forEach((i) => { i.oninput = () => { S[i.dataset.adj] = Number(i.value); refreshFilter(); }; });

      setRatioUi();
      layout();
      refreshFilter();
    },
  };
  try { openSheet(sheetOpts); } catch { finish(file); } // lỗi khi dựng trình sửa: dùng ảnh gốc

  /** Cắt từ ảnh làm việc theo khung (quy từ px màn hình về px ảnh), áp màu, xuất JPEG. */
  async function exportFile() {
    const base = S.base;
    const k = base.width / S.W;
    const c = S.crop;
    const sx = Math.round(c.x * k), sy = Math.round(c.y * k);
    const sw = Math.max(1, Math.min(base.width - sx, Math.round(c.w * k))), sh = Math.max(1, Math.min(base.height - sy, Math.round(c.h * k)));
    const out = document.createElement('canvas');
    out.width = sw; out.height = sh;
    out.getContext('2d').drawImage(base, sx, sy, sw, sh, 0, 0, sw, sh);
    applyAdjust(out, S);
    const blob = await new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode image.'))), 'image/jpeg', 0.92));
    return new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  }

  return result;
}

// ---------- Sửa ảnh đã có (bước 2, 2026-12-04) ----------
// Không ghi đè file cũ: bản nhân đôi của món hoặc collection dùng chung file ảnh. Ảnh đã sửa lưu ra đường dẫn mới
// rồi đổi đường dẫn trên dòng dữ liệu; file cũ giữ nguyên (không xóa file ảnh).

/** Blob của một ảnh đã lưu (đường dẫn kho, data hoặc blob URL). */
async function storedBlob(path) {
  const b = await Images.blob(path).catch(() => null);
  if (b) return b;
  const url = await Images.url(path);
  if (!url) throw new Error('Could not load that photo.');
  return (await fetch(url)).blob();
}

/** Mở trình sửa cho một blob. Trả ảnh mới { full, thumb, preview }, hoặc null khi giữ nguyên. */
async function editBlob(blob) {
  const file = new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' });
  const out = await editPhoto(file);
  if (out === file) return null;
  return Images.fromFile(out, undefined, { edit: false });
}

/** Ảnh đang chờ lưu ({ full, thumb, preview }). Trả ảnh mới hoặc null. */
export async function editPendingImage(image) {
  const nu = await editBlob(image.full || image.thumb);
  if (nu) nu.original = image.original || image; // giữ bản trước khi sửa để "Restore original"
  return nu;
}

/** Ảnh đã lưu theo đường dẫn. Trả ảnh mới (chưa lưu) hoặc null. */
export async function editStoredImage(path) {
  if (!path) return null;
  return editBlob(await storedBlob(path));
}

/**
 * Sửa ảnh của một dòng dữ liệu (bảng `photos` hoặc `collection_items`) và lưu ngay. Trả dòng mới, hoặc null khi giữ nguyên.
 * `kind`: tiền tố đường dẫn kho ('photo' hoặc 'item'). Ảnh có framing (crop_*) thì đưa về mặc định vì ảnh đã đổi khung.
 */
export async function editSavedPhoto(table, row, kind = 'photo') {
  const image = await editStoredImage(row.image_path || row.thumbnail_path);
  if (!image) return null;
  const paths = await Images.save(kind, crypto.randomUUID(), image);
  // Bản gốc (trước lần sửa đầu tiên) ghi lại trên dòng để "Restore original"; sửa tiếp thì giữ bản gốc cũ.
  const keep = hasOriginal(row);
  const next = {
    ...Store.editable(row), image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath,
    original_image_path: keep ? row.original_image_path : row.image_path || null,
    original_thumbnail_path: keep ? row.original_thumbnail_path : row.thumbnail_path || null,
  };
  if (table === 'photos') Object.assign(next, { crop_offset_x: 0, crop_offset_y: 0, crop_scale: 1 });
  await Store.save(table, next);
  return next;
}

/** Dòng ảnh đã được sửa và còn giữ bản gốc. */
export function hasOriginal(row) {
  return !!(row && (row.original_image_path || row.original_thumbnail_path));
}

/** Đưa ảnh của dòng về bản gốc (file gốc vẫn còn trong kho) và lưu ngay. Trả dòng mới. */
export async function restoreSavedPhoto(table, row) {
  if (!hasOriginal(row)) return null;
  const next = {
    ...Store.editable(row), image_path: row.original_image_path || null, thumbnail_path: row.original_thumbnail_path || row.original_image_path,
    original_image_path: null, original_thumbnail_path: null,
  };
  if (table === 'photos') Object.assign(next, { crop_offset_x: 0, crop_offset_y: 0, crop_scale: 1 });
  await Store.save(table, next);
  return next;
}
