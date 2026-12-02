// Pottery Pro on the web: who is Pro, and buying it (RevenueCat Web Billing).
//
// Pro is the same everywhere: the account's ud_subscriptions row, written only by the server
// (iOS: verify-subscription; Android + web: revenuecat-webhook). A purchase made here also counts
// immediately through RevenueCat's "premium" entitlement, before the webhook has written the row,
// exactly like Android. The RevenueCat app user id is the lowercased Supabase user id.
const Store = {
  SDK_URL: 'https://cdn.jsdelivr.net/npm/@revenuecat/purchases-js@1.67.1/dist/Purchases.umd.js',
  ENTITLEMENT: 'premium',
  LIFETIME_ID: 'com.potterytracker.pro.lifetime',
  MONTHLY_ID: 'com.potterytracker.pro.monthly',

  subscription: null,   // the ud_subscriptions row, or null
  webEntitled: false,   // RevenueCat Web Billing entitlement for this account
  managementURL: null,  // Stripe customer portal for web subscriptions
  _rc: null,
  _rcUser: null,
  _sdk: null,

  get configured() { return !!PP.REVENUECAT_WEB_API_KEY; },

  isProRow(row) {
    if (!row) return false;
    if (row.product_id === this.LIFETIME_ID) return row.status === 'active';
    if (!['active', 'cancelled', 'grace_period'].includes(row.status)) return false;
    return !row.expires_at || new Date(row.expires_at) > new Date();
  },

  // Plan label for Settings, e.g. "Lifetime · Active" or "Monthly · Renews Nov 3".
  planLabel() {
    const r = this.subscription;
    if (!this.isProRow(r)) return this.webEntitled ? 'Active' : '';
    if (r.product_id === this.LIFETIME_ID) return 'Lifetime · Active';
    const when = r.expires_at ? new Date(r.expires_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    if (r.status === 'cancelled') return when ? `Monthly · Ends ${when}` : 'Monthly · Cancelled';
    if (r.status === 'grace_period') return 'Monthly · Billing issue';
    return when ? `Monthly · Renews ${when}` : 'Monthly · Active';
  },

  // Where the account manages billing: the store it bought from.
  manageInfo() {
    const p = this.subscription?.platform;
    if (this.subscription?.product_id === this.LIFETIME_ID && this.isProRow(this.subscription)) return null;
    if (p === 'ios') return { label: 'Manage in the App Store', url: 'https://apps.apple.com/account/subscriptions' };
    if (p === 'android') return { label: 'Manage in Google Play', url: 'https://play.google.com/store/account/subscriptions' };
    if (this.managementURL) return { label: 'Manage Subscription', url: this.managementURL };
    return null;
  },

  async refresh() {
    this.subscription = null;
    this.webEntitled = false;
    this.managementURL = null;
    if (!Auth.isLoggedIn()) return false;
    try {
      const { data } = await sb.from('ud_subscriptions')
        .select('status, expires_at, product_id, platform')
        .eq('user_id', Auth.userId()).maybeSingle();
      this.subscription = data || null;
    } catch { this.subscription = null; }
    if (this.configured) {
      try {
        const info = await (await this.rc()).getCustomerInfo();
        this.applyCustomerInfo(info);
      } catch (e) { console.warn('[Store] RevenueCat unavailable:', e?.message || e); }
    }
    return this.isProRow(this.subscription) || this.webEntitled;
  },

  applyCustomerInfo(info) {
    this.webEntitled = !!info?.entitlements?.active?.[this.ENTITLEMENT];
    this.managementURL = info?.managementURL || null;
  },

  async loadSdk() {
    if (this._sdk) return this._sdk;
    if (!window.Purchases) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = this.SDK_URL;
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load the payment library.'));
        document.head.appendChild(s);
      });
    }
    this._sdk = window.Purchases;
    return this._sdk;
  },

  // One SDK instance per signed-in user. configure() replaces (and closes) any previous instance, so the
  // Pro check and the paywall must share a single in-flight setup instead of each configuring their own.
  rc() {
    const uid = String(Auth.userId() || '').toLowerCase();
    if (!uid) return Promise.reject(new Error('Sign in to purchase.'));
    if (this._rcPromise && this._rcUser === uid) return this._rcPromise;
    this._rcUser = uid;
    this._rcPromise = (async () => {
      const sdk = await this.loadSdk();
      if (this._rc) { await this._rc.changeUser(uid); return this._rc; }
      this._rc = sdk.Purchases.configure({ apiKey: PP.REVENUECAT_WEB_API_KEY, appUserId: uid });
      return this._rc;
    })();
    this._rcPromise.catch(() => { if (this._rcUser === uid) { this._rcPromise = null; this._rcUser = null; } });
    return this._rcPromise;
  },

  // { monthly, lifetime } packages from the current offering.
  async packages() {
    const offerings = await (await this.rc()).getOfferings();
    const list = offerings?.current?.availablePackages || [];
    const find = (type, word) => list.find(p => p.packageType === type)
      || list.find(p => String(p.webBillingProduct?.identifier || p.identifier).toLowerCase().includes(word));
    return { monthly: find('$rc_monthly', 'month'), lifetime: find('$rc_lifetime', 'lifetime') };
  },

  // Opens RevenueCat's checkout. Resolves true when purchased, false if the user closed it.
  async purchase(pkg) {
    const rc = await this.rc();
    try {
      const { customerInfo } = await rc.purchase({ rcPackage: pkg, customerEmail: Auth.userEmail() || undefined });
      this.applyCustomerInfo(customerInfo);
      return true;
    } catch (e) {
      if (e?.errorCode === window.Purchases?.ErrorCode?.UserCancelledError) return false;
      throw e;
    }
  },

  reset() {
    this.subscription = null;
    this.webEntitled = false;
    this.managementURL = null;
    this._rc = null;
    this._rcUser = null;
    this._rcPromise = null;
  },
};

window.Store = Store;
