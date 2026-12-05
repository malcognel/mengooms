// Chip nguyên liệu có ảnh nhỏ (đất, men) để dễ phân biệt trên thẻ. Gọi Images.hydrate(root) sau khi chèn.
import { esc } from '../core/dom.js?v=32b9c4f377';
import { Images } from '../core/images.js?v=32b9c4f377';
import { icon } from './icons.js?v=32b9c4f377';
import { glazeThumbs } from '../data/derive.js?v=32b9c4f377';

/** kind: 'clay' | 'glaze' | 'plain'. path: đường dẫn ảnh nhỏ (có thể rỗng, khi đó hiện icon). */
export function matChip(label, path, kind = 'plain') {
  if (kind === 'plain') return `<span class="badge">${esc(label)}</span>`;
  const ph = icon(kind === 'clay' ? 'shapes' : 'flask', 12);
  return `<span class="badge badge--mat"><span class="mat-thumb">${ph}${Images.tag(path)}</span><span class="mat-label">${esc(label)}</span></span>`;
}

const thumbCache = new Map(); // id men -> { path, t }; nhớ 30 giây để vẽ lại sheet không nháy và không đọc lại DB

/** Chèn ảnh nhỏ của men đang chọn vào đầu nút chọn men (ô "Glaze" trong sheet Add/Edit Glaze). */
export async function glazePickerThumb(btn, glaze) {
  if (!btn || !glaze) return;
  const put = (path) => {
    if (!btn.isConnected || btn.querySelector('.mat-thumb')) return;
    const s = document.createElement('span');
    s.className = 'mat-thumb';
    s.innerHTML = `${icon('flask', 12)}${Images.tag(path)}`;
    btn.prepend(s);
    Images.hydrate(s);
  };
  const hit = thumbCache.get(glaze.id);
  if (hit && Date.now() - hit.t < 30000) { put(hit.path); return; }
  const th = await glazeThumbs([glaze]).catch(() => ({}));
  const path = th[glaze.id] || '';
  thumbCache.set(glaze.id, { path, t: Date.now() });
  put(path);
}
