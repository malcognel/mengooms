// Image handling that mirrors the iOS app: full JPEG at 0.85, thumbnails at 0.7,
// Storage paths identical to PhotoSyncManager so both platforms read each other's files.
const Images = {
  BUCKET: 'user-photos',
  _objectUrls: new Map(),

  publicUrl(path) {
    if (!path) return null;
    return `${SUPABASE_URL}/storage/v1/object/public/${this.BUCKET}/${path}`;
  },

  async loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that image.'));
      img.src = src;
    });
  },

  async toJpeg(img, maxDim, quality) {
    const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  },

  // Returns { full, thumb, preview } from a File chosen by the user.
  async fromFile(file, thumbMax = 200) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file (JPEG, PNG or HEIC).');
    const url = URL.createObjectURL(file);
    try {
      const img = await this.loadImage(url);
      const full = await this.toJpeg(img, 2400, 0.85);
      const thumb = await this.toJpeg(img, thumbMax, 0.7);
      return { full, thumb, preview: URL.createObjectURL(full) };
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  async fromUrl(url, maxDim, quality) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not download photo.');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await this.loadImage(objUrl);
      return await this.toJpeg(img, maxDim, quality);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  },

  // Opens the system file picker. capture=true asks mobile browsers for the camera.
  pick({ capture = false } = {}) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (capture) input.capture = 'environment';
      input.onchange = () => resolve(input.files && input.files[0] ? input.files[0] : null);
      input.click();
    });
  },

  cloudEnabled() {
    return App.cloud();
  },

  // Saves an image pair. Signed in: uploads to Storage and returns the paths.
  // Otherwise keeps the blobs in IndexedDB only and returns null paths.
  async save(kind, id, { full, thumb }) {
    const names = {
      photo: [`${id}_full.jpg`, `${id}_thumb.jpg`],
      item: [`item_${id}_display.jpg`, `item_${id}_thumb.jpg`],
      clay: [`clay_${id}_display.jpg`, `clay_${id}_thumb.jpg`],
      glaze: [`glaze_${id}_display.jpg`, `glaze_${id}_thumb.jpg`],
    }[kind];
    if (this.cloudEnabled()) {
      const uid = Auth.userId();
      const fullPath = `${uid}/${names[0]}`;
      const thumbPath = `${uid}/${names[1]}`;
      const bucket = sb.storage.from(this.BUCKET);
      const up1 = await bucket.upload(thumbPath, thumb, { contentType: 'image/jpeg', upsert: true });
      if (up1.error) throw new Error('Photo upload failed: ' + up1.error.message);
      if (full) {
        const up2 = await bucket.upload(fullPath, full, { contentType: 'image/jpeg', upsert: true });
        if (up2.error) throw new Error('Photo upload failed: ' + up2.error.message);
      }
      return { imagePath: full ? fullPath : null, thumbnailPath: thumbPath };
    }
    if (full) await DB.putBlob(`${kind}:${id}:full`, full);
    await DB.putBlob(`${kind}:${id}:thumb`, thumb);
    return { imagePath: null, thumbnailPath: null };
  },

  // Images saved before free web accounts stored data in the cloud live only in this browser
  // (IndexedDB blobs, null paths). Upload them once so the account has them everywhere.
  async uploadLocalOnly() {
    if (!this.cloudEnabled()) return;
    const targets = [
      ['photos', 'photo', 'image_path', 'thumbnail_path'],
      ['collection_items', 'item', 'image_path', 'thumbnail_path'],
      ['clays', 'clay', 'image_path', 'thumbnail_path'],
      ['glazes', 'glaze', 'display_image_path', 'display_thumbnail_path'],
    ];
    for (const [table, kind, fullCol, thumbCol] of targets) {
      let rows = [];
      try { rows = await DB.getAll(table); } catch { continue; }
      for (const r of rows) {
        if (r[thumbCol]) continue;
        const thumb = await DB.getBlob(`${kind}:${r.id}:thumb`);
        if (!thumb) continue;
        const full = await DB.getBlob(`${kind}:${r.id}:full`);
        try {
          const paths = await this.save(kind, r.id, { full, thumb });
          await App.saveData(table, { ...r, [fullCol]: paths.imagePath, [thumbCol]: paths.thumbnailPath });
        } catch (e) { console.warn('[Images] upload of local image failed', table, r.id, e); }
      }
    }
  },

  // Markup for an image that may live in Storage or only in this browser.
  // Local images are filled in by hydrate().
  tag(kind, id, path, { alt = '', cls = '', size = 'thumb' } = {}) {
    if (path) return `<img class="${cls}" src="${UI.escape(this.publicUrl(path))}" alt="${UI.escape(alt)}" loading="lazy">`;
    return `<img class="${cls} pp-local-img" data-local-key="${kind}:${id}:${size}" alt="${UI.escape(alt)}" hidden>`;
  },

  async hydrate(root) {
    const imgs = root.querySelectorAll('img.pp-local-img[data-local-key]');
    for (const img of imgs) {
      const key = img.dataset.localKey;
      let url = this._objectUrls.get(key);
      if (!url) {
        const blob = await DB.getBlob(key);
        if (!blob) continue;
        url = URL.createObjectURL(blob);
        this._objectUrls.set(key, url);
      }
      img.src = url;
      img.hidden = false;
      const ph = img.parentElement && img.parentElement.querySelector('.pp-img-fallback');
      if (ph) ph.remove();
    }
  },
};

window.Images = Images;
