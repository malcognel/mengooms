// Danh sách dạng FORM gốm cho dropdown, và nhóm hình dáng dùng để tính diện tích tráng men.
// Nguồn: tài liệu của chủ dự án "Các dạng FORM gốm ra để cho vào list dropdown và sửa lại công thức tính cost men" (2026-12-03).
// Nhóm hình dáng (shape) và công thức diện tích nằm ở js/data/glaze-usage.js:
//   open   Open Hollow (cốc, bát, tô, chậu): trong + ngoài
//   narrow Narrow-Neck Hollow (bình cổ hẹp, ấm): ngoài đủ, trong chỉ láng mỏng
//   flat   Flatware (đĩa, khay): mặt trên + vành mép
//   tile   Tile / Test Tile: như flat nhưng hình chữ nhật (dài × rộng)
//   sculpt Sculptural (tượng): hình bao tương đương, men đọng rãnh
// handle: món có quai, diện tích × 1,1.
// Phân Shallow Bowl, Cylinder Vase, Jar, Pitcher, Spoon, Lid vào nhóm là tớ chọn theo hình dáng; tài liệu không ghi rõ.

export const FORM_GROUPS = [
  { title: 'Drinkware', items: [
    { name: 'Mug', shape: 'open', handle: true },
    { name: 'Cup / Tumbler', shape: 'open' },
    { name: 'Teacup / Espresso Cup', shape: 'open', handle: true },
    { name: 'Goblet / Wine Cup', shape: 'open' },
    { name: 'Pitcher / Carafe', shape: 'narrow', handle: true },
    { name: 'Teapot', shape: 'narrow', handle: true },
  ] },
  { title: 'Tableware — Flat', items: [
    { name: 'Plate (Dinner / Salad)', shape: 'flat' },
    { name: 'Platter / Tray', shape: 'flat' },
    { name: 'Saucer', shape: 'flat' },
    { name: 'Shallow Bowl / Pasta Bowl', shape: 'flat' },
  ] },
  { title: 'Tableware — Hollow', items: [
    { name: 'Bowl (Rice / Soup)', shape: 'open' },
    { name: 'Ramen / Noodle Bowl', shape: 'open' },
    { name: 'Serving Bowl', shape: 'open' },
    { name: 'Ramekin / Dip Dish', shape: 'open' },
  ] },
  { title: 'Vases & Containers', items: [
    { name: 'Cylinder Vase', shape: 'open' },
    { name: 'Bud Vase', shape: 'narrow' },
    { name: 'Bottle / Amphora', shape: 'narrow' },
    { name: 'Jar / Canister', shape: 'open' },
    { name: 'Planter / Pot', shape: 'open' },
  ] },
  { title: 'Specialty & Test', items: [
    { name: 'Tile / Test Tile', shape: 'tile' },
    { name: 'Spoon / Utensil', shape: 'flat' },
    { name: 'Sculpture / Figurine', shape: 'sculpt' },
    { name: 'Lid / Knob', shape: 'flat' },
    { name: 'Custom Form', shape: 'custom' },
  ] },
];

const BY_NAME = new Map(FORM_GROUPS.flatMap((g) => g.items).map((f) => [f.name.toLowerCase(), f]));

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
  return BY_NAME.get(String(name || '').trim().toLowerCase()) || null;
}
