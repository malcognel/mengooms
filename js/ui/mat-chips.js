// Chip nguyên liệu có ảnh nhỏ (đất, men) để dễ phân biệt trên thẻ. Gọi Images.hydrate(root) sau khi chèn.
import { esc } from '../core/dom.js?v=c26e1db04f';
import { Images } from '../core/images.js?v=c26e1db04f';
import { icon } from './icons.js?v=c26e1db04f';

/** kind: 'clay' | 'glaze' | 'plain'. path: đường dẫn ảnh nhỏ (có thể rỗng, khi đó hiện icon). */
export function matChip(label, path, kind = 'plain') {
  if (kind === 'plain') return `<span class="badge">${esc(label)}</span>`;
  const ph = icon(kind === 'clay' ? 'shapes' : 'flask', 12);
  return `<span class="badge badge--mat"><span class="mat-thumb">${ph}${Images.tag(path)}</span><span class="mat-label">${esc(label)}</span></span>`;
}
