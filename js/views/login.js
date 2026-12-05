// Sign in with a login id and password. No third-party sign-in. Accounts are created here (when the
// administrator allows sign-up) or on the Admin page.
import { reloadApp } from '../core/dom.js?v=690fc6dd42';
import { LANDING } from '../core/router.js?v=690fc6dd42';
import { Auth } from '../core/auth.js?v=690fc6dd42';
import { toast, confirmDialog } from '../ui/overlay.js?v=690fc6dd42';
import { FolderBackup } from '../core/folder-backup.js?v=690fc6dd42';
import { server } from '../mock/server.js?v=690fc6dd42';
import { DriveSync } from '../core/drive-sync.js?v=690fc6dd42';
import { mount } from './support.js?v=690fc6dd42';

export const LoginView = {
  async render() {
    const host = mount('login', { narrow: true });
    let signUp = false;
    let busy = false;
    const state = await Auth.signupState().catch(() => ({ firstRun: false, allowed: false }));
    // Máy chưa có tài khoản nào: không cho tạo tài khoản ở đây (2026-12-03, chủ dự án không muốn ai tạo tài khoản).
    // Chỉ nạp tài khoản có sẵn từ Google Drive hoặc thư mục sao lưu. Lối thoát cho lần cài đầu tiên: thêm ?setup=1 vào địa chỉ.
    const setup = new URLSearchParams(window.location.search).get('setup') === '1';
    const noAccounts = state.firstRun && !setup;
    signUp = state.firstRun && setup;

    host.innerHTML = `
      <div class="login">
        <img class="login-logo" src="img/brand-logo.png?v=2" alt="MENGOOMS">
        <div class="login-subtitle">Your pottery log</div>
        <div class="login-form">
          ${noAccounts ? `<div class="callout" id="no-accounts"><span><strong>No account on this device yet</strong>
            <span class="caption">Accounts are created by the administrator. If you already have one, load it from your Google Drive below.</span></span></div>` : ''}
          <form id="login-form" novalidate class="${noAccounts ? 'hidden' : ''}">
            <div class="callout ${state.firstRun && !noAccounts ? '' : 'hidden'}" id="first-run"><span><strong>Create the first account</strong>
              <span class="caption">It becomes the administrator and can add other users.</span></span></div>
            <div class="form-group"><input type="text" class="form-input" name="login" placeholder="Login id" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
            <div class="form-group"><input type="password" class="form-input" name="password" placeholder="Password" autocomplete="current-password"></div>
            <div class="form-group ${signUp ? '' : 'hidden'}" id="confirm-group"><input type="password" class="form-input" name="confirm" placeholder="Repeat password" autocomplete="new-password"></div>
            <div class="form-group hidden" id="code-group"><input type="text" class="form-input" name="code" placeholder="6-digit code or recovery code" autocomplete="one-time-code" inputmode="text" autocapitalize="none" spellcheck="false"></div>
            <div class="form-error hidden" id="login-error" role="alert"></div>
            <button type="submit" class="btn btn-primary btn-block" id="submit" style="margin-top:8px">${signUp ? 'Create Account' : 'Sign In'}</button>
            <div class="login-switch ${state.allowed && !state.firstRun ? '' : 'hidden'}"><button type="button" id="toggle">Don't have an account? Sign up</button></div>
            <div class="login-footer ${state.allowed || state.firstRun ? 'hidden' : ''}"><p>New accounts are created by the administrator.</p></div>
          </form>
          ${(state.allowed || state.firstRun) && DriveSync.supported() ? `<div class="login-switch"><button type="button" id="from-drive">Already have an account? Find it in my Google Drive</button></div>` : ''}
          ${(state.allowed || state.firstRun) && FolderBackup.supported() ? `<div class="login-switch"><button type="button" id="from-folder">Already have an account on another device? Load it from your backup folder</button></div>` : ''}
          <div class="login-switch"><button type="button" id="reload-app">Reload app</button></div>
          <div class="login-footer"><p>Your data is saved in this browser, separately for each account.</p></div>
        </div>
      </div>`;

    const error = host.querySelector('#login-error');
    const submit = host.querySelector('#submit');
    const confirmGroup = host.querySelector('#confirm-group');
    const showError = (msg) => { error.textContent = msg; error.classList.toggle('hidden', !msg); };
    const setBusy = (on) => { busy = on; host.querySelectorAll('button').forEach((b) => { b.disabled = on; }); };

    host.querySelector('#toggle').onclick = () => {
      signUp = !signUp;
      submit.textContent = signUp ? 'Sign Up' : 'Sign In';
      confirmGroup.classList.toggle('hidden', !signUp);
      host.querySelector('#toggle').textContent = signUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up";
      host.querySelector('[name=password]').autocomplete = signUp ? 'new-password' : 'current-password';
      showError('');
    };

    host.querySelector('#reload-app').onclick = () => reloadApp();
    const fromDrive = host.querySelector('#from-drive');
    const runDrive = async () => {
      if (busy) return;
      showError('');
      setBusy(true);
      const label = fromDrive.textContent;
      const status = (t) => { fromDrive.textContent = t || label; };
      try {
        status('Reading your Google Drive…');
        const logins = await DriveSync.listAccounts();
        if (!logins.length) throw new Error('No MENGOOMS account was found in this Google Drive. On your old device open Settings > Backup history and turn on Google Drive first.');
        const typed = host.querySelector('[name=login]').value.trim().toLowerCase();
        const pick = logins.length === 1 ? logins[0] : logins.find((l) => l.toLowerCase() === typed);
        if (!pick) throw new Error(`Found: ${logins.join(', ')}. Type your login id above, then try again.`);
        status('Reading the account…');
        const { data, record, photoFiles } = await DriveSync.inspectAccount(pick);
        status();
        if (!(await confirmDialog(`Add "${pick}" to this browser?`, `Your records and ${photoFiles.length} photo files are loaded from Google Drive. Then sign in with the same password${record.totp?.enabled ? ' and your authenticator code' : ''}. Live backup to Drive stays on.`, 'Add Account'))) { setBusy(false); return; }
        const photos = await DriveSync.downloadPhotos(photoFiles, (n, total) => status(`Downloading photos ${n}/${total}…`));
        status('Saving the account…');
        const done = await server.importAccount(record, data, photos);
        try { await DriveSync.adopt(done.id); } catch { /* tài khoản đã vào, chỉ bật sao lưu nền thất bại: bật lại ở Settings > Backup history */ }
        status();
        host.querySelector('[name=login]').value = done.login;
        host.querySelector('#login-form').classList.remove('hidden'); // máy trống: giờ có tài khoản rồi, hiện form đăng nhập
        host.querySelector('#no-accounts')?.classList.add('hidden');
        // Tài khoản đã có: chuyển form sang chế độ Sign In (không để "Create Account" như trước).
        signUp = false;
        submit.textContent = 'Sign In';
        confirmGroup.classList.add('hidden');
        host.querySelector('#first-run').classList.add('hidden');
        host.querySelector('[name=password]').autocomplete = 'current-password';
        setBusy(false);
        toast(`Account added with ${done.records} records. Now sign in.`, 6000);
        host.querySelector('[name=password]').focus();
      } catch (err) {
        status();
        showError(err.message);
        setBusy(false);
      }
    };
    if (fromDrive) {
      fromDrive.onclick = runDrive;
      if (DriveSync.takeLoginResume()) runDrive(); // Google just sent the person back: carry on
      // Google có thể trả về sau khi màn này đã mở (cờ đến muộn): nghe thêm sự kiện từ drive-sync.
      const onResume = () => {
        if (!host.isConnected) { window.removeEventListener('mengooms-drive-resume', onResume); return; }
        if (DriveSync.takeLoginResume()) runDrive();
      };
      window.addEventListener('mengooms-drive-resume', onResume);
    }

    const fromFolder = host.querySelector('#from-folder');
    if (fromFolder) fromFolder.onclick = async () => {
      if (busy) return;
      showError('');
      let dir;
      try { dir = await window.showDirectoryPicker({ id: 'mengooms-restore', mode: 'read' }); } catch (e) { if (e.name === 'AbortError') return; return showError(e.message); }
      setBusy(true);
      try {
        const { data, photos, record } = await FolderBackup.readFolder(dir, '');
        if (!record) throw new Error('This backup has no account file. On your old device open Settings > Backup history and tap Back up now, then try again.');
        if (!(await confirmDialog(`Add "${record.login}" to this browser?`, `Your records and ${photos.length} photo files are loaded too. Then sign in with the same password${record.totp?.enabled ? ' and your authenticator code' : ''}.`, 'Add Account'))) { setBusy(false); return; }
        const done = await server.importAccount(record, data, photos);
        host.querySelector('[name=login]').value = done.login;
        host.querySelector('#login-form').classList.remove('hidden'); // máy trống: giờ có tài khoản rồi, hiện form đăng nhập
        host.querySelector('#no-accounts')?.classList.add('hidden');
        // Tài khoản đã có: chuyển form sang chế độ Sign In (không để "Create Account" như trước).
        signUp = false;
        submit.textContent = 'Sign In';
        confirmGroup.classList.add('hidden');
        host.querySelector('#first-run').classList.add('hidden');
        host.querySelector('[name=password]').autocomplete = 'current-password';
        setBusy(false);
        showError('');
        toast(`Account added with ${done.records} records. Now sign in.`, 6000);
        host.querySelector('[name=password]').focus();
      } catch (err) {
        showError(err.message);
        setBusy(false);
      }
    };

    host.querySelector('#login-form').onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      const { login, password, confirm, code } = e.target.elements;
      if (!login.value.trim() || !password.value) return showError('Please enter your login id and password.');
      if (signUp && password.value !== confirm.value) return showError('The two passwords do not match.');
      showError('');
      setBusy(true);
      try {
        if (signUp) {
          await Auth.signUpWithEmail(login.value, password.value);
          toast('Welcome to MENGOOMS!');
        } else {
          await Auth.signInWithEmail(login.value, password.value, code.value);
        }
        window.location.hash = LANDING;
      } catch (err) {
        showError(err.message);
        setBusy(false);
        if (err.code === 'MFA_REQUIRED' || err.code === 'MFA_INVALID') {
          host.querySelector('#code-group').classList.remove('hidden');
          code.focus();
        }
      }
    };
  },
};
