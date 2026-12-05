// Settings > Forms: thêm, sửa, xóa dạng FORM gốm và nhóm của nó (js/data/forms.js). Lưu theo tài khoản (Prefs 'formList').
// Đổi tên một form thì các món, collection, món trong collection đang dùng tên cũ được đổi theo.
// Xóa một form thì các món đang dùng vẫn giữ chữ cũ (hiện ở mục "Current" khi chọn Form).
import { esc } from '../core/dom.js?v=871c6ddef1';
import { Store } from '../core/store.js?v=871c6ddef1';
import { Router } from '../core/router.js?v=871c6ddef1';
import { formGroups, Forms, SHAPES, SHAPE_LABELS } from '../data/forms.js?v=871c6ddef1';
import { icon } from '../ui/icons.js?v=871c6ddef1';
import { openSheet, openMenu, confirmDialog, toast } from '../ui/overlay.js?v=871c6ddef1';
import { toggle } from '../ui/controls.js?v=871c6ddef1';
import { mount, backHeader, bindBack } from './support.js?v=871c6ddef1';

const clone = (groups) => groups.map((g) => ({ title: g.title, items: g.items.map((f) => ({ ...f })) }));

/** Đổi tên form ở mọi bản ghi đang dùng tên cũ. Trả số bản ghi đã đổi. */
async function renameEverywhere(from, to) {
  let n = 0;
  for (const table of ['projects', 'collections', 'collection_items']) {
    const rows = await Store.list(table).catch(() => []);
    for (const r of rows.filter((x) => x.form === from)) {
      await Store.save(table, { ...Store.editable(r), form: to });
      n += 1;
    }
  }
  return n;
}

