// Album ảnh (2026-12-03, chủ dự án yêu cầu): men, đất và món có nhiều ảnh; chọn ảnh bìa (thumbnail trên thẻ),
// ảnh hover (đổi sang khi rê chuột lên thẻ, như web bán hàng); bấm ảnh trên thẻ mở album xem từng ảnh.
// Men và đất: ảnh nằm ở bảng `photos` với glaze_id / clay_id. Bìa vẫn ghi vào trường ảnh cũ của bản ghi
// (men: display_image_path, display_thumbnail_path; đất: image_path, thumbnail_path) để mọi chỗ đang đọc bìa vẫn chạy;
// ảnh hover ghi vào hover_image_path, hover_thumbnail_path. Món (project, collection) dùng display_photo_id và hover_photo_id.
import { esc } from '../core/dom.js?v=6e4f14e9e6';
import { Store } from '../core/store.js?v=6e4f14e9e6';
import { Images } from '../core/images.js?v=6e4f14e9e6';
import { Records } from '../data/records.js?v=6e4f14e9e6';
import { icon } from './icons.js?v=6e4f14e9e6';
import { openMenu, toast } from './overlay.js?v=6e4f14e9e6';
import { openLightbox } from './lightbox.js?v=6e4f14e9e6';
import { editPendingImage, editStoredImage, editSavedPhoto, hasOriginal, restoreSavedPhoto } from './photo-editor.js?v=6e4f14e9e6';
import { byPhotoOrder, savePhotoOrder, removePhotoWithUndo, photoXHtml, bindPhotoX, enableDragSort, askRemovePhoto, undoToast } from './photo-tools.js?v=6e4f14e9e6';

const ALBUM_KINDS = {
  glaze: { link: 'glaze_id', full: 'display_image_path', thumb: 'display_thumbnail_path' },
  clay: { link: 'clay_id', full: 'image_path', thumb: 'thumbnail_path' },
};

let seq = 0;
const key = () => `a${(seq += 1)}`;

/** Ảnh trên thẻ: bìa, cộng ảnh hover nằm chồng (chỉ hiện khi rê chuột). */
export function thumbImgs(cover, hover) {
  const alt = hover && hover !== cover ? Images.tag(hover).replace('<img ', '<img class="pj-hover-img" ') : '';
  return `${Images.tag(cover)}${alt}`;
}

/**
 * Bấm ảnh trên thẻ: mở album thay vì mở thẻ. paths(card) trả danh sách đường dẫn ảnh (bìa trước).
 * Thẻ không có ảnh thì bấm ảnh như bấm thẻ.
 */
export function bindAlbumThumbs(root, paths) {
  root.querySelectorAll('.pj-card').forEach((card) => {
    const th = card.querySelector('.pj-thumb');
    if (!th) return;
    const list = paths(card).filter(Boolean);
    if (!list.length) return;
    th.classList.add('is-album');
    th.title = list.length > 1 ? `${list.length} photos` : 'View photo';
    if (list.length > 1 && !th.querySelector('.pj-album-count')) th.insertAdjacentHTML('beforeend', `<span class="pj-album-count">${icon('photo', 10)}${list.length}</span>`);
    th.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(list, 0); });
  });
}

/** Ảnh album của một bản ghi men hoặc đất, bìa trước rồi theo thứ tự thêm. Có cả ảnh cũ chưa vào album. */
export function albumPaths(kind, owner, photos) {
  const k = ALBUM_KINDS[kind];
  const own = (photos || []).filter((p) => p[k.link] === owner.id).sort(byPhotoOrder);
  const all = own.map((p) => p.image_path || p.thumbnail_path);
  const cover = owner[k.full] || owner[k.thumb];
  if (cover && !own.some((p) => p.image_path === owner[k.full] || p.thumbnail_path === owner[k.thumb])) all.unshift(cover);
  else if (cover) { const i = all.indexOf(cover); if (i > 0) { all.splice(i, 1); all.unshift(cover); } }
  return all;
}

/**
 * Ảnh hover trên thẻ (thumbnail): ảnh đã chọn làm hover; chưa chọn thì ảnh kế tiếp sau ảnh bìa trong album
 * (2026-12-03, chủ dự án muốn rê chuột là thấy ảnh thứ hai). null khi album chỉ có một ảnh.
 */
