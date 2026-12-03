// Gọi máy chủ trung gian AI. Mặc định là Cloudflare Worker (server/drive-token-worker.js), dùng được cả trên điện thoại;
// máy chủ cục bộ server/ai-proxy.mjs vẫn dùng được nếu cậu nhập địa chỉ của nó trong Settings.
// Chỉ chạy khi người dùng bấm nút trong sheet "Fill with AI". Khóa AI nằm ở máy chủ, không ở app.
import { Images } from './images.js?v=6e883f5dc8';

const KEY = 'mengooms_ai'; // riêng, không đồng bộ lên tài khoản như Prefs
const DEFAULT_URL = 'https://mengooms-token.lmlengvn.workers.dev';
const SYNC_KEY = 'pp_gsync'; // khóa thiết bị tạo khi nối Google Drive (xem drive-sync.js)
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
  const { url, token } = AiConfig.get();
  const out = { 'Content-Type': 'application/json' };
  if (url === DEFAULT_URL) { // Worker: chỉ thiết bị đã nối Google Drive mới được dùng
    let key = '';
    try { key = localStorage.getItem(SYNC_KEY) || ''; } catch { /* private mode */ }
    if (key) out.Authorization = `Bearer ${key}`;
  } else if (token) out['x-ai-token'] = token;
  return out;
}

async function call(path, init) {
  const { url } = AiConfig.get();
  let r;
  try {
    r = await fetch(`${url}${path}`, { ...init, headers: headers() });
  } catch {
    throw new Error(url === DEFAULT_URL ? 'Could not reach the AI service. Check your internet connection.' : `Could not reach the AI server at ${url}. Is it running?`);
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `The AI server answered ${r.status}.`);
  return data;
}

/** Kiểm tra máy chủ có chạy và có khóa chưa. */
export const aiHealth = () => call('/health', { method: 'GET' });

/** kind: 'clay' | 'glaze' | 'tile'. Trả về object các trường (đã có thể null). */
export async function aiExtract(kind, { url = '', image = '', note = '', query = '' } = {}) {
  const data = await call('/extract', { method: 'POST', body: JSON.stringify({ kind, url, image, note, query }) });
  const fields = data.fields || {};
  if (typeof data.source === 'string') fields.__source = data.source; // trang đã đọc (khi tìm bằng từ khóa)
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
