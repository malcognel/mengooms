// Nút điều khiển khi chọn nhiều thẻ (2026-12-06): nằm ở góc phải tiêu đề trang, thay cho cụm nút thường ngày, không có thanh nổi.
// Cancel (✕), "N selected", All/None, Actions. Dùng chung cho My Pieces (projects.js) và multi-select.js.
import { icon } from './icons.js?v=ce50aa423e';

/** Gỡ cụm nút và hiện lại các nút thường ngày của tiêu đề. */
export function removeSelectBar() {
  document.querySelectorAll('.ms-actions').forEach((n) => n.remove());
  document.querySelectorAll('.head-actions.is-selecting').forEach((n) => n.classList.remove('is-selecting'));
  document.querySelectorAll('.page-header.is-selecting').forEach((n) => n.classList.remove('is-selecting'));
}

/**
 * Vẽ (hoặc cập nhật) cụm nút trong `.page-header .head-actions` của trang chứa `box`. Gọi lại được nhiều lần.
 * Trả false nếu trang không có tiêu đề kiểu này.
 */
export function showSelectBar(box, { count, allOn, onCancel, onAll, onActions }) {
  const head = box.closest('[id^="view-"]')?.querySelector('.page-header .head-actions');
  if (!head) return false;
  let bar = head.querySelector('.ms-actions');
  if (!bar) { bar = document.createElement('span'); bar.className = 'ms-actions'; head.append(bar); }
  head.classList.add('is-selecting');
  head.closest('.page-header')?.classList.add('is-selecting'); // tiêu đề dính trên cùng để Actions đi theo khi cuộn
  bar.innerHTML = `<button type="button" class="icon-btn" data-ms="cancel" aria-label="Cancel selection" title="Cancel">${icon('close', 17)}</button>
    <span class="ms-count">${count} selected</span>
    <button type="button" class="btn btn-secondary btn-sm" data-ms="all">${allOn ? 'None' : 'All'}</button>
    <button type="button" class="btn btn-primary btn-sm" data-ms="go" ${count ? '' : 'disabled'} aria-haspopup="menu">Actions</button>`;
  bar.querySelector('[data-ms="cancel"]').onclick = onCancel;
  bar.querySelector('[data-ms="all"]').onclick = onAll;
  bar.querySelector('[data-ms="go"]').onclick = (e) => onActions(e.currentTarget);
  return true;
}
