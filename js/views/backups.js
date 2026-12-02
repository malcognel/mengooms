// Backup history: a snapshot of the account's data is saved a few seconds after every change.
// Restore a snapshot, back up now, download a file, or restore from a file.
// `#backups` is your own history; `#backups/<id>` is another account's (administrators only).
import { esc } from '../core/dom.js';
import { Auth } from '../core/auth.js';
import { Router } from '../core/router.js';
import { server } from '../mock/server.js';
import { icon } from '../ui/icons.js';
import { openMenu, closeMenu, confirmDialog, toast } from '../ui/overlay.js';
import { FolderBackup } from '../core/folder-backup.js';
import { DriveSync } from '../core/drive-sync.js';
import { mount, loadingHtml, errorHtml, backHeader, bindBack } from './support.js';

const REASONS = { auto: 'Automatic', manual: 'Manual', 'before restore': 'Before a restore', 'before import': 'Before a file import' };
const POLL_MS = 5000;

let host = null;
let me = null;
let target = '';
let targetName = '';
let timer = null;
let lastTop = '';
let folder = null; // folder copy status (own account only)
let drive = null; // Google Drive copy status (own account only)

const when = (iso) => new Date(iso).toLocaleString();
const size = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

function summary(m) {
  const top = Object.entries(m.counts || {}).filter(([k, n]) => n && k !== 'preferences' && k !== 'app_identity').sort((a, b) => b[1] - a[1]).slice(0, 3);
  return top.length ? top.map(([k, n]) => `${n} ${k.replace(/_/g, ' ')}`).join(', ') : 'no records';
}

function saveFile(data, label) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `mengooms-${targetName || 'account'}-${label || stamp}.json`.replace(/[^\w.\-]+/g, '_');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function loadFolder() {
  folder = target === me.id ? await FolderBackup.status(me.id) : null;
  drive = target === me.id ? await DriveSync.status(me.id) : null;
}

async function guarded(fn) {
  try { await fn(); } catch (e) { toast(e.message, 5000); }
}

async function restore(m) {
  if (!(await confirmDialog('Restore this backup?', `Your data goes back to ${when(m.at)}. The data you have now is saved as a backup first, so you can undo this.`, 'Restore', true))) return;
  await guarded(async () => {
    await server.backups.restore(me.id, target, m.id);
    toast('Restored. Reloading…');
    setTimeout(() => window.location.reload(), 600);
  });
}

function driveHtml() {
  if (!drive) return '';
  const idRow = `<div class="row"><span class="grow"><label class="field-label" for="gd-id">GOOGLE CLIENT ID</label><input class="field" id="gd-id" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="123-abc.apps.googleusercontent.com" value="${esc(DriveSync.clientId())}"></span><button type="button" class="btn btn-sm" id="gd-save">Save</button></div>`;
  const state = !drive.configured ? 'Not set up' : drive.on ? (drive.last_error ? 'Needs attention' : 'Active') : 'Off';
  const rows = !drive.configured ? '' : !drive.on
    ? `<button type="button" class="row row-link row-btn" id="gd-on"><span class="grow">Turn on and sign in to Google</span>${icon('chevronRight', 14)}</button>`
    : `${drive.last_error || !drive.connected ? `<button type="button" class="row row-link row-btn" id="gd-re"><span class="grow">Reconnect to Google</span>${icon('chevronRight', 14)}</button>` : ''}
       <button type="button" class="row row-link row-btn" id="gd-pull"><span class="grow">Get changes from Drive now</span>${icon('chevronRight', 14)}</button>
       <button type="button" class="row row-link row-btn" id="gd-now"><span class="grow">Copy to Drive now</span>${icon('chevronRight', 14)}</button>
       <button type="button" class="row row-btn row-danger" id="gd-off">Stop copying</button>`;
  return `<div class="section" style="margin-top:16px"><div class="section-title">Google Drive</div><div class="group">
      <div class="row"><span class="grow"><span>${esc(state)}</span><span class="caption">${drive.last_error ? `Problem: ${esc(drive.last_error)}` : drive.last_at ? `Last copied ${esc(when(drive.last_at))}` : 'Nothing copied yet'}</span></span></div>
      ${rows}${idRow}</div>
      <div class="section-footer">Keeps your account, records and photos in a hidden area of your own Google Drive that only this app can open. After that you can sign in on any browser with "Find it in my Google Drive". Changes made on other devices are merged in about once a minute and when you open the app; the newest edit of each record wins. Google asks you to reconnect now and then; copying pauses until you tap Reconnect.</div></div>`;
}

