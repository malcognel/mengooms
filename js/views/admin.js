// Administration: who can sign in, and what each account may do. Only administrators get here.
// The accounts live in this browser (see js/mock/accounts.js), so this page manages this browser's users.
import { esc, fmtDateTime } from '../core/dom.js?v=4f21007003';
import { Auth } from '../core/auth.js?v=4f21007003';
import { Router } from '../core/router.js?v=4f21007003';
import { server } from '../mock/server.js?v=4f21007003';
import { icon } from '../ui/icons.js?v=4f21007003';
import { openSheet, openMenu, closeMenu, confirmDialog, toast } from '../ui/overlay.js?v=4f21007003';
import { segmented, bindSegmented, selectField } from '../ui/controls.js?v=4f21007003';
import { mount, loadingHtml, errorHtml, backHeader, bindBack } from './support.js?v=4f21007003';

let host = null;
let me = null;

const when = (iso) => (iso ? fmtDateTime(iso) : 'never');

function badges(u) {
  return [
    u.role === 'admin' ? '<span class="badge badge--cobalt">Admin</span>' : '',
    u.disabled ? '<span class="badge badge--danger">Disabled</span>' : '',
    u.two_factor ? '<span class="badge badge--sage">2-step</span>' : '',
    u.id === me.id ? '<span class="badge badge--muted">You</span>' : '',
  ].join(' ');
}

async function run(fn) {
  try { await fn(); } catch (e) { toast(e.message, 5000); }
  AdminView.render();
}

function newUserSheet() {
  return new Promise((resolve) => {
    openSheet({
      title: 'New User', confirmLabel: 'Create',
      body: `<div class="field-group">
        <div><label class="field-label" for="au-login">LOGIN ID</label><input class="field" id="au-login" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. lam"></div>
        <div><label class="field-label" for="au-pass">PASSWORD</label><input class="field" id="au-pass" type="text" autocomplete="off" placeholder="At least 6 characters"></div>
        <div><label class="field-label" for="au-role">ROLE</label>${selectField('au-role', ['User', 'Admin'], 'User')}</div>
        <div class="caption">The password is shown here so you can give it to the person. They can keep using it, and you can reset it later.</div>
      </div>`,
      onCancel: () => resolve(false),
      async onConfirm(sheet) {
        const q = (id) => sheet.el.querySelector(`#${id}`);
        try {
          await server.admin.createUser(me.id, q('au-login').value, q('au-pass').value, q('au-role').value.toLowerCase());
          toast('User created.');
          resolve(true);
          return true;
        } catch (e) { toast(e.message, 5000); return false; }
      },
    });
  });
}

function passwordSheet(u) {
  openSheet({
    title: 'Reset Password', confirmLabel: 'Save',
    body: `<div class="field-group">
      <div class="caption">New password for <strong>${esc(u.email)}</strong>.</div>
      <div><label class="field-label" for="ap-pass">NEW PASSWORD</label><input class="field" id="ap-pass" type="text" autocomplete="off" placeholder="At least 6 characters"></div></div>`,
    async onConfirm(sheet) {
      try {
        await server.admin.setPassword(me.id, u.id, sheet.el.querySelector('#ap-pass').value);
        toast('Password changed.');
        return true;
      } catch (e) { toast(e.message, 5000); return false; }
    },
  });
}

function userMenu(anchor, u) {
  const self = u.id === me.id;
  openMenu(anchor, [
    { items: [
      { label: 'Reset password', onSelect: () => passwordSheet(u) },
      { label: 'View backups', onSelect: () => Router.navigate(`#backups/${u.id}`) },
      ...(u.two_factor ? [{ label: 'Turn off 2-step verification', onSelect: async () => {
        if (await confirmDialog(`Turn off 2-step verification for "${u.email}"?`, 'Do this only if they lost their phone and recovery codes. They can turn it on again.', 'Turn Off', true)) run(() => server.admin.resetTwoFactor(me.id, u.id));
      } }] : []),
    ] },
    { items: [
      { label: u.role === 'admin' ? 'Make regular user' : 'Make administrator', onSelect: () => run(() => server.admin.setRole(me.id, u.id, u.role === 'admin' ? 'user' : 'admin')) },
      ...(self ? [] : [{ label: u.disabled ? 'Enable account' : 'Disable account', onSelect: () => run(() => server.admin.setDisabled(me.id, u.id, !u.disabled)) }]),
    ] },
    ...(self ? [] : [{ items: [{ label: 'Delete account and data', destructive: true, onSelect: async () => {
      if (!(await confirmDialog(`Delete "${u.email}"?`, `This permanently deletes the account, its ${u.records} records, its photos and all its backups from this browser. This cannot be undone.`, 'Delete', true))) return;
      run(() => server.admin.deleteUser(me.id, u.id));
    } }] }]),
  ]);
}

function draw({ users, allowSignup }) {
  host.innerHTML = `${backHeader('Settings', '#settings')}
    <div class="page-header"><h1 class="page-title">Administration</h1>
      <button type="button" class="btn btn-primary btn-sm" id="ad-add">${icon('plus', 14)} User</button></div>
    <div class="callout">${icon('info', 18)}<span><strong>Accounts are kept in this browser</strong>
      <span class="caption">Each account has its own data and backup history. Another browser or device has its own list of users.</span></span></div>
    <div class="section"><div class="section-title">Users (${users.length})</div><div class="group">
      ${users.map((u) => `<div class="row">
        <span class="grow"><span>${esc(u.email)} ${badges(u)}</span>
          <span class="caption">${u.records} records · ${u.backups} backups · created ${esc(when(u.created_at))} · last sign-in ${esc(when(u.last_sign_in_at))}</span></span>
        <button type="button" class="icon-link" data-more="${esc(u.id)}" aria-label="Options for ${esc(u.email)}">${icon('dotsThree', 20)}</button></div>`).join('')}</div></div>
    <div class="section"><div class="section-title">Sign up</div><div class="group"><div class="row">${segmented('ad-signup', [{ value: 'open', label: 'Anyone can sign up' }, { value: 'closed', label: 'Admin creates users' }], allowSignup ? 'open' : 'closed', 'segmented--full')}</div></div>
      <div class="section-footer">When sign-up is closed, the sign-in page has no Sign up link and only you can add users.</div></div>`;
  bindBack(host, (h) => Router.navigate(h));
  host.querySelector('#ad-add').onclick = async () => { if (await newUserSheet()) AdminView.render(); };
  host.querySelectorAll('[data-more]').forEach((b) => { b.onclick = () => userMenu(b, users.find((u) => u.id === b.dataset.more)); });
  bindSegmented(host, 'ad-signup', (v) => run(() => server.admin.setSignupAllowed(me.id, v === 'open')));
}

export const AdminView = {
  async render() {
    host = mount('admin', { narrow: true });
    host.innerHTML = loadingHtml();
    try {
      me = await Auth.me();
      if (!me || me.role !== 'admin') { toast('Only an administrator can open that page.'); Router.navigate('#settings'); return; }
      draw(await server.admin.users(me.id));
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render();
    }
  },
  cleanup() { closeMenu(); host = null; },
};
