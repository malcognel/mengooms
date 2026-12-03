// Nút chọn FORM: menu chia nhóm theo js/data/forms.js. Giữ được tên form tự gõ trước đây.
import { esc } from '../core/dom.js?v=fdb1bdc1b9';
import { formGroups, formInfo } from '../data/forms.js?v=fdb1bdc1b9';
import { icon } from './icons.js?v=fdb1bdc1b9';
import { openMenu } from './overlay.js?v=fdb1bdc1b9';

/** Nút trong hàng "Form". value rỗng hiện "Select…". */
export function formPickerHtml(id, value) {
  return `<button type="button" class="picker ${value ? 'is-dark' : 'is-placeholder'}" id="${id}"><span class="picker-text">${esc(value || 'Select…')}</span>${icon('chevrons', 11)}</button>`;
}

/** Mở menu khi bấm; onPick(tên form hoặc '') rồi cập nhật chữ trên nút. */
export function bindFormPicker(root, id, getValue, onPick) {
  const btn = root.querySelector(`#${id}`);
  if (!btn) return;
  btn.onclick = (e) => {
    e.stopPropagation();
    const cur = getValue() || '';
    const legacy = cur && !formInfo(cur);
    const choose = (v) => {
      onPick(v);
      btn.querySelector('.picker-text').textContent = v || 'Select…';
      btn.classList.toggle('is-dark', !!v);
      btn.classList.toggle('is-placeholder', !v);
    };
    openMenu(btn, [
      { items: [{ label: 'None', selected: !cur, onSelect: () => choose('') }] },
      ...(legacy ? [{ title: 'Current', items: [{ label: cur, sublabel: 'Typed before the list existed', selected: true, onSelect: () => choose(cur) }] }] : []),
      ...formGroups().map((g) => ({ title: g.title, items: g.items.map((f) => ({ label: f.name, sublabel: f.vi, selected: cur === f.name, onSelect: () => choose(f.name) })) })),
    ]);
  };
}
