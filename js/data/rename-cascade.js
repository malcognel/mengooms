// Đổi tên đất hoặc men thì cập nhật các chỗ lưu theo tên chữ (2026-12-05). Dùng chung cho popup Edit, trang chi tiết men và đổi tên nhanh trên thẻ.
import { Store } from '../core/store.js?v=3909556f11';

const HIDDEN_KEY = 'pp_hidden_combo_ids'; // cùng khóa với danh sách combination đã ẩn ở js/views/glazes.js

/** Món, collection, món trong collection và test tile lưu đất bằng tên: đổi theo để ảnh nhỏ và bộ lọc không hụt. */
export async function cascadeClayRename(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  for (const table of ['projects', 'collections', 'collection_items', 'test_tiles']) {
    const rows = (await Store.list(table)).filter((x) => x.clay_body === oldName);
    for (const r of rows) await Store.save(table, { ...Store.editable(r), clay_body: newName });
  }
}

/** Test tile giữ tên men trong từng lớp; combination nhận diện theo tên men (khóa a||b) nên tên custom và cờ ẩn phải đổi theo. */
export async function cascadeGlazeRename(glazeId, oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  for (const t of await Store.list('test_tiles')) {
    if (!Array.isArray(t.layers) || !t.layers.some((l) => l.glaze_id === glazeId)) continue;
    await Store.save('test_tiles', { ...Store.editable(t), layers: t.layers.map((l) => (l.glaze_id === glazeId ? { ...l, glaze_name: newName } : l)) });
  }
  const swap = (key) => String(key).split('||').map((n) => (n === oldName ? newName : n)).join('||');
  const combos = await Store.list('persisted_glaze_combos');
  const taken = new Set(combos.map((pc) => pc.glaze_names_raw));
  for (const pc of combos) {
    if (!(pc.glaze_names_raw || '').split('||').includes(oldName)) continue;
    const next = swap(pc.glaze_names_raw);
    if (taken.has(next)) continue; // đã có combination lưu với khóa mới: giữ nguyên bản này, không ghi trùng khóa
    taken.add(next);
    await Store.save('persisted_glaze_combos', { ...Store.editable(pc), glaze_names_raw: next });
  }
  try {
    const hidden = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]');
    if (Array.isArray(hidden)) localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden.map(swap)));
  } catch { /* storage unavailable */ }
}