export function albumHover(kind, owner, photos, full = false) {
  if (full && owner.hover_image_path) return owner.hover_image_path; // Cards/Feed: ảnh gốc cho nét
  if (owner.hover_thumbnail_path) return owner.hover_thumbnail_path;
  const k = ALBUM_KINDS[kind];
  const cover = [owner[k.thumb], owner[k.full]].filter(Boolean);
  const next = (photos || []).filter((p) => p[k.link] === owner.id)
    .sort(byPhotoOrder)
    .find((p) => !cover.includes(p.thumbnail_path) && !cover.includes(p.image_path));
  return next ? (full ? next.image_path || next.thumbnail_path : next.thumbnail_path || next.image_path) : null;
}

/** Trạng thái album để sửa trong sheet: { items: [{ key, photo, image, thumb, full, legacy }], cover, hover, removed }. */
export function loadAlbum(kind, owner, photos) {
  const k = ALBUM_KINDS[kind];
  const items = (photos || []).filter((p) => p[k.link] === owner.id)
    .sort(byPhotoOrder)
    .map((p) => ({ key: key(), photo: p, thumb: p.thumbnail_path || p.image_path, full: p.image_path || p.thumbnail_path }));
  const coverThumb = owner[k.thumb] || owner[k.full];
  let cover = items.find((i) => (owner[k.thumb] && i.photo.thumbnail_path === owner[k.thumb]) || (owner[k.full] && i.photo.image_path === owner[k.full]));
  if (!cover && coverThumb) {
    // Ảnh cũ (trước khi có album): hiện như một ảnh của album; Save sẽ tạo bản ghi ảnh cho nó.
    cover = { key: key(), photo: null, legacy: true, thumb: coverThumb, full: owner[k.full] || coverThumb };
    items.unshift(cover);
  }
  const hover = items.find((i) => owner.hover_thumbnail_path && i.thumb === owner.hover_thumbnail_path);
  return { kind, items, cover: cover?.key || items[0]?.key || null, hover: hover?.key || null, removed: [], orig: items.map((i) => i.key) };
}

/** Bản gốc của một ảnh trong album (nếu đã sửa): { image_path, thumbnail_path } hoặc null. */
const origOf = (it) => it.original || (it.photo && hasOriginal(it.photo) ? { image_path: it.photo.original_image_path, thumbnail_path: it.photo.original_thumbnail_path } : null);

/** Thêm một ảnh mới (ví dụ ảnh từ Fill with AI) vào album đang sửa. */
export function addAlbumImage(st, image) {
  st.items.push({ key: key(), image });
  if (!st.cover) st.cover = st.items[0].key;
  st.redraw?.();
}

/** Markup khung album trong sheet. */
export function albumHtml(id) {
  return `<div><span class="field-label">PHOTOS</span>
    <div class="album-grid" id="${id}"></div>
    <div class="photo-buttons">
      <button type="button" class="photo-btn" id="${id}-lib">${icon('photo', 16)}<span>Add from Library</span></button>
      <button type="button" class="photo-btn" id="${id}-cam">${icon('camera', 16)}<span>Camera</span></button>
    </div>
    <div class="caption">Paste an image (Ctrl+V) to add it. Tap a photo to set the cover (shown on the card) or the hover photo (shown when the pointer is over the card). Drag photos to change their order.</div></div>`;
}

