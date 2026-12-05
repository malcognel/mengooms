// Helpers every view shares: mounting a section, and the loading / empty / error states.
import { esc } from '../core/dom.js?v=27fc2a3c5e';
import { icon } from '../ui/icons.js?v=27fc2a3c5e';

/** Get (or create) the `<section class="view">` for a route and show it. */
export function mount(id, { narrow = false, feed = false } = {}) {
  let host = document.getElementById(`view-${id}`);
  if (!host) {
    host = document.createElement('section');
    host.id = `view-${id}`;
    host.className = 'view hidden';
    document.getElementById('app').append(host);
  }
  host.classList.toggle('view--narrow', narrow);
  host.classList.toggle('view--feed', feed);
  host.classList.remove('hidden');
  return host;
}

export const loadingHtml = () => '<div class="loading"><div class="spinner"></div></div>';

export function emptyHtml({ icon: name = 'circle', title, text = '', action = '' }) {
  return `<div class="empty-state">${icon(name, 40)}<div class="empty-state-title">${esc(title)}</div>${text ? `<div class="empty-state-text">${esc(text)}</div>` : ''}${action}</div>`;
}

/** Error state with a retry button (`data-act="retry"`). */
export function errorHtml(error, title = "Couldn't load this") {
  const offline = error?.offline || !navigator.onLine;
  return `<div class="empty-state">${icon(offline ? 'wifiSlash' : 'warn', 40)}
    <div class="empty-state-title">${esc(offline ? "You're offline" : title)}</div>
    <div class="empty-state-text">${esc(offline ? 'Check your connection and try again.' : error?.message || 'Something went wrong.')}</div>
    <button type="button" class="btn btn-primary btn-sm" data-act="retry">Try Again</button></div>`;
}

/** Page header with a back link: used by detail, settings-style and form pages. */
export function backHeader(label, hash, right = '') {
  return `<div class="detail-header"><button type="button" class="btn-back" data-back="${hash}">&larr; ${esc(label)}</button><div class="page-actions">${right}</div></div>`;
}

export function bindBack(host, navigate) {
  const b = host.querySelector('[data-back]');
  if (b) b.onclick = () => navigate(b.dataset.back);
}
