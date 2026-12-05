// Two-step verification screens: set it up with an authenticator app (Google Authenticator and similar),
// turn it off, and get new recovery codes. The codes are checked in this browser; see js/mock/totp.js.
import { esc } from '../core/dom.js?v=806766a2bf';
import { Auth } from '../core/auth.js?v=806766a2bf';
import { server } from '../mock/server.js?v=806766a2bf';
import { qrSvg } from './qr.js?v=806766a2bf';
import { openSheet, toast } from './overlay.js?v=806766a2bf';

const groups = (secret) => secret.replace(/(.{4})/g, '$1 ').trim();

function recoveryHtml(codes) {
  return `<div class="field-group">
    <div class="callout"><span><strong>Save your recovery codes</strong>
      <span class="caption">Each code works once if you lose your phone. They are shown only now. Keep them somewhere safe, not in this browser.</span></span></div>
    <div class="tf-codes" id="tf-codes">${codes.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
    <div class="photo-buttons">
      <button type="button" class="photo-btn" id="tf-copy"><span>Copy</span></button>
      <button type="button" class="photo-btn" id="tf-save"><span>Save as file</span></button>
    </div></div>`;
}

function bindRecovery(el, codes) {
  const text = `MENGOOMS recovery codes for ${Auth.email()}\nEach code works once.\n\n${codes.join('\n')}\n`;
  el.querySelector('#tf-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast('Copied.'); } catch { toast('Could not copy. Save as a file instead.'); }
  };
  el.querySelector('#tf-save').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'mengooms-recovery-codes.txt';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

/** Turn on: scan the QR code, type the first code, then save the recovery codes. Resolves true when it ended up on. */
function setup() {
  return new Promise((resolve) => {
    let secret = '';
    let phase = 'scan';
    let on = false;
    openSheet({
      title: 'Two-Step Verification', confirmLabel: 'Turn On', confirmDiscard: false, size: 'large',
      body: '<div class="loading"><div class="spinner"></div></div>',
      async onMount(el, sheet) {
        sheet.setConfirmEnabled(false);
        try {
          const begin = await server.security.begin(Auth.userId());
          secret = begin.secret;
          el.querySelector('.sheet-body').innerHTML = `<div class="field-group">
            <div class="caption">1. Open Google Authenticator (or another authenticator app) and add an account by scanning this code.</div>
            <div class="tf-qr">${qrSvg(begin.uri, { scale: 5 })}</div>
            <div class="caption">Cannot scan? Choose "Enter a setup key" in the app and type this key (time based):</div>
            <div class="tf-key" id="tf-key">${esc(groups(secret))}</div>
            <div><label class="field-label" for="tf-code">2. TYPE THE 6-DIGIT CODE FROM THE APP</label>
              <input class="field" id="tf-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></div></div>`;
          const code = el.querySelector('#tf-code');
          code.oninput = () => sheet.setConfirmEnabled(/^\d{6}$/.test(code.value.replace(/\s+/g, '')));
          code.focus();
        } catch (e) {
          toast(e.message, 5000);
          sheet.close();
          resolve(false);
        }
      },
      onCancel: () => resolve(on),
      async onConfirm(sheet) {
        if (phase === 'done') { resolve(on); return true; }
        sheet.setBusy(true);
        try {
          const codes = await server.security.confirm(Auth.userId(), sheet.el.querySelector('#tf-code').value);
          on = true;
          phase = 'done';
          sheet.el.querySelector('.sheet-body').innerHTML = recoveryHtml(codes);
          bindRecovery(sheet.el, codes);
          sheet.setConfirmLabel('Done');
          sheet.setBusy(false);
          sheet.setCancelLabel('Close');
        } catch (e) {
          toast(e.message, 5000);
          sheet.setBusy(false);
        }
        return false;
      },
    });
  });
}

/** Already on: turn off, or make new recovery codes. Both ask for the password and a code. */
function manage(status) {
  return new Promise((resolve) => {
    let changed = false;
    let phase = 'ask';
    openSheet({
      title: 'Two-Step Verification', confirmLabel: 'Turn Off', confirmDiscard: false, size: 'large',
      body: `<div class="field-group">
        <div class="callout"><span><strong>Two-step verification is on</strong>
          <span class="caption">${status.recovery_left} recovery code${status.recovery_left === 1 ? '' : 's'} left.</span></span></div>
        <div class="caption">To change anything, confirm it is you.</div>
        <div><label class="field-label" for="tm-pass">PASSWORD</label><input class="field" id="tm-pass" type="password" autocomplete="current-password"></div>
        <div><label class="field-label" for="tm-code">CODE FROM THE APP, OR A RECOVERY CODE</label><input class="field" id="tm-code" autocomplete="one-time-code" autocapitalize="none" spellcheck="false"></div>
        <button type="button" class="photo-btn" id="tm-new"><span>Make new recovery codes</span></button></div>`,
      onMount(el, sheet) {
        el.querySelector('#tm-new').onclick = async () => {
          try {
            const codes = await server.security.newRecovery(Auth.userId(), el.querySelector('#tm-pass').value, el.querySelector('#tm-code').value);
            phase = 'codes';
            el.querySelector('.sheet-body').innerHTML = recoveryHtml(codes);
            bindRecovery(el, codes);
            sheet.setConfirmLabel('Done');
          } catch (e) { toast(e.message, 5000); }
        };
      },
      onCancel: () => resolve(changed),
      async onConfirm(sheet) {
        if (phase === 'codes') { resolve(changed); return true; }
        try {
          await server.security.disable(Auth.userId(), sheet.el.querySelector('#tm-pass').value, sheet.el.querySelector('#tm-code').value);
          changed = true;
          toast('Two-step verification is off.');
          resolve(true);
          return true;
        } catch (e) { toast(e.message, 5000); return false; }
      },
    });
  });
}

/** Opens the right screen. Resolves true when the on/off state or codes changed (so the caller can redraw). */
export async function openTwoFactor() {
  const status = await server.security.status(Auth.userId());
  return status.enabled ? manage(status) : setup();
}