/** Vẽ và gắn sự kiện cho khung album. */
export function bindAlbum(el, id, st) {
  const box = el.querySelector(`#${id}`);
  // Xóa trong sheet chỉ ghi vào danh sách chờ; có Undo đến khi lưu.
  const removeItem = async (it) => {
    if (!it || !(await askRemovePhoto())) return;
    const at = st.items.indexOf(it);
    const wasCover = st.cover === it.key, wasHover = st.hover === it.key; // Undo trả lại cả bìa và hover
    st.items = st.items.filter((x) => x !== it);
    if (it.photo) st.removed.push(it.photo);
    st.saved = false;
    draw();
    undoToast('Photo removed', () => {
      const live = el.querySelector(`#${id}`);
      if (st.saved || st.dead || !live) { toast('Already saved. Add the photo again if you need it.'); return; }
      st.items.splice(Math.min(at, st.items.length), 0, it);
      if (wasCover) st.cover = it.key;
      if (wasHover) st.hover = it.key;
      st.removed = st.removed.filter((p) => p !== it.photo);
      if (live === box) draw(); else bindAlbum(el, id, st); // trang vẽ lại khung: gắn lại vào khung mới
    });
  };
  const draw = () => {
    if (st.cover && !st.items.some((i) => i.key === st.cover)) st.cover = st.items[0]?.key || null;
    if (st.hover && (st.hover === st.cover || !st.items.some((i) => i.key === st.hover))) st.hover = null;
    box.innerHTML = st.items.length ? st.items.map((i) => `<button type="button" class="album-tile ${i.key === st.cover ? 'is-cover' : ''} ${i.key === st.hover ? 'is-hover' : ''}" data-k="${i.key}" data-sort="${i.key}" aria-label="Photo options">
        ${i.image ? `<img src="${esc(i.image.preview)}" alt="">` : Images.tag(i.thumb)}
        ${i.key === st.cover ? '<span class="album-tag">Cover</span>' : i.key === st.hover ? '<span class="album-tag album-tag--hover">Hover</span>' : ''}
        ${photoXHtml()}
      </button>`).join('') : '<span class="caption">No photos yet</span>';
    Images.hydrate(box);
    bindPhotoX(box, (tile) => removeItem(st.items.find((x) => x.key === tile.dataset.k)));
    box.querySelectorAll('[data-k]').forEach((b) => {
      b.onclick = () => {
        const it = st.items.find((x) => x.key === b.dataset.k);
        const isCover = it.key === st.cover, isHover = it.key === st.hover;
        openMenu(b, [{ items: [
          { label: isCover ? 'Cover photo' : 'Set as cover', selected: isCover, onSelect: () => { st.cover = it.key; draw(); } },
          ...(isCover ? [] : [isHover ? { label: 'Stop using as hover photo', onSelect: () => { st.hover = null; draw(); } }
            : { label: 'Set as hover photo', onSelect: () => { st.hover = it.key; draw(); } }]),
          { label: 'Edit photo', onSelect: async () => {
            try {
              const nu = it.image ? await editPendingImage(it.image) : await editStoredImage(it.full || it.thumb);
              if (!nu) return;
              // Ảnh đã sửa là ảnh mới (file cũ có thể còn chỗ khác dùng): dòng ảnh cũ vào danh sách xóa khi Save, vị trí và bìa/hover giữ theo khóa.
              if (it.photo) { it.original = it.original || origOf(it) || { image_path: it.photo.image_path, thumbnail_path: it.photo.thumbnail_path }; st.removed.push(it.photo); it.photo = null; it.replaced = true; }
              else if (it.legacy && !it.original) it.original = { image_path: it.full, thumbnail_path: it.thumb };
              it.legacy = false; it.image = nu; it.rev = (it.rev || 0) + 1; // rev: để thanh Save của trang men nhận ra ảnh đã đổi
              draw();
            } catch (e) { toast(e.message); }
          } },
          ...(it.image?.original || origOf(it) ? [{ label: 'Restore original', onSelect: () => {
            const orig = origOf(it);
            if (it.image?.original && !orig) it.image = it.image.original; // ảnh mới chưa lưu: về bản trước khi sửa
            else { // ảnh đã lưu: dùng lại file gốc (còn trong kho), dòng ảnh đã sửa bỏ khi Save
              if (it.photo) st.removed.push(it.photo);
              Object.assign(it, { photo: null, image: null, legacy: true, replaced: true, full: orig.image_path || orig.thumbnail_path, thumb: orig.thumbnail_path || orig.image_path, original: null });
            }
            it.rev = (it.rev || 0) + 1;
            draw();
          } }] : []),
          { label: 'View', onSelect: () => {
            const urls = st.items.map((x) => (x.image ? x.image.preview : x.full));
            openLightbox(urls, st.items.indexOf(it));
          } },
          { label: 'Remove', destructive: true, onSelect: () => removeItem(it) },
        ] }]);
      };
    });
    st.onChange?.();
  };
  const add = async (capture) => {
    const files = capture ? [await Images.pick({ capture: true })].filter(Boolean) : await Images.pick({ multiple: true });
    for (const f of files) {
      try { st.items.push({ key: key(), image: await Images.fromFile(f, undefined, { edit: files.length === 1 }) }); } catch (e) { toast(e.message); }
    }
    if (!st.cover) st.cover = st.items[0]?.key || null;
    draw();
  };
  enableDragSort(box, {
    onSort: (keys) => { st.items = keys.map((k) => st.items.find((x) => x.key === k)).filter(Boolean); draw(); },
  });
  // Dán ảnh (Ctrl+V / Cmd+V) thì tự thêm vào album (2026-12-03). Chỉ khung trên cùng nhận; tự gỡ khi khung đã bị vẽ lại.
  const onPaste = async (e) => {
    if (!box.isConnected) { document.removeEventListener('paste', onPaste); return; }
    if (e.defaultPrevented) return; // đã có nơi khác nhận ảnh dán này
    const sheets = document.querySelectorAll('.sheet');
    if (sheets.length && !sheets[sheets.length - 1].contains(box)) return; // đang mở popup khác ở trên
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return; // dán chữ vào ô nhập: để yên
    e.preventDefault();
    let n = 0;
    for (const f of files) {
      try { st.items.push({ key: key(), image: await Images.fromFile(f, undefined, { edit: files.length === 1 }) }); n += 1; } catch (err) { toast(err.message); }
    }
    if (!n) return;
    if (!st.cover) st.cover = st.items[0]?.key || null;
    draw();
    toast(`${n} photo${n === 1 ? '' : 's'} pasted`);
  };
  document.addEventListener('paste', onPaste);
  el.querySelector(`#${id}-lib`).onclick = () => add(false);
  el.querySelector(`#${id}-cam`).onclick = () => add(true);
  st.redraw = draw;
  draw();
}

