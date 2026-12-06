// Chip nguyên liệu có ảnh nhỏ (đất, men) để dễ phân biệt trên thẻ. Gọi Images.hydrate(root) sau khi chèn.
import { esc } from '../core/dom.js?v=765953df5a';
import { Images } from '../core/images.js?v=765953df5a';
import { icon } from './icons.js?v=765953df5a';
import { glazeThumbs } from '../data/derive.js?v=765953df5a';

/** kind: 'clay' | 'glaze' | 'plain'. path: đường dẫn ảnh nhỏ (có thể rỗng, khi đó hiện icon). */
export function matChip(label, path, kind = 'plain') {
  if (kind === 'plain') return `<span class="badge">${esc(label)}</span>`;
  const ph = icon(kind === 'clay' ? 'shapes' : 'flask', 12);
  return `<span class="badge badge--mat"><span class="mat-thumb">${ph}${Images.tag(path)}</span><span class="mat-label">${esc(label)}</span></span>`;
}

/** Ảnh nhỏ vuông của đất hoặc men cho một hàng (lg = 40px). Gọi Images.hydrate sau khi chèn. */
export const matThumb = (path, kind = 'glaze', lg = true) => `<span class="mat-thumb ${lg ? 'mat-thumb--lg' : ''}">${icon(kind === 'clay' ? 'shapes' : 'flask', lg ? 18 : 12)}${Images.tag(path || '')}</span>`;

/** Ô ảnh nhỏ của men điền sau (không cần chờ đọc ảnh khi vẽ). Dùng cùng fillGlazeThumbs(root, glazes). */
export const glazeThumbSlot = (g, lg = true) => `<span class="mat-thumb ${lg ? 'mat-thumb--lg' : ''}" data-gthumb="${esc(g?.id || '')}">${icon('flask', lg ? 18 : 12)}</span>`;

/** Điền ảnh vào các ô data-gthumb trong root, lấy theo id men trong danh sách glazes. */
export async function fillGlazeThumbs(root, glazes) {
  const slots = [...root.querySelectorAll('[data-gthumb]')].filter((s) => s.dataset.gthumb);
  if (!slots.length) return;
  const ids = new Set(slots.map((s) => s.dataset.gthumb));
  const now = Date.now();
  const missing = (glazes || []).filter((g) => g && ids.has(g.id) && !(thumbCache.get(g.id) && now - thumbCache.get(g.id).t < 30000));
  if (missing.length) {
    const got = await glazeThumbs(missing).catch(() => ({}));
    for (const g of missing) thumbCache.set(g.id, { path: got[g.id] || '', t: Date.now() });
  }
  for (const s of slots) {
    const p = thumbCache.get(s.dataset.gthumb)?.path;
    if (!p || !s.isConnected || s.querySelector('img')) continue;
    s.insertAdjacentHTML('beforeend', Images.tag(p));
    Images.hydrate(s);
  }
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
