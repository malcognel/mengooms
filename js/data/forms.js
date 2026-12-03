// Danh sách dạng FORM gốm cho dropdown, và nhóm hình dáng dùng để tính diện tích tráng men.
// Nguồn: tài liệu của chủ dự án "Các dạng FORM gốm ra để cho vào list dropdown và sửa lại công thức tính cost men" (2026-12-03).
// Nhóm hình dáng (shape) và công thức diện tích nằm ở js/data/glaze-usage.js (bản 2, 2026-12-03, theo quy tắc của chủ dự án):
//   cup     cốc, ly: ngoài + trong + miệng
//   bowl    bát, tô: như cup × 0,85
//   vase    bình, hũ, bình rót: ngoài + nửa trong + miệng
//   teapot  ấm: như vase × 1,25
//   planter chậu: ngoài + 3 cm trong miệng + miệng
//   flat    đĩa, khay, nắp: mặt trên + vành
//   tile    gạch, thẻ thử: dài × rộng
//   sculpt  tượng, thìa: hình hộp bao × 0,65
// handle: món có quai, cộng diện tích quai (60 cm² hoặc theo kích thước quai). vi: tên tiếng Việt, hiện dưới tên và dùng để tìm.
// Nhóm cũ (bản 1) đổi khi đọc: open → cup, narrow → vase.
// Danh sách sửa được ở Settings > Forms (2026-12-03): bản đã sửa lưu trong Prefs 'formList' theo tài khoản; chưa sửa thì dùng DEFAULT_FORM_GROUPS.
import { Prefs } from '../core/prefs.js?v=67bb44d074';

const DEFAULT_FORM_GROUPS = [
  { title: 'Drinkware', items: [
    { name: 'Mug', vi: 'Cốc có quai', shape: 'cup', handle: true },
    { name: 'Cup / Tumbler', vi: 'Ly không quai', shape: 'cup' },
    { name: 'Teacup / Espresso Cup', vi: 'Chén trà / Cà phê nhỏ', shape: 'cup', handle: true },
    { name: 'Goblet / Wine Cup', vi: 'Ly chân cao', shape: 'cup' },
    { name: 'Pitcher / Carafe', vi: 'Bình rót nước / Sữa', shape: 'vase' },
    { name: 'Teapot', vi: 'Ấm trà', shape: 'teapot' },
  ] },
  { title: 'Tableware — Flat', items: [
    { name: 'Plate (Dinner / Salad)', vi: 'Đĩa phẳng', shape: 'flat' },
    { name: 'Platter / Tray', vi: 'Đĩa bầu dục / Khay', shape: 'flat' },
    { name: 'Saucer', vi: 'Đĩa lót tách', shape: 'flat' },
    { name: 'Shallow Bowl / Pasta Bowl', vi: 'Tô nông / Đĩa sâu lòng', shape: 'bowl' },
  ] },
  { title: 'Tableware — Hollow', items: [
    { name: 'Bowl (Rice / Soup)', vi: 'Bát cơm / Bát canh', shape: 'bowl' },
    { name: 'Ramen / Noodle Bowl', vi: 'Tô lớn', shape: 'bowl' },
    { name: 'Serving Bowl', vi: 'Tô chiết yêu / Tô trộn lớn', shape: 'bowl' },
    { name: 'Ramekin / Dip Dish', vi: 'Chén chấm / Khuôn nướng nhỏ', shape: 'bowl' },
  ] },
  { title: 'Vases & Containers', items: [
    { name: 'Cylinder Vase', vi: 'Bình trụ đứng', shape: 'vase' },
    { name: 'Bud Vase', vi: 'Bình cắm 1 cành / Cổ hẹp', shape: 'vase' },
    { name: 'Bottle / Amphora', vi: 'Bình dáng chai / Cổ thắt', shape: 'vase' },
    { name: 'Jar / Canister', vi: 'Hũ có nắp', shape: 'vase' },
    { name: 'Planter / Pot', vi: 'Chậu cây', shape: 'planter' },
  ] },
  { title: 'Specialty & Test', items: [
    { name: 'Tile / Test Tile', vi: 'Gạch phẳng / Thẻ thử men', shape: 'tile' },
    { name: 'Spoon / Utensil', vi: 'Thìa / Muôi / Gác đũa', shape: 'sculpt' },
    { name: 'Sculpture / Figurine', vi: 'Tượng / Đồ trang trí', shape: 'sculpt' },
    { name: 'Lid / Knob', vi: 'Nắp rời', shape: 'flat' },
    { name: 'Custom Form', vi: 'Tự nhập diện tích', shape: 'custom' },
  ] },
];

const KEY = 'formList';
export const SHAPES = ['cup', 'bowl', 'vase', 'teapot', 'planter', 'flat', 'tile', 'sculpt', 'custom'];
const OLD_SHAPES = { open: 'cup', narrow: 'vase' };
const DEFAULT_BY_NAME = new Map(DEFAULT_FORM_GROUPS.flatMap((g) => g.items).map((f) => [f.name.toLowerCase(), f]));
/** Form đã lưu ở bản 1 (nhóm open/narrow): form trùng tên mặc định lấy nhóm và quai mới; form tự thêm đổi theo OLD_SHAPES. */
function normalize(f) {
  const name = String(f.name), vi = f.vi || '';
  if (SHAPES.includes(f.shape)) return { name, vi, shape: f.shape, handle: !!f.handle };
  const def = DEFAULT_BY_NAME.get(name.toLowerCase());
  if (def) return { name, vi, shape: def.shape, handle: !!def.handle };
  return { name, vi, shape: OLD_SHAPES[f.shape] || 'cup', handle: !!f.handle };
}

/** Danh sách đang dùng: bản người dùng đã sửa, hoặc mặc định. */
export function formGroups() {
  const saved = Prefs.get(KEY);
  if (!Array.isArray(saved) || !saved.length) return DEFAULT_FORM_GROUPS;
  return saved
    .map((g) => ({ title: String(g.title || 'Other'), items: (g.items || []).filter((f) => f?.name).map(normalize) }))
    .filter((g) => g.items.length);
}

export const Forms = {
  isCustomized: () => Array.isArray(Prefs.get(KEY)) && Prefs.get(KEY).length > 0,
  save: (groups) => Prefs.set({ [KEY]: groups.filter((g) => g.items.length) }),
  reset: () => Prefs.set({ [KEY]: null }),
};

export const SHAPE_LABELS = {
  cup: 'Cup: outside + inside + rim',
  bowl: 'Bowl: cup × 0.85 (curved)',
  vase: 'Vase: outside + half inside + rim',
  teapot: 'Teapot: vase × 1.25 (lid, spout)',
  planter: 'Planter: outside + 3 cm inside + rim',
  flat: 'Flatware: top + rim',
  tile: 'Tile: length × width',
  sculpt: 'Sculptural: box × 0.65',
  custom: 'Custom form',
};

/** Thông tin form theo tên (không phân biệt hoa thường), hoặc null với tên tự gõ trước đây. */
export function formInfo(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  for (const g of formGroups()) for (const f of g.items) if (f.name.toLowerCase() === key) return f;
  return null;
}
