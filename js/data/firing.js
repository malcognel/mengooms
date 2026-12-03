// Phân loại đất theo nhiệt độ nung: High fire / Low fire.
// Điểm chung của hai nhóm trong catalog SIO-2 (đọc ngày 2026-12-03): cả hai ghi "Firing range" bằng ºC (kèm cone).
//   Low fire: "firing range from 980ºC to 1.100ºC" (sio-2.com/gb/content/17-low-fire-clays-sio-2).
//   High fire: ví dụ PRAI "Firing range: 1240-1300 ºC / Cone 6-11" (sio-2.com, mục High fire ceramic clays).
// Bảng cone Orton (PDF "New Cone Chart C and F" trên ortonceramic.com/pyrometric-cones) chia: cone 010–3 cho earthenware,
//   cone 4–12 cho porcelain, china, stoneware. Cone 3 = 1152 ºC, cone 4 = 1162 ºC.
// Quy tắc: lấy nhiệt độ cao nhất đọc được từ FIRING RANGE (số liệu nhà cung cấp); range không có số thì dùng PRIMARY CONE
//   (form New Clay luôn đặt sẵn Cone 6, nên cone không được đè lên range). ≤ 1155 ºC (tới cone 3) là Low fire, cao hơn là High fire.
// Không có số nào thì đoán theo CLAY TYPE; vẫn không biết thì để trống.

/** Orton, Self Supporting Cones (Regular – SSB), tăng 60 ºC/giờ ở 100 ºC cuối (ºC). Chép từ bảng Orton nói trên. */
const ORTON = {
  '022': 586, '021': 600, '020': 626, '019': 678, '018': 715, '017': 738, '016': 772, '015': 791,
  '014': 807, '013': 837, '012': 861, '011': 875, '010': 903, '09': 920, '08': 942, '07': 976,
  '06': 998, '05': 1031, '04': 1063, '03': 1086, '02': 1102, '01': 1119,
  '1': 1137, '2': 1142, '3': 1152, '4': 1162, '5': 1186, '6': 1222,
  '7': 1239, '8': 1249, '9': 1260, '10': 1285, '11': 1294, '12': 1306,
};

export const LOW_FIRE_MAX = 1155;

const TYPE_GUESS = { Earthenware: 'low', Terracotta: 'low', Stoneware: 'high', Porcelain: 'high', 'Mid-Fire': 'high' };

function coneTemp(code) {
  const k = code.startsWith('0') ? code.replace(/^0+(?=\d{2,})/, '0') : String(parseInt(code, 10));
  return ORTON[k] ?? ORTON[code] ?? null;
}

/** Mọi nhiệt độ (ºC) đọc được trong một chuỗi: số ºC/ºF và cone. */
function temps(text) {
  const out = [];
  const s = String(text || '');
  // ºF: đổi sang ºC.
  for (const m of s.matchAll(/(\d[\d.,]{2,5})\s*[º°]\s*F\b/gi)) {
    const f = parseFloat(m[1].replace(/[.,](?=\d{3}\b)/g, ''));
    if (f >= 900 && f <= 2600) out.push(Math.round((f - 32) * 5 / 9));
  }
  const noF = s.replace(/(\d[\d.,]{2,5})\s*[º°]\s*F\b/gi, ' ');
  // Cone: "Cone 6", "Cone 6-11", "cone 06/04", "^6".
  for (const m of noF.matchAll(/(?:cone|\^)\s*(\d{1,3})(?:\s*[-–\/]\s*(\d{1,3}))?/gi)) {
    [m[1], m[2]].filter(Boolean).forEach((c) => { const t = coneTemp(c); if (t) out.push(t); });
  }
  const noCone = noF.replace(/(?:cone|\^)\s*\d{1,3}(?:\s*[-–\/]\s*\d{1,3})?/gi, ' ');
  // Số ºC (có thể viết 1.100 hoặc 1,100): giữ 500–1400.
  for (const m of noCone.matchAll(/\d{1,2}[.,]\d{3}(?!\d)|\d{3,4}/g)) {
    const n = parseInt(m[0].replace(/[.,]/g, ''), 10);
    if (n >= 500 && n <= 1400) out.push(n);
  }
  return out;
}

export const Firing = {
  /** Nhiệt độ nung cao nhất (ºC) của đất, hoặc null nếu không đọc được. */
  maxTemp(clay) {
    const t = temps(clay?.firing_range);
    if (t.length) return Math.max(...t);
    const c = temps(clay?.cone_temp);
    return c.length ? Math.max(...c) : null;
  },
  /** 'high' | 'low' | '' */
  klass(clay) {
    const t = this.maxTemp(clay);
    if (t != null) return t <= LOW_FIRE_MAX ? 'low' : 'high';
    return TYPE_GUESS[clay?.clay_type] || '';
  },
  label(k) { return k === 'high' ? 'High fire' : k === 'low' ? 'Low fire' : 'Unclassified'; },
};