function folderHtml() {
  if (!folder) return '';
  if (!folder.supported) {
    return `<div class="section" style="margin-top:16px"><div class="section-title">Copy to a folder</div><div class="callout">${icon('info', 18)}<span><strong>Not available in this browser</strong>
      <span class="caption">Use Chrome or Edge on a computer to copy your backups into a folder, for example one inside Google Drive.</span></span></div></div>`;
  }
  const label = { none: 'Not set up', granted: `Active · ${folder.name}`, prompt: `Needs permission · ${folder.name}`, denied: `Blocked · ${folder.name}` }[folder.state];
  const rows = folder.state === 'none'
    ? `<button type="button" class="row row-link row-btn" id="fd-choose"><span class="grow">Choose a folder</span>${icon('chevronRight', 14)}</button>`
    : `${folder.state !== 'granted' ? `<button type="button" class="row row-link row-btn" id="fd-allow"><span class="grow">Allow access again</span>${icon('chevronRight', 14)}</button>` : ''}
       <button type="button" class="row row-link row-btn" id="fd-choose"><span class="grow">Choose another folder</span>${icon('chevronRight', 14)}</button>
       <button type="button" class="row row-btn row-danger" id="fd-stop">Stop copying</button>`;
  return `<div class="section" style="margin-top:16px"><div class="section-title">Copy to a folder</div><div class="group">
      <div class="row"><span class="grow"><span>${esc(label)}</span><span class="caption">${folder.last_error ? `Problem: ${esc(folder.last_error)}` : folder.last_at ? `Last copied ${esc(when(folder.last_at))}` : 'Nothing copied yet'}</span></span></div>
      ${rows}</div>
      <div class="section-footer">After each snapshot the app also writes your records and photos into this folder, in a sub-folder named after your login id. Pick a folder inside Google Drive to keep the copy off this browser. The files are readable by anyone who can open that folder. The browser may ask permission again after you restart it.</div></div>`;
}