export const FormsView = (() => {
  let host = null;

  const draw = () => {
    const groups = formGroups();
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    host.innerHTML = `${backHeader('Settings', '#settings')}
      <div class="page-header"><h1 class="page-title">Forms</h1>
        <button type="button" class="btn btn-primary btn-sm" id="fm-add">${icon('plus', 14)} Form</button></div>
      <p class="caption page-caption">${total} forms in ${groups.length} groups. The form's shape decides how the glaze area is worked out from the piece size.</p>
      ${groups.map((g, gi) => `<div class="section"><div class="section-title">${esc(g.title)}</div><div class="group">
        ${g.items.map((f, fi) => `<button type="button" class="row row-link row-btn fm-row" data-g="${gi}" data-f="${fi}">
          <span class="grow" style="text-align:left"><span>${esc(f.name)}</span><span class="caption">${esc([f.vi, SHAPE_LABELS[f.shape], f.handle ? '+ handle' : ''].filter(Boolean).join(' · '))}</span></span>${icon('chevronRight', 14)}</button>`).join('')}
      </div></div>`).join('')}
      <div class="section"><div class="group"><button type="button" class="row row-btn row-danger" id="fm-reset" ${Forms.isCustomized() ? '' : 'disabled'}>Reset to the default list</button></div>
        <div class="section-footer">${Forms.isCustomized() ? 'You have changed the list. Reset brings back the 24 default forms; pieces keep the form names they have.' : 'This is the default list (24 forms).'}</div></div>`;
    bindBack(host, (h) => Router.navigate(h));
    host.querySelector('#fm-add').onclick = () => edit(null, null);
    host.querySelectorAll('.fm-row').forEach((b) => { b.onclick = () => edit(+b.dataset.g, +b.dataset.f); });
    host.querySelector('#fm-reset').onclick = async () => {
      if (!(await confirmDialog('Reset the form list?', 'The list goes back to the 24 default forms. Pieces keep the form names they have.', 'Reset', true))) return;
      await Forms.reset();
      toast('Form list reset to the defaults.');
      draw();
    };
  };

  /** Sheet thêm (gi null) hoặc sửa một form. */
  const edit = (gi, fi) => {
    const groups = clone(formGroups());
    const cur = gi == null ? null : groups[gi].items[fi];
    const st = { group: cur ? groups[gi].title : groups[0]?.title || 'Other', shape: cur?.shape || 'cup', handle: !!cur?.handle };
    const shapeText = () => SHAPE_LABELS[st.shape];
    openSheet({
      title: cur ? 'Edit Form' : 'New Form', confirmLabel: 'Save',
      body: `<div class="field-group">
        <div><label class="field-label" for="fm-name">NAME</label><input class="field" id="fm-name" placeholder="e.g. Mug" value="${esc(cur?.name || '')}"></div>
        <div><label class="field-label" for="fm-vi">OTHER NAME (OPTIONAL)</label><input class="field" id="fm-vi" placeholder="e.g. Cốc có quai" value="${esc(cur?.vi || '')}"></div>
        <div><span class="field-label">GROUP</span><button type="button" class="field menu-btn" id="fm-group"><span id="fm-group-text">${esc(st.group)}</span>${icon('chevrons', 11)}</button></div>
        <div><span class="field-label">SHAPE (FOR THE GLAZE AREA)</span><button type="button" class="field menu-btn" id="fm-shape"><span id="fm-shape-text">${esc(shapeText())}</span>${icon('chevrons', 11)}</button></div>
        <div class="field-toggle"><span>Has a handle (+ handle area)</span>${toggle('fm-handle', st.handle)}</div>
        ${cur ? '<button type="button" class="link-btn link-btn--danger" id="fm-del">Delete Form</button>' : ''}
      </div>`,
      onMount(el, sh) {
        const name = el.querySelector('#fm-name');
        const check = () => sh.setConfirmEnabled(!!name.value.trim());
        name.oninput = check;
        check();
        el.querySelector('#fm-handle').onchange = (e) => { st.handle = e.target.checked; };
        const groupBtn = el.querySelector('#fm-group');
        groupBtn.onclick = (e) => {
          e.stopPropagation();
          openMenu(groupBtn, [
            { items: groups.map((g) => ({ label: g.title, selected: g.title === st.group, onSelect: () => { st.group = g.title; el.querySelector('#fm-group-text').textContent = g.title; } })) },
            { items: [{ label: 'New group…', icon: 'plus', onSelect: () => {
              const t = (window.prompt('Name of the new group') || '').trim();
              if (t) { st.group = t; el.querySelector('#fm-group-text').textContent = t; }
            } }] },
          ], { align: 'left' });
        };
        const shapeBtn = el.querySelector('#fm-shape');
        shapeBtn.onclick = (e) => {
          e.stopPropagation();
          openMenu(shapeBtn, [{ items: SHAPES.map((s) => ({ label: SHAPE_LABELS[s], selected: s === st.shape, onSelect: () => { st.shape = s; el.querySelector('#fm-shape-text').textContent = shapeText(); } })) }], { align: 'left' });
        };
        const del = el.querySelector('#fm-del');
        if (del) {
          del.onclick = async () => {
            if (!(await confirmDialog(`Delete "${cur.name}"?`, 'It leaves the list. Pieces that use it keep the name.', 'Delete', true))) return;
            groups[gi].items.splice(fi, 1);
            await Forms.save(groups);
            sh.close();
            draw();
          };
        }
      },
      async onConfirm(sh) {
        const el = sh.el;
        const nameV = el.querySelector('#fm-name').value.trim();
        const vi = el.querySelector('#fm-vi').value.trim();
        const clash = groups.some((g, a) => g.items.some((f, b) => f.name.toLowerCase() === nameV.toLowerCase() && !(a === gi && b === fi)));
        if (clash) { toast(`"${nameV}" is already in the list.`); return false; }
        const item = { name: nameV, vi, shape: st.shape, handle: st.handle };
        if (cur) groups[gi].items.splice(fi, 1);
        let target = groups.find((g) => g.title === st.group);
        if (!target) { target = { title: st.group, items: [] }; groups.push(target); }
        // Giữ chỗ cũ khi chỉ sửa trong cùng nhóm; form mới hoặc đổi nhóm thì thêm cuối nhóm.
        if (cur && target === groups[gi]) target.items.splice(fi, 0, item); else target.items.push(item);
        sh.setBusy(true);
        await Forms.save(groups);
        if (cur && cur.name !== nameV) {
          const n = await renameEverywhere(cur.name, nameV).catch(() => 0);
          if (n) toast(`Renamed the form on ${n} piece${n === 1 ? '' : 's'}.`);
        }
        draw();
        return true;
      },
    });
  };

  return {
    render() {
      host = mount('forms', { narrow: true });
      draw();
    },
    cleanup() { host = null; },
  };
})();