/**
 * Lưu album: xóa ảnh đã gỡ, tạo bản ghi cho ảnh mới và ảnh cũ, rồi trả các trường bìa và hover để ghi vào bản ghi chủ.
 * Không xóa file ảnh (có thể còn chỗ khác dùng cùng đường dẫn).
 */
export async function saveAlbum(st, ownerId) {
  const k = ALBUM_KINDS[st.kind];
  // Thứ tự: ảnh mới thêm tự nằm cuối (theo thời gian). Khi đã kéo thả, hoặc có ảnh cũ chưa vào album, hoặc ảnh mới đứng trước ảnh cũ,
  // gán sort_order cho cả album theo thứ tự đang xem.
  const had = st.items.filter((i) => i.photo);
  const origOrder = (st.orig || []).filter((kk) => had.some((i) => i.key === kk));
  const reorder = st.items.some((i) => i.legacy)
    || had.map((i) => i.key).join() !== origOrder.join()
    || st.items.some((it) => it.replaced)
    || st.items.some((it, idx) => it.image && st.items.slice(idx + 1).some((x) => x.photo));
  const base = Date.now();
  const stampOf = (it) => base - (st.items.length - 1 - st.items.indexOf(it)) * 1000;
  for (const it of st.items) {
    const sort_order = reorder ? stampOf(it) : null;
    if (it.image) {
      const pid = Records.photo({}).id;
      const paths = await Images.save('photo', pid, it.image);
      it.photo = Records.photo({ id: pid, [k.link]: ownerId, category: 'Album', image_path: paths.imagePath, thumbnail_path: paths.thumbnailPath, sort_order,
        ...(it.original ? { original_image_path: it.original.image_path, original_thumbnail_path: it.original.thumbnail_path } : {}) });
      await Store.save('photos', it.photo);
      it.thumb = paths.thumbnailPath || it.thumb; it.full = paths.imagePath || paths.thumbnailPath;
      it.replaced = false;
      it.image = null; // đã lưu: lần Save sau (khi lần trước lỗi giữa chừng) không tạo trùng
    } else if (it.legacy) {
      it.photo = Records.photo({ [k.link]: ownerId, category: 'Album', image_path: it.full, thumbnail_path: it.thumb, sort_order });
      await Store.save('photos', it.photo);
      it.legacy = false;
    } else if (reorder && it.photo) {
      it.photo = { ...it.photo, sort_order };
      await Store.save('photos', Store.editable(it.photo));
    }
  }
  // Xóa dòng ảnh đã gỡ hoặc đã thay sau cùng, để lỗi giữa chừng không mất dòng giữ đường dẫn gốc.
  for (const p of st.removed) await Store.remove('photos', p.id);
  st.removed = [];
  st.saved = true;
  const pick = (kk) => st.items.find((i) => i.key === kk)?.photo || null;
  const c = pick(st.cover), h = pick(st.hover);
  return {
    [k.full]: c ? c.image_path || c.thumbnail_path : null,
    [k.thumb]: c ? c.thumbnail_path || c.image_path : null,
    hover_image_path: h ? h.image_path || h.thumbnail_path : null,
    hover_thumbnail_path: h ? h.thumbnail_path || h.image_path : null,
  };
}

// ---------- Món (project, collection), 2026-12-03 ----------
/** Ô ảnh trong mục PHOTOS của trang món; khi sửa thì đánh dấu ảnh bìa và ảnh hover. */
export function pieceGalleryTiles(list, owner, editing) {
  return list.map((ph) => {
    const cover = editing && owner.display_photo_id === ph.id;
    const hover = editing && owner.hover_photo_id === ph.id;
    return `<button type="button" class="pd-gthumb ${cover ? 'is-display' : ''} ${hover ? 'is-hover' : ''}" data-gphoto="${ph.id}" data-sort="${ph.id}">${Images.tag(ph.thumbnail_path)}${cover ? '<span class="album-tag">Cover</span>' : hover ? '<span class="album-tag album-tag--hover">Hover</span>' : ''}${editing ? photoXHtml() : ''}</button>`;
  }).join('');
}

