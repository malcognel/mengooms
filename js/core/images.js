// Photos: pick a file, resize to JPEG, store full + thumbnail in object storage, render by path.
import { server } from '../mock/server.js?v=5f27cea396';
import { Auth } from './auth.js?v=5f27cea396';
import { esc } from './dom.js?v=5f27cea396';

const BUCKET = 'user-photos';
const cache = new Map(); // path → object URL

const FULL_EDGE = 1600;
const THUMB_EDGE = 300;

export const Images = {
  /** Open a file chooser (camera when `capture`). Resolves to a File or null. */
  pick({ capture = false, multiple = false } = {}) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = multiple;
      if (capture) input.capture = 'environment';
      input.onchange = () => resolve(multiple ? [...input.files] : input.files[0] || null);
      input.oncancel = () => resolve(multiple ? [] : null);
      input.click();
    });
  },

  loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that image.'));
      img.src = url;
    });
  },

  toJpeg(img, maxEdge, quality = 0.85) {
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image.'))), 'image/jpeg', quality));
  },

  /**
   * File → { full, thumb, preview } blobs plus a preview URL for the UI.
   * opts.edit (mặc định true): mở trình sửa ảnh (crop, xoay, màu) trước khi lưu. Nhiều ảnh một lượt thì truyền { edit: false }.
   */
  async fromFile(file, thumbEdge = THUMB_EDGE, { edit = true } = {}) {
    if (edit) file = await (await import('../ui/photo-editor.js')).editPhoto(file);
    const url = URL.createObjectURL(file);
    try {
      const img = await this.loadImage(url);
      const [full, thumb] = await Promise.all([this.toJpeg(img, FULL_EDGE), this.toJpeg(img, thumbEdge, 0.7)]);
      return { full, thumb, preview: URL.createObjectURL(thumb) };
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  /** Store both sizes; returns the paths to keep on the row. */
  async save(kind, id, { full, thumb }) {
    const base = `${Auth.userId()}/${kind}/${id}`;
    const imagePath = `${base}.jpg`;
    const thumbnailPath = `${base}_thumb.jpg`;
    try {
      if (full) await server.putObject(BUCKET, imagePath, full);
      await server.putObject(BUCKET, thumbnailPath, thumb);
    } catch (e) {
      throw new Error(`Photo upload failed: ${e.message || e}`);
    }
    return { imagePath: full ? imagePath : null, thumbnailPath };
  },

  async remove(path) {
    if (path) await server.deleteObject(BUCKET, path);
  },

  /** The stored bytes for a path (or null). Used to copy a photo. */
  async blob(path) {
    if (!path) return null;
    return (await server.getObject(BUCKET, path)) || null;
  },

  /** Resolve a storage path (or a data/http URL) to something an <img> can load. */
  async url(path) {
    if (!path) return null;
    if (/^(data:|https?:|blob:)/.test(path)) return path;
    if (cache.has(path)) return cache.get(path);
    const blob = await server.getObject(BUCKET, path);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    cache.set(path, url);
    return url;
  },

  /** Markup for a lazily resolved image; call `Images.hydrate(root)` after inserting it. */
  tag(path, { alt = '' } = {}) {
    return path ? `<img data-path="${esc(path)}" alt="${esc(alt)}" loading="lazy">` : '';
  },

  async hydrate(root) {
    await Promise.all([...root.querySelectorAll('img[data-path]')].map(async (img) => {
      const url = await this.url(img.dataset.path).catch(() => null);
      if (url) img.src = url;
      else img.remove();
    }));
  },
};
