// Pottery Pro paywall — web port of PaywallView.swift. Opened wherever iOS opens its paywall
// (free-tier limits, Settings, Cloud Sync). Prices come from RevenueCat; nothing is hardcoded.
const Paywall = {
  FEATURES: [
    ['stack', 'Multiple Studios', 'Manage multiple studio spaces'],
    ['plusCircle', 'Unlimited Glaze Layers', 'Add more than 2 glaze layers per piece'],
    ['photo', 'Unlimited Photos', 'More than 3 photos per project'],
    ['grid', 'Batch Collections', 'Track production runs with quantity'],
    ['globe', 'Cloud Backup & Sync', 'Safely back up and sync across devices'],
    ['person', 'Pro Everywhere', 'One purchase unlocks Pro on iPhone, Android, and the web'],
    ['flame', 'Unlimited Projects', 'Track more than 20 pieces and collections'],
    ['list', 'Custom Stages', 'Add, rename, hide, and reorder stages'],
  ],

  // reason: optional line explaining which limit was hit (iOS shows the paywall directly; the web
  // adds one line of context because it is often reached from an action in a list).
  async open({ reason = '', source = '' } = {}) {
    if (window.Track) Track.event('web_paywall_shown', { source: source || window.location.hash.split('/')[0], reason: reason.slice(0, 120) });
    if (!Auth.isLoggedIn()) {
      const ok = await UI.confirm('Sign in to upgrade', 'Pottery Pro is tied to your Pottery Pal account, so it works on every device. Sign in or create an account first.', 'Sign In');
      if (ok) Router.navigate('#login');
      return;
    }
    const ic = (n, s = 18) => UI.icon(n, s);
    const body = `<div class="pw">
      <div class="pw-hero">
        <span class="pw-mark">${ic('flame', 26)}</span>
        <h2 class="pw-title">Pottery Pro</h2>
        <p class="pw-sub">Unlock the full studio experience</p>
        ${reason ? `<p class="pw-reason">${UI.escape(reason)}</p>` : ''}
      </div>
      <ul class="pw-features">${this.FEATURES.map(([icon, t, s]) => `<li><span class="pw-f-icon">${ic(icon, 18)}</span><span><strong>${t}</strong><span>${s}</span></span></li>`).join('')}</ul>
      <div class="pw-plans" id="pw-plans" aria-live="polite"><div class="pw-loading"><div class="spinner"></div><span>Loading prices…</span></div></div>
      <p class="pw-error" id="pw-error" hidden></p>
      <p class="pw-legal">Payments are processed securely by Stripe through RevenueCat. Monthly renews automatically until you cancel, and you can cancel any time from Settings. Lifetime is a one-time purchase. Pro unlocks on the Pottery Pal account you're signed in to, on every device.
        <a href="/terms" target="_blank" rel="noopener">Terms of Service</a> · <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></p>
    </div>`;
    UI.sheet({
      title: 'Pottery Pro', body, cancelLabel: 'Close', size: 'large',
      onMount: (root, h) => this.loadPlans(root, h),
    });
  },

  async loadPlans(root, h) {
    const plans = root.querySelector('#pw-plans');
    const err = root.querySelector('#pw-error');
    const fallback = (msg) => {
      plans.innerHTML = `<div class="pw-fallback">
        <p>${UI.escape(msg)}</p>
        <a class="btn btn-primary pw-buy" href="${PP.APP_STORE_URL}" target="_blank" rel="noopener">Upgrade in the iPhone App</a>
        <a class="btn btn-secondary pw-buy" href="${PP.PLAY_STORE_URL}" target="_blank" rel="noopener">Upgrade in the Android App</a>
      </div>`;
    };
    if (!Store.configured) return fallback('Buying Pro on the web is coming soon. For now, upgrade in the Pottery Pal iPhone or Android app. Pro unlocks here too once you sign in with the same account.');
    let pk;
    try { pk = await Store.packages(); }
    catch (e) {
      console.warn('[Paywall]', e);
      if (window.Track) Track.event('web_paywall_load_failed', { code: String(e?.errorCode ?? ''), message: String(e?.message || e).slice(0, 160) });
      fallback("Prices couldn't load. Check your connection and try again, or upgrade in the iPhone or Android app.");
      const detail = document.createElement('p');
      detail.className = 'pw-detail';
      detail.textContent = `Details: ${e?.message || e}${e?.underlyingErrorMessage ? ` (${e.underlyingErrorMessage})` : ''}`;
      plans.querySelector('.pw-fallback').appendChild(detail);
      return;
    }
    if (!pk.monthly && !pk.lifetime) return fallback("Plans aren't available right now. Try again later, or upgrade in the iPhone or Android app.");

    const price = (p) => p?.webBillingProduct?.currentPrice?.formattedPrice || p?.webBillingProduct?.price?.formattedPrice || '';
    const trial = pk.monthly?.webBillingProduct?.defaultSubscriptionOption?.trial;
    const trialDays = trial?.periodDuration ? this.days(trial.periodDuration) : 0;
    const plan = (key, p, title, sub, badge) => p ? `<button type="button" class="pw-plan" data-plan="${key}">
        <span class="pw-plan-text"><strong>${title}</strong><span>${sub}</span></span>
        ${badge ? `<span class="pw-badge">${badge}</span>` : ''}
      </button>` : '';
    plans.innerHTML = plan('monthly', pk.monthly, 'Monthly', `${price(pk.monthly)} / month`, trialDays ? `${trialDays}-DAY FREE TRIAL` : '')
      + plan('lifetime', pk.lifetime, 'Lifetime', `${price(pk.lifetime)} · one-time purchase`, '');

    plans.onclick = async (e) => {
      const b = e.target.closest('[data-plan]');
      if (!b || plans.classList.contains('is-busy')) return;
      err.hidden = true;
      plans.classList.add('is-busy');
      b.classList.add('is-busy');
      try {
        if (window.Track) Track.event('web_purchase_started', { plan: b.dataset.plan });
        const bought = await Store.purchase(pk[b.dataset.plan]);
        if (bought) {
          if (window.Track) Track.event('web_purchase_completed', { plan: b.dataset.plan });
          await App.checkPremium();
          root.querySelector('.pw').innerHTML = `<div class="pw-success">${UI.icon('check', 40)}<h2 class="pw-title">You're a Pro!</h2><p class="pw-sub">All features unlocked</p></div>`;
          setTimeout(() => { h.close(); Router.resolve(); Sync.sync(); }, 1400);
          return;
        }
      } catch (ex) {
        console.warn('[Paywall] purchase failed', ex);
        err.textContent = `Purchase failed: ${ex?.message || 'please try again.'}`;
        err.hidden = false;
      }
      plans.classList.remove('is-busy');
      b.classList.remove('is-busy');
    };
  },

  // ISO 8601 duration (P3D, P1W) → days.
  days(iso) {
    const m = /P(?:(\d+)W)?(?:(\d+)D)?/.exec(iso || '');
    return m ? (Number(m[1] || 0) * 7 + Number(m[2] || 0)) : 0;
  },
};

