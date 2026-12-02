// Gọi máy chủ trung gian AI (server/ai-proxy.mjs). Đây là chỗ DUY NHẤT app gọi ra ngoài.
// Chỉ chạy khi người dùng bấm nút trong sheet "Fill with AI". Khóa OpenAI nằm ở máy chủ, không ở app.
import { Images } from './images.js';

const KEY = 'mengooms_ai'; // riêng, không đồng bộ lên tài khoản như Prefs
const DEFAULT_URL = 'http://localhost:8787';
const AI_EDGE = 1280;

export const AiConfig = {
  get() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { url: (v.url || DEFAULT_URL).replace(/\/+$/, ''), token: v.token || '' };
    } catch { return { url: DEFAULT_URL, token: '' }; }
  },
  set(patch) {
    const next = { ...this.get(), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  },
};

function headers() {
  const { token } = AiConfig.get();
  return { 'Content-Type': 'application/json', ...(token ? { 'x-ai-token': token } : {}) };
}

async function call(path, init) {
  const { url } = AiConfig.get();
  let r;
  try {
    r = await fetch(`${url}${path}`, { ...init, headers: headers() });
  } catch {
    throw new Error(`Could not reach the AI server at ${url}. Is it running?`);
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `The AI server answered ${r.status}.`);
  return data;
}

/** Kiểm tra máy chủ có chạy và có khóa chưa. */
export const aiHealth = () => call('/health', { method: 'GET' });

/** kind: 'clay' | 'glaze' | 'tile'. Trả về object các trường (đã có thể null). */
export async function aiExtract(kind, { url = '', image = '', note = '' } = {}) {
  const data = await call('/extract', { method: 'POST', body: JSON.stringify({ kind, url, image, note }) });
  const fields = data.fields || {};
  if (typeof data.image === 'string' && data.image.startsWith('data:image/')) fields.__image = data.image; // ảnh lấy từ trang của link
  return fields;
}

/** Data URL → File, để dùng chung đường lưu ảnh với ảnh cậu tự chọn. */
export async function dataUrlToFile(dataUrl, name = 'from-link') {
  const blob = await (await fetch(dataUrl)).blob();
  const ext = (blob.type.split('/')[1] || 'jpeg').replace('jpeg', 'jpg');
  return new File([blob], `${name}.${ext}`, { type: blob.type });
}

/** File ảnh → data URL JPEG thu nhỏ, để gửi đi nhẹ. */
export async function fileToDataUrl(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = await Images.loadImage(src);
    const blob = await Images.toJpeg(img, AI_EDGE, 0.8);
    return await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(new Error('Could not read that image.'));
      fr.readAsDataURL(blob);
    });
  } finally { URL.revokeObjectURL(src); }
}

// ---------- chuẩn hóa kết quả theo danh sách của app ----------
/** Trả về giá trị trong `list` khớp không phân biệt hoa thường, hoặc ''. */
export function oneOf(value, list) {
  const v = String(value ?? '').trim().toLowerCase();
  return v ? list.find((x) => x.toLowerCase() === v) || '' : '';
}
export const text = (v) => (typeof v === 'string' ? v.trim() : '');
