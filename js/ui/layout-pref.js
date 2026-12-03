// Kiểu xem danh sách (List hoặc Cards lớn), nhớ theo từng trang trong localStorage (2026-12-03).
// layoutPref('pp_clay_layout') → { get(), set(v) }; mặc định 'list'.
export function layoutPref(key, def = 'list') {
  let cur = null;
  return {
    get() {
      if (!cur) { try { const v = localStorage.getItem(key); cur = v === 'cards' || v === 'list' ? v : def; } catch { cur = def; } }
      return cur;
    },
    set(v) { cur = v; try { localStorage.setItem(key, v); } catch { /* storage unavailable */ } },
  };
}