/** Bấm một ảnh khi đang sửa món: chọn bìa, chọn ảnh hover, xem. onChange() vẽ lại sau khi đổi owner. */
export function pieceGalleryMenu(anchor, list, owner, onChange, reload) {
  const id = anchor.dataset.gphoto;
  const isCover = owner.display_photo_id === id, isHover = owner.hover_photo_id === id;
  openMenu(anchor, [{ items: [
    isCover ? { label: 'Stop using as cover', selected: true, onSelect: () => { owner.display_photo_id = null; onChange(); } }
      : { label: 'Set as cover', onSelect: () => { owner.display_photo_id = id; if (owner.hover_photo_id === id) owner.hover_photo_id = null; onChange(); } },
    ...(isCover ? [] : [isHover ? { label: 'Stop using as hover photo', selected: true, onSelect: () => { owner.hover_photo_id = null; onChange(); } }
      : { label: 'Set as hover photo', onSelect: () => { owner.hover_photo_id = id; onChange(); } }]),
    ...(reload && hasOriginal(list.find((p) => p.id === id)) ? [{ label: 'Restore original', onSelect: async () => {
      try { if (await restoreSavedPhoto('photos', list.find((p) => p.id === id))) { toast('Original restored'); await reload(); } } catch (e) { toast(e.message); }
    } }] : []),
    ...(reload ? [{ label: 'Edit photo', onSelect: async () => {
      try { if (await editSavedPhoto('photos', list.find((p) => p.id === id))) { toast('Photo updated'); await reload(); } } catch (e) { toast(e.message); }
    } }] : []),
    { label: 'View', onSelect: () => openLightbox(list.map((ph) => ph.image_path || ph.thumbnail_path), Math.max(0, list.findIndex((p) => p.id === id))) },
  ] }]);
}

/**
 * Dán ảnh (Ctrl+V) vào trang món khi đang sửa (2026-12-03). Đăng ký một lần cho cả vòng đời trang.
 * getHost(): phần tử trang; canPaste(): đang ở chế độ sửa; onImage(file): thêm một ảnh.
 */
export function bindPiecePaste(getHost, canPaste, onImage) {
  let busy = false; // hai lần dán liền nhau không chạy song song (mỗi lần lưu rồi vẽ lại trang)
  document.addEventListener('paste', async (e) => {
    if (e.defaultPrevented) return; // đã có nơi khác nhận ảnh dán này
    const h = getHost();
    if (!h || !h.isConnected || !h.getClientRects().length || !canPaste()) return; // trang không hiện hoặc chưa ở chế độ sửa
    if (document.querySelector('.sheet, .sheet-backdrop, .lightbox, .menu')) return; // popup, xem ảnh hoặc menu đang mở ở trên
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return; // dán chữ vào ô nhập: để yên
    if (e.clipboardData.getData('text/plain') && /^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) return; // đang gõ trong ô nhập và có chữ: để yên
    e.preventDefault();
    if (busy) { toast('Still saving the previous photo.'); return; }
    busy = true;
    let n = 0;
    try { for (const f of files) if (await onImage(f, files.length === 1)) n += 1; } finally { busy = false; }
    if (n) toast(`${n} photo${n === 1 ? '' : 's'} pasted`);
  });
}

/**
 * Khi sửa trang món: nút X xóa ảnh (hỏi xác nhận, có Undo) và kéo thả đổi thứ tự.
 * shown(): ảnh theo thứ tự đang hiển thị trong lưới. reload(): lưu phần đang sửa, nạp lại dữ liệu rồi vẽ lại.
 */
export function bindPieceGalleryEdit(root, { shown, reload }) {
  const box = root.querySelector('.pd-gallery');
  if (!box) return;
  bindPhotoX(box, async (tile) => {
    const ph = shown().find((p) => p.id === tile.dataset.gphoto);
    if (ph) await removePhotoWithUndo(ph, { after: () => reload() });
  });
  enableDragSort(box, {
    onSort: async (keys) => {
      const byId = new Map(shown().map((p) => [p.id, p]));
      // Lưới hiển thị mới nhất trước; thứ tự lưu là cũ trước mới sau.
      await savePhotoOrder(keys.map((k) => byId.get(k)).filter(Boolean).reverse());
      await reload();
    },
  });
}
