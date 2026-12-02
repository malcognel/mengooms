const SettingsView = {
  el: () => document.getElementById('view-settings'),

  async render() {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="loading-container"><div class="spinner"></div></div>';
    const loggedIn = Auth.isLoggedIn();
    const premium = loggedIn ? await App.checkPremium() : false;
    const [d, stages, clays] = await Promise.all([
      Data.load(['projects', 'glazes', 'studios', 'clays']), Library.stages(), Library.clays().catch(() => []),
    ]);
    const chev = UI.icon('chevronRight', 14);
    const lock = premium ? '' : '<span class="settings-lock">PRO</span>';
    const link = (href, label, sub = '', extra = '') => `<a class="settings-row settings-link" href="${href}" ${extra}>
      <span class="settings-link-text"><span>${label}</span>${sub ? `<span class="settings-link-sub">${this.escape(sub)}</span>` : ''}</span>${chev}</a>`;
    const visible = stages.filter(x => x.is_visible !== false).length;
    const defClay = Prefs.get('onboardingDefaultClay') || '';
    const defMethod = Prefs.get('onboardingDefaultFormingMethod') || '';
    const appearance = Prefs.get('appAppearance') || 'System';

    el.innerHTML = `
      <div class="page-header"><h1 class="page-title">Settings</h1></div>

      <div class="settings-section">
        ${premium
          ? `<div class="settings-row settings-pro"><span class="settings-link-text"><strong>Pottery Pro</strong><span class="settings-link-sub">${this.escape(Store.planLabel() || 'All features unlocked')}</span></span>
              ${Store.manageInfo() ? `<a class="btn btn-secondary btn-sm" href="${this.escape(Store.manageInfo().url)}" target="_blank" rel="noopener">Manage</a>` : ''}</div>`
          : `<button type="button" class="settings-row settings-link settings-pro settings-btn-row" id="set-upgrade">
              <span class="settings-link-text"><strong>Upgrade to Pottery Pro</strong><span class="settings-link-sub">Unlock all features</span></span>${chev}</button>`}
      </div>

      ${this.studioRows()}

      <div class="settings-section">
        <div class="settings-section-title">Workflow</div>
        <a class="settings-row settings-link" href="#edit-stages" id="set-stages">
          <span class="settings-link-text"><span>Edit Stages</span><span class="settings-link-sub">${visible} of ${stages.length} stages visible</span></span>${lock}${chev}</a>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Defaults</div>
        <div class="settings-row"><span>Default Clay</span><button type="button" class="ios-picker" id="set-clay"><span class="ios-picker-text">${this.escape(defClay || 'None')}</span>${UI.icon('chevrons', 11)}</button></div>
        <div class="settings-row"><span>Default Method</span><button type="button" class="ios-picker" id="set-method"><span class="ios-picker-text">${this.escape(defMethod || 'None')}</span>${UI.icon('chevrons', 11)}</button></div>
        ${link('#kilns', 'My Kilns')}
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Materials Tracking</div>
        ${link('#clays', 'Clay Library')}
        ${link('#glaze-components', 'Glaze Components')}
        ${link('#clay-costs', 'Clay Costs')}
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Stats</div>
        <div class="settings-row"><span>Projects</span><span class="settings-value">${d.projects.length}</span></div>
        <div class="settings-row"><span>Glazes</span><span class="settings-value">${d.glazes.length}</span></div>
        <div class="settings-row"><span>Kilns</span><span class="settings-value">${d.studios.length}</span></div>
        <div class="settings-row"><span>Clays</span><span class="settings-value">${d.clays.length}</span></div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">About</div>
        <div class="settings-row"><span>Version</span><span class="settings-value">${PP.APP_VERSION}</span></div>
        ${link('/privacy', 'Privacy Policy', '', 'target="_blank" rel="noopener"')}
        ${link('/terms', 'Terms of Service', '', 'target="_blank" rel="noopener"')}
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Appearance</div>
        <div class="settings-row">${UI.segmented('set-appearance', ['System', 'Light', 'Dark'], appearance, 'full')}</div>
      </div>

      ${loggedIn ? `
      <div class="settings-section">
        <div class="settings-section-title">Account</div>
        <div class="settings-row"><span>Email</span><span class="settings-value">${this.escape(Auth.userEmail() || '—')}</span></div>
        <div class="settings-row"><span>Name</span><span class="settings-value">${this.escape(Auth.userName())}</span></div>
        <button type="button" class="settings-row settings-link st-danger" id="btn-sign-out">Sign Out</button>
      </div>
      <div class="settings-section">
        <div class="settings-section-title">Cloud Sync</div>
        <div class="settings-row"><span>Status</span><span class="settings-value" id="sync-status">${this.formatSyncStatus()}</span></div>
        <button type="button" class="settings-row settings-link" id="btn-sync-now">Sync Now</button>
        ${premium
          ? '<p class="settings-footnote">Your pottery is saved to your account and syncs with the iPhone and Android apps.</p>'
          : `<button type="button" class="settings-row settings-link settings-btn-row" id="set-sync-pro"><span class="settings-link-text"><span>Sync with the iPhone &amp; Android apps</span><span class="settings-link-sub">Pro</span></span>${chev}</button>
             <p class="settings-footnote">On the web, your pottery is always saved to your account. Syncing it with the iPhone and Android apps is a Pro feature.</p>`}
      </div>` : `        <div class="settings-section">
          <div class="settings-section-title">Sign In</div>
          <p style="font-size:14px;color:var(--text-secondary);margin-bottom:16px">
            Sign in to back up your data and sync across devices.
          </p>
          <button class="auth-btn auth-btn-apple" id="btn-settings-apple">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
            Sign in with Apple
          </button>
          <button class="auth-btn auth-btn-google" id="btn-settings-google">
            <svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Sign in with Google
          </button>
          <div class="divider">or</div>
          <div id="settings-email-form">
            <div class="form-group">
              <input type="email" class="form-input" id="settings-email-input" placeholder="Email address" autocomplete="email">
            </div>
            <div class="form-group">
              <input type="password" class="form-input" id="settings-password-input" placeholder="Password" autocomplete="current-password">
            </div>
            <div id="settings-login-error" class="error-msg hidden"></div>
            <button class="btn btn-primary btn-full" id="btn-settings-email-sign-in" style="margin-top:8px">Sign In</button>
            <div style="text-align:center; margin-top:12px">
              <button id="btn-settings-toggle-signup" style="background:none;border:none;color:var(--accent);font-size:14px;cursor:pointer;font-family:var(--font)">
                Don't have an account? Sign up
              </button>
            </div>
          </div>
        </div>
`}

      <div class="settings-section">
        <div class="settings-section-title">Help</div>
        <button type="button" class="settings-row settings-link settings-btn-row" id="set-tips"><span>Helpful Tips</span>${chev}</button>
        <a class="settings-row settings-link" href="mailto:${PP.SUPPORT_EMAIL}"><span>${PP.SUPPORT_EMAIL}</span>${chev}</a>
        <a class="settings-row settings-link" href="${PP.APP_STORE_URL}?action=write-review" target="_blank" rel="noopener"><span>Leave a Review on the App Store</span>${chev}</a>
        <a class="settings-row settings-link" href="${PP.PLAY_STORE_URL}" target="_blank" rel="noopener"><span>Leave a Review on Google Play</span>${chev}</a>
        <div class="settings-row"><span>Hide Help Button</span>${UI.toggle('set-hide-help', !!Prefs.get('hideHelpIcon'))}</div>
        <p class="settings-footnote">The help button appears in the bottom-left of the Projects screen in the iPhone and Android apps.</p>
      </div>`;

    this.bind(clays, premium, loggedIn);
  },

  bind(clays, premium, loggedIn) {
    const el = this.el();
    const $ = (id) => el.querySelector('#' + id);
    $('set-stages').onclick = (e) => {
      if (premium) return;
      e.preventDefault();
      App.requirePro('Editing stages is a Pro feature.', 'edit_stages');
    };
    const up = $('set-upgrade'); if (up) up.onclick = () => Paywall.open({ source: 'settings' });
    const sp = $('set-sync-pro'); if (sp) sp.onclick = () => Paywall.open({ source: 'settings_sync' });
    $('set-clay').onclick = () => {
      const groups = {};
      clays.forEach(c => { const k = c.firing_range || 'Other'; (groups[k] = groups[k] || []).push(c); });
      const keys = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
      const cur = Prefs.get('onboardingDefaultClay');
      UI.menu($('set-clay'), [
        { items: [{ label: 'None', selected: !cur, onSelect: () => this.setPref({ onboardingDefaultClay: '' }) }] },
        ...keys.map(k => ({ title: k, items: groups[k].map(c => ({ label: Library.clayLabel(c), selected: cur === c.name, onSelect: () => this.setPref({ onboardingDefaultClay: c.name }) })) })),
      ]);
    };
    $('set-method').onclick = () => {
      const cur = Prefs.get('onboardingDefaultFormingMethod');
      UI.menu($('set-method'), [{ items: [{ label: 'None', selected: !cur, onSelect: () => this.setPref({ onboardingDefaultFormingMethod: '' }) },
        ...PP.FORMING_METHODS.map(m => ({ label: m, selected: cur === m, onSelect: () => this.setPref({ onboardingDefaultFormingMethod: m }) }))] }]);
    };
    UI.bindSegmented(el, 'set-appearance', (v) => this.setPref({ appAppearance: v }, false));
    $('set-tips').onclick = () => HelpfulTips.open();
    $('set-hide-help').onchange = (e) => this.setPref({ hideHelpIcon: e.target.checked }, false);

    if (!loggedIn) { this.bindSignInButtons('settings'); return; }
    $('btn-sign-out').onclick = () => App.signOut();
    const syncBtn = $('btn-sync-now');
    if (syncBtn) syncBtn.onclick = async () => {
      syncBtn.disabled = true;
      syncBtn.textContent = 'Syncing…';
      try { await Sync.sync(); App.showToast('Sync complete'); } catch { App.showToast('Sync failed'); }
      const st = $('sync-status'); if (st) st.textContent = this.formatSyncStatus();
      syncBtn.disabled = false;
      syncBtn.textContent = 'Sync Now';
    };
  },

  async setPref(patch, rerender = true) {
    await Prefs.set(patch);
    if (rerender) this.render();
  },

  bindSignInButtons(prefix) {
    document.getElementById(`btn-${prefix}-apple`).onclick = async () => {
      try { await Auth.signInWithApple(); }
      catch (e) { this.showSignInError(prefix, e.message); }
    };

    document.getElementById(`btn-${prefix}-google`).onclick = async () => {
      try { await Auth.signInWithGoogle(); }
      catch (e) { this.showSignInError(prefix, e.message); }
    };

    let isSignUp = false;
    document.getElementById(`btn-${prefix}-toggle-signup`).onclick = () => {
      isSignUp = !isSignUp;
      document.getElementById(`btn-${prefix}-email-sign-in`).textContent = isSignUp ? 'Sign Up' : 'Sign In';
      document.getElementById(`btn-${prefix}-toggle-signup`).textContent = isSignUp
        ? 'Already have an account? Sign in'
        : "Don't have an account? Sign up";
    };

    document.getElementById(`btn-${prefix}-email-sign-in`).onclick = async () => {
      const email = document.getElementById(`${prefix}-email-input`).value.trim();
      const password = document.getElementById(`${prefix}-password-input`).value;
      if (!email || !password) {
        this.showSignInError(prefix, 'Please enter email and password.');
        return;
      }
      try {
        if (isSignUp) {
          await Auth.signUpWithEmail(email, password);
          App.showToast('Check your email to confirm your account.');
        } else {
          await Auth.signInWithEmail(email, password);
        }
      } catch (e) {
        this.showSignInError(prefix, e.message);
      }
    };

    document.getElementById(`${prefix}-password-input`).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById(`btn-${prefix}-email-sign-in`).click();
    });
  },

  showSignInError(prefix, msg) {
    const el = document.getElementById(`${prefix}-login-error`);
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  },

  studioRows() {
    const studios = Identity.joinedStudios;
    const sub = studios.length === 1 ? studios[0].name : studios.length > 1 ? `${studios.length} studios` : 'Connect to share in the Community tab';
    const chev = UI.icon('chevronRight', 14);
    return `
      <div class="settings-section">
        <div class="settings-section-title">Studio</div>
        <a class="settings-row settings-link" href="#studio">
          <span class="settings-link-text"><span>Studio Connection</span><span class="settings-link-sub">${this.escape(sub)}</span></span>${chev}
        </a>
        ${studios.length ? `<a class="settings-row settings-link" href="#studio-updates"><span>Studio Updates</span>${chev}</a>` : ''}
      </div>
`;
  },

  formatSyncStatus() {
    const last = Sync.lastSyncedAt;
    if (!last) return 'Not yet synced';
    const ago = Date.now() - new Date(last).getTime();
    if (ago < 60000) return 'Just now';
    if (ago < 3600000) return Math.floor(ago / 60000) + 'm ago';
    if (ago < 86400000) return Math.floor(ago / 3600000) + 'h ago';
    return new Date(last).toLocaleDateString();
  },

  escape(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  },

  cleanup() {}
};

window.SettingsView = SettingsView;
