// Chip nguyên liệu có ảnh nhỏ (đất, men) để dễ phân biệt trên thẻ. Gọi Images.hydrate(root) sau khi chèn.
import { esc } from '../core/dom.js?v=243e96e183';
import { Images } from '../core/images.js?v=243e96e183';
import { icon } from './icons.js?v=243e96e183';

/** kind: 'clay' | 'glaze' | 'plain'. path: đường dẫn ảnh nhỏ (có thể rỗng, khi đó hiện icon). */
export function matChip(label, path, kind = 'plain') {
  if (kind === 'plain') return `<span class="badge">${esc(label)}</span>`;
  const ph = icon(kind === 'clay' ? 'shapes' : 'flask', 12);
  return `<span class="badge badge--mat"><span class="mat-thumb">${ph}${Images.tag(path)}</span><span class="mat-label">${esc(label)}</span></span>`;
}
