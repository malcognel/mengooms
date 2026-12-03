// Danh sách dạng FORM gốm cho dropdown, và nhóm hình dáng dùng để tính diện tích tráng men.
// Nguồn: tài liệu của chủ dự án "Các dạng FORM gốm ra để cho vào list dropdown và sửa lại công thức tính cost men" (2026-12-03).
// Nhóm hình dáng (shape) và công thức diện tích nằm ở js/data/glaze-usage.js:
//   open   Open Hollow (cốc, bát, tô, chậu): trong + ngoài
//   narrow Narrow-Neck Hollow (bình cổ hẹp, ấm): ngoài đủ, trong chỉ láng mỏng
//   flat   Flatware (đĩa, khay): mặt trên + vành mép
//   tile   Tile / Test Tile: như flat nhưng hình chữ nhật (dài × rộng)
//   sculpt Sculptural (tượng): hình bao tương đương, men đọng rãnh
// handle: món có quai, diện tích × 1,1. vi: tên tiếng Việt trong tài liệu, hiện dưới tên và dùng để tìm.
// Phân Shallow Bowl, Cylinder Vase, Jar, Pitcher, Spoon, Lid vào nhóm là tớ chọn theo hình dáng; tài liệu không ghi rõ.
// Danh sách sửa được ở Settings > Forms (2026-12-03): bản đã sửa lưu trong Prefs 'formList' theo tài khoản; chưa sửa thì dùng DEFAULT_FORM_GROUPS.
import { Prefs } from '../core/prefs.js';

export const DEFAULT_FORM_GROUPS = [
  { title: 'Drinkware', items: [
    { name: 'Mug', vi: 'Cốc có quai', shape: 'open', handle: true },
    { name: 'Cup / Tumbler', vi: 'Ly không quai', shape: 'open' },
    { name: 'Teacup / Espresso Cup', vi: 'Chén trà / Cà phê nhỏ', shape: 'open', handle: true },
    { name: 'Goblet / Wine Cup', vi: 'Ly chân cao', shape: 'open' },
    { name: 'Pitcher / Carafe', vi: 'Bình rót nước / Sữa', shape: 'narrow', handle: true },
    { name: 'Teapot', vi: 'Ấm trà', shape: 'narrow', handle: true },
  ] },
  { title: 'Tableware — Flat', items: [
    { name: 'Plate (Dinner / Salad)', vi: 'Đĩa phẳng', shape: 'flat' },
    { name: 'Platter / Tray', vi: 'Đĩa bầu dục / Khay', shape: 'flat' },
    { name: 'Saucer', vi: 'Đĩa lót tách', shape: 'flat' },
    { name: 'Shallow Bowl / Pasta Bowl', vi: 'Tô nông / Đĩa sâu lòng', shape: 'flat' },
  ] },
  { title: 'Tableware — Hollow', items: [
    { name: 'Bowl (Rice / Soup)', vi: 'Bát cơm / Bát canh', shape: 'open' },
    { name: 'Ramen / Noodle Bowl', vi: 'Tô lớn', shape: 'open' },
    { name: 'Serving Bowl', vi: 'Tô chiết yêu / Tô trộn lớn', shape: 'open' },
    { name: 'Ramekin / Dip Dish', vi: 'Chén chấm / Khuôn nướng nhỏ', shape: 'open' },
  ] },
  { title: 'Vases & Containers', items: [
    { name: 'Cylinder Vase', vi: 'Bình trụ đứng', shape: 'open' },
    { name: 'Bud Vase', vi: 'Bình cắm 1 cành / Cổ hẹp', shape: 'narrow' },
    { name: 'Bottle / Amphora', vi: 'Bình dáng chai / Cổ thắt', shape: 'narrow' },
    { name: 'Jar / Canister', vi: 'Hũ có nắp', shape: 'open' },
    { name: 'Planter / Pot', vi: 'Chậu cây', shape: 'open' },
  ] },
  { title: 'Specialty & Test', items: [
    { name: 'Tile / Test Tile', vi: 'Gạch phẳng / Thẻ thử men', shape: 'tile' },
    { name: 'Spoon / Utensil', vi: 'Thìa / Muôi / Gác đũa', shape: 'flat' },
    { name: 'Sculpture / Figurine', vi: 'Tượng / Đồ trang trí', shape: 'sculpt' },
    { name: 'Lid / Knob', vi: 'Nắp rời', shape: 'flat' },
    { name: 'Custom Form', vi: 'Tự nhập diện tích', shape: 'custom' },
  ] },
];

const KEY = 'formList';
export const SHAPES = ['open', 'narrow', 'flat', 'tile', 'sculpt', 'custom'];

/** Danh sách đang dùng: bản người dùng đã sửa, hoặc mặc định. */
export function formGroups() {
  const saved = Prefs.get(KEY);
  if (!Array.isArray(saved) || !saved.length) return DEFAULT_FORM_GROUPS;
  return saved
    .map((g) => ({ title: String(g.title || 'Other'), items: (g.items || []).filter((f) => f?.name).map((f) => ({ name: String(f.name), vi: f.vi || '', shape: SHAPES.includes(f.shape) ? f.shape : 'open', handle: !!f.handle })) }))
    .filter((g) => g.items.length);
}

export const Forms = {
  isCustomized: () => Array.isArray(Prefs.get(KEY)) && Prefs.get(KEY).length > 0,
  save: (groups) => Prefs.set({ [KEY]: groups.filter((g) => g.items.length) }),
  reset: () => Prefs.set({ [KEY]: null }),
};

export const SHAPE_LABELS = {
  open: 'Open hollow: inside + outside',
  narrow: 'Narrow neck: outside + thin liner inside',
  flat: 'Flatware: top + rim',
  tile: 'Tile: top + edges',
  sculpt: 'Sculptural: envelope × 1.25',
  custom: 'Custom form',
};

/** Thông tin form theo tên (không phân biệt hoa thường), hoặc null với tên tự gõ trước đây. */
export function formInfo(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  for (const g of formGroups()) for (const f of g.items) if (f.name.toLowerCase() === key) return f;
  return null;
}