window.Paywall = Paywall;

// iOS free-tier rules that aren't tied to one screen (ProjectsListView.swift / SettingsView.swift).
const ProGates = {
  FREE_PIECE_LIMIT: 20,

  // New Piece: free accounts can have 20 projects + collections in total.
  async canCreatePiece() {
    if (App.premium) return true;
    const [projects, collections] = await Promise.all([App.getData('projects'), App.getData('collections')]).catch(() => [[], []]);
    if (projects.length + collections.length < this.FREE_PIECE_LIMIT) return true;
    return App.requirePro(`Free accounts can track up to ${this.FREE_PIECE_LIMIT} pieces and collections.`, 'piece_limit');
  },

  // New Collection is a Pro feature on iOS.
  canCreateCollection() {
    return App.requirePro('Collections are a Pro feature.', 'new_collection');
  },

  // Checked by the router so links from anywhere (Community, Helpful Tips, typed URLs) obey the same rules.
  // Returns the route to go to instead, or null to allow.
  async redirectFor(route) {
    if (!Auth.isLoggedIn() || App.premium) return null;
    if (route === '#new-project') return (await this.canCreatePiece()) ? null : '#projects';
    if (route === '#new-collection') return this.canCreateCollection() ? null : '#projects';
    if (route === '#edit-stages') return App.requirePro('Editing stages is a Pro feature.', 'edit_stages') ? null : '#settings';
    return null;
  },
};

window.ProGates = ProGates;