function draw(items) {
  const own = target === me.id;
  lastTop = items[0]?.id || '';
  const latest = items[0];
  host.innerHTML = `${backHeader(own ? 'Settings' : 'Administration', own ? '#settings' : '#admin')}
    <div class="page-header"><h1 class="page-title">Backup history</h1></div>
    ${own ? '' : `<div class="caption" style="margin:-8px 0 12px">Account: <strong>${esc(targetName)}</strong></div>`}
    <div class="callout">${icon('info', 18)}<span><strong>Live backup is on</strong>
      <span class="caption">${latest ? `Last saved ${esc(when(latest.at))}. ` : 'Nothing saved yet. '}A snapshot is saved a few seconds after each change. Photos are not copied, only the records that point to them.
      Snapshots stay in this browser, so download a file now and then.</span></span></div>
    <div class="group">
      <button type="button" class="row row-link row-btn" id="bk-now"><span class="grow">Back up now</span>${icon('chevronRight', 14)}</button>
      <button type="button" class="row row-link row-btn" id="bk-download"><span class="grow">Download a backup file</span>${icon('chevronRight', 14)}</button>
      <button type="button" class="row row-link row-btn" id="bk-import"><span class="grow">Restore from a file</span>${icon('chevronRight', 14)}</button>
      ${own && FolderBackup.supported() ? `<button type="button" class="row row-link row-btn" id="bk-folder"><span class="grow"><span>Restore from a folder</span><span class="caption">Records and photos, for example when you move to a new device</span></span>${icon('chevronRight', 14)}</button>` : ''}
    </div>
    <input type="file" id="bk-file" accept="application/json,.json" hidden>
    ${own ? driveHtml() + folderHtml() : ''}
    <div class="section"><div class="section-title">Snapshots (${items.length})</div>
      ${items.length ? `<div class="group">${items.map((m) => `<div class="row">
        <span class="grow"><span>${esc(when(m.at))}</span><span class="caption">${esc(REASONS[m.reason] || m.reason)} · ${esc(summary(m))} · ${size(m.bytes || 0)}</span></span>
        <button type="button" class="icon-link" data-more="${esc(m.id)}" aria-label="Options for the backup of ${esc(when(m.at))}">${icon('chevrons', 16)}</button></div>`).join('')}</div>`
      : '<div class="caption">Nothing yet. Make a change, or tap Back up now.</div>'}</div>`;

  bindBack(host, (h) => Router.navigate(h));
  host.querySelector('#bk-now').onclick = () => guarded(async () => { await server.backups.snapshot(me.id, target); toast('Backed up.'); BackupsView.refresh(true); });
  host.querySelector('#bk-download').onclick = () => guarded(async () => saveFile(await server.backups.exportFile(me.id, target, '')));
  const file = host.querySelector('#bk-file');
  host.querySelector('#bk-import').onclick = () => file.click();
  file.onchange = () => guarded(async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { throw new Error('That file is not a MENGOOMS backup.'); }
    if (!(await confirmDialog('Restore from this file?', 'Your records are replaced by the ones in the file. The data you have now is saved as a backup first.', 'Restore', true))) return;
    await server.backups.importFile(me.id, target, data);
    toast('Restored. Reloading…');
    setTimeout(() => window.location.reload(), 600);
  });
  const gd = (id, fn) => { const b = host.querySelector(`#${id}`); if (b) b.onclick = () => guarded(async () => { await fn(); await loadFolder(); BackupsView.refresh(true); }); };
  gd('gd-save', async () => { DriveSync.setClientId(host.querySelector('#gd-id').value); toast('Saved.'); });
  gd('gd-on', async () => { toast((await DriveSync.enable(me.id)) ? 'Copied to Google Drive. Live copying is on.' : 'Turned on, but the first copy failed. See the problem shown.'); });
  gd('gd-re', async () => { toast((await DriveSync.reconnect(me.id)) ? 'Reconnected.' : 'Could not copy. See the problem shown.'); });
  gd('gd-pull', async () => {
    const r = await DriveSync.pull(me.id, true);
    const where = r.empty ? `Drive has no copy for "${me.email}".` : `Drive copy: ${r.remote_total} records, saved ${when(r.remote_exported)}. This device now: ${r.local_total}.`;
    const who = `Accounts in Drive: ${(r.accounts || []).join(', ') || 'none'}.`;
    const got = r.added || r.updated ? ` Merged ${r.added} new and ${r.updated} changed, ${r.photos} photos. Reloading…` : ' Nothing to merge.';
    toast(`${where}${got} ${who}`, 12000);
    if (r.added || r.updated) setTimeout(() => window.location.reload(), 6000);
  });
  gd('gd-now', async () => { toast((await DriveSync.syncNow(me.id)) ? 'Copied.' : 'Could not copy. Tap Reconnect.'); });
  gd('gd-off', async () => { await DriveSync.stop(me.id); toast('Stopped. The files already in Drive stay.'); });
  const fd = (id, fn) => { const b = host.querySelector(`#${id}`); if (b) b.onclick = () => guarded(async () => { await fn(); await loadFolder(); BackupsView.refresh(true); }); };
  fd('fd-choose', async () => { try { await FolderBackup.choose(me.id); toast('Folder set. Copying now.'); } catch (e) { if (e.name !== 'AbortError') throw e; } });
  fd('fd-allow', async () => { toast((await FolderBackup.allow(me.id)) ? 'Copying resumed.' : 'Access was not granted.'); });
  fd('fd-stop', async () => { await FolderBackup.stop(me.id); toast('Stopped. The files already in the folder stay.'); });
  const fromFolder = host.querySelector('#bk-folder');
  if (fromFolder) fromFolder.onclick = () => guarded(async () => {
    let dir;
    try { dir = await window.showDirectoryPicker({ id: 'mengooms-restore', mode: 'read' }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
    const { data, photos } = await FolderBackup.readFolder(dir, me.email);
    const records = Object.entries(data.tables || {}).filter(([k]) => !/preferences|app_identity/.test(k)).reduce((n, [, rows]) => n + (Array.isArray(rows) ? rows.filter((r) => !r.deleted_at).length : 0), 0);
    if (!(await confirmDialog('Restore from this folder?', `${records} records and ${photos.length} photo files from ${when(data.exported_at || new Date().toISOString())}. Your records are replaced. The data you have now is saved as a backup first.`, 'Restore', true))) return;
    const done = await server.backups.importFile(me.id, target, data, photos);
    toast(`Restored ${done.total} records and ${done.photos} photos. Reloading…`);
    setTimeout(() => window.location.reload(), 900);
  });
  host.querySelectorAll('[data-more]').forEach((b) => {
    b.onclick = () => {
      const m = items.find((x) => x.id === b.dataset.more);
      openMenu(b, [{ items: [
        { label: 'Restore this backup', onSelect: () => restore(m) },
        { label: 'Download this backup', onSelect: () => guarded(async () => saveFile(await server.backups.exportFile(me.id, target, m.id), m.at.slice(0, 16).replace(/[-:T]/g, ''))) },
        { label: 'Delete this backup', destructive: true, onSelect: () => guarded(async () => { await server.backups.remove(me.id, target, m.id); BackupsView.refresh(true); }) },
      ] }]);
    };
  });
}

export const BackupsView = {
  async render(param) {
    host = mount('backups', { narrow: true });
    host.innerHTML = loadingHtml();
    clearInterval(timer);
    try {
      me = await Auth.me();
      if (!me) { Router.navigate('#login'); return; }
      target = param || me.id;
      if (target !== me.id && me.role !== 'admin') { toast('Only an administrator can open that page.'); Router.navigate('#backups'); return; }
      targetName = target === me.id ? me.email : (await server.admin.whoami(target))?.email || '';
      await loadFolder();
      draw(await server.backups.list(me.id, target));
      timer = setInterval(() => this.refresh(false), POLL_MS);
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render(param);
    }
  },

  /** Redraw when a new snapshot appeared (or when `force`). Leaves open menus and sheets alone. */
  async refresh(force) {
    if (!host || document.querySelector('.sheet-backdrop,.menu,.dialog-backdrop')) return;
    try {
      const items = await server.backups.list(me.id, target);
      if (force) await loadFolder();
      if (force || (items[0]?.id || '') !== lastTop) draw(items);
    } catch { /* keep what is shown */ }
  },

  cleanup() { clearInterval(timer); timer = null; closeMenu(); host = null; },
};
