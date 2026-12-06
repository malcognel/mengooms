// Sheet "Fill with AI": nhập link, ảnh hoặc ghi chú, bấm Extract mới gửi đi.
// Resolve { fields, file } khi có kết quả, hoặc null khi hủy. Form gọi sheet này tự điền các trường.
import { esc } from '../core/dom.js?v=6af2f823da';
import { Images } from '../core/images.js?v=6af2f823da';
import { aiExtract, fileToDataUrl, dataUrlToFile, AiConfig } from '../core/ai.js?v=6af2f823da';
import { icon } from './icons.js?v=6af2f823da';
import { openSheet, openMenu, toast } from './overlay.js?v=6af2f823da';
import { confirmRemove } from './photo-tools.js?v=6af2f823da';

const HELP = {
  clay: 'a link to the clay page, or a photo of the bag or label',
  glaze: 'a link to the glaze page or recipe, or a photo of the label or recipe',
  tile: 'a photo of the test tile, or a link or note that describes it',
};

export function openAiImport(kind) {
  return new Promise((resolve) => {
    const st = { file: null, preview: '' };
    let done = false;
    let busy = false;
    let removePaste = () => {};
    const finish = (v) => { if (!done) { done = true; removePaste(); if (st.preview) { URL.revokeObjectURL(st.preview); st.preview = ''; } resolve(v); } };
    openSheet({
      title: 'Fill with AI', confirmLabel: 'Extract', size: 'large',
      body: `<div class="field-group">
        <div class="callout">${icon('info', 18)}<span><strong>Sent to an AI service when you tap Extract</strong>
          <span class="caption">The link, photo and note go through your own helper service (Cloudflare) to Google Gemini, which reads the page and fills the fields. Nothing is sent before you tap Extract. Only devices connected to Google Drive can use this.</span></span></div>
        <div class="caption">Give ${HELP[kind]}. You can check and edit every field afterwards.</div>
        <div><label class="field-label" for="ai-url">LINK</label><input class="field" id="ai-url" type="url" inputmode="url" placeholder="https://…"></div>
        <div><span class="field-label">PHOTO</span><div class="photo-field" id="ai-preview" hidden></div>
          <div class="photo-buttons"><button type="button" class="photo-btn" id="ai-photo">${icon('photo', 16)}<span>Choose or take photo</span></button></div>
          <div class="caption">Or paste an image (Ctrl+V).</div></div>
        <div><label class="field-label" for="ai-note">NOTE (OPTIONAL)</label><textarea class="textarea" id="ai-note" rows="3" placeholder="Anything the link or photo does not show"></textarea></div>
      </div>`,
      onMount(el, sheet) {
        const url = el.querySelector('#ai-url');
        const note = el.querySelector('#ai-note');
        const sync = () => sheet.setConfirmEnabled(!!(url.value.trim() || st.file || note.value.trim()));
        sync();
        url.oninput = sync;
        note.oninput = sync;
        const show = () => {
          const box = el.querySelector('#ai-preview');
          box.hidden = !st.file;
          box.innerHTML = st.file
            ? `<img src="${st.preview}" alt=""><button type="button" class="photo-field-remove" aria-label="Remove photo">${icon('xCircle', 22)}</button>` : '';
          const rm = box.querySelector('.photo-field-remove');
          if (rm) rm.onclick = async () => { if (!(await confirmRemove('Remove this photo?'))) return; URL.revokeObjectURL(st.preview); st.file = null; st.preview = ''; show(); sync(); };
        };
        const setFile = (f) => {
          if (st.preview) URL.revokeObjectURL(st.preview);
          st.file = f;
          st.preview = URL.createObjectURL(f);
          show();
          sync();
        };
        const choose = async (capture) => {
          const f = await Images.pick({ capture });
          if (f) setFile(f);
        };
        // Dán ảnh (Ctrl+V / Cmd+V) thì tự đưa vào mục PHOTO (2026-12-03). Chỉ sheet trên cùng nhận; tự gỡ khi sheet đã đóng.
        const onPaste = (e) => {
          if (!el.isConnected) { removePaste(); return; }
          if (busy) return; // đang đọc: không đổi ảnh giữa chừng
          const sheets = document.querySelectorAll('.sheet');
          if (sheets.length && !sheets[sheets.length - 1].contains(el)) return;
          if (document.querySelector('.alert-backdrop, .menu, .lightbox')) return; // hộp thoại, menu hoặc xem ảnh đang mở
          const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
          if (!f || (e.clipboardData.getData('text/plain') && /^(INPUT|TEXTAREA)$/.test(e.target?.tagName))) return; // đang gõ trong ô nhập và có chữ: để yên (ảnh copy từ web, chat thường kèm chữ)
          e.preventDefault();
          setFile(f);
          toast('Photo pasted');
        };
        document.addEventListener('paste', onPaste);
        removePaste = () => document.removeEventListener('paste', onPaste);
        const btn = el.querySelector('#ai-photo');
        btn.onclick = () => openMenu(btn, [{ items: [
          { label: 'Photo Library', onSelect: () => choose(false) }, { label: 'Take Photo', onSelect: () => choose(true) },
        ] }], { align: 'left' });
      },
      onCancel: () => finish(null),
      async onConfirm(sheet) {
        const el = sheet.el;
        const link = el.querySelector('#ai-url').value.trim();
        if (link && !/^https?:\/\//i.test(link)) { toast('The link must start with http:// or https://'); return false; }
        sheet.setBusy(true);
        busy = true;
        sheet.setConfirmLabel('Reading…');
        try {
          const image = st.file ? await fileToDataUrl(st.file) : '';
          const fields = await aiExtract(kind, { url: link, image, note: el.querySelector('#ai-note').value.trim(), query: '' });
          if (fields.__source && !link) toast(`Read: ${fields.__source}`, 6000);
          delete fields.__source;
          let file = st.file;
          if (!file && fields.__image) { try { file = await dataUrlToFile(fields.__image); } catch { /* bỏ qua ảnh lỗi */ } }
          delete fields.__image;
          finish({ fields, file, url: link }); // chỉ link cậu gõ; trang AI tự tìm không được lưu làm link mua
          return true;
        } catch (e) {
          toast(e.message, 6000);
          sheet.setBusy(false);
          busy = false;
          sheet.setConfirmLabel('Extract');
          return false;
        }
      },
    });
  });
}

/** Nút đặt ở đầu form. */
export const aiButtonHtml = (id) => `<button type="button" class="ai-btn" id="${id}">${icon('sparkle', 18)}<span>Fill with AI</span></button>`;

/** Điền một ô nhập hoặc select; bỏ qua giá trị rỗng. Gửi sự kiện để form cập nhật nút Save. */
export function setInput(root, id, value) {
  const node = root.querySelector(`#${id}`);
  const v = value === null || value === undefined ? '' : String(value).trim();
  if (!node || !v) return false;
  node.value = v;
  node.dispatchEvent(new Event('input', { bubbles: true }));
  node.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
