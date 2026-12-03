// Kiểu xem danh sách (List hoặc Cards lớn), nhớ theo từng trang trong localStorage (2026-12-03).
// layoutPref('pp_clay_layout') → { get(), set(v) }; v là 'list', 'cards' hoặc 'feed' (mỗi thẻ to một hàng, cuộn xuống); mặc định 'list'.
export function layoutPref(key, def = 'list') {
  let cur = null;
  const raw = () => {
    if (!cur) { try { const v = localStorage.getItem(key); cur = v === 'cards' || v === 'feed' || v === 'list' ? v : def; } catch { cur = def; } }
    return cur;
  };
  return {
    get: () => layoutFix(raw()),
    raw,
    set(v) { cur = v; try { localStorage.setItem(key, v); } catch { /* storage unavailable */ } },
  };
}

/** Icon trên nút đổi kiểu xem: List = list, Cards = grid, Feed = cards (một thẻ to). */
export const layoutIcon = (v) => ({ list: 'list', cards: 'grid', feed: 'cards' }[v] || 'list');

/** Điện thoại (dưới 900px): Feed giống Cards nên ẩn. Feed đã lưu thì xem như Cards. */
export const isMobileView = () => { try { return window.matchMedia('(max-width: 899.98px)').matches; } catch { return false; } };
export const layoutFix = (v) => (v === 'feed' && isMobileView() ? 'cards' : v);
/** Các kiểu xem có trong menu của thiết bị này. */
export const layoutChoices = () => (isMobileView() ? ['cards', 'list'] : ['cards', 'feed', 'list']);
