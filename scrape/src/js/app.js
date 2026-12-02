const App = {
  premium: false,

  // On the web, a signed-in account always keeps its data in the cloud, Pro or not (the web app has no
  // offline-only mode). Free-tier limits still apply. On iOS/Android, cloud sync stays a Pro feature.
  cloud() {
    return Auth.isLoggedIn();
  },

  async init() {
    // Test tile import cutoff (§18.7): stored once on first boot of a version with test tiles, never moved.
    try { TestTileImport.cutoff(); } catch { /* ignore */ }
    Layout.init();
    Track.init();
    await DB.open();
    await Auth.init();

    Auth.onChange(async (session) => {
      if (session) {
        await this.claimLocalData();
        await Promise.all([this.checkPremium(), Identity.init(), Prefs.init()]);
        Track.identify();
      } else {
        this.premium = false;
        Store.reset();
        await Promise.all([Identity.init(), Prefs.init()]);
      }
      Router.resolve();
    });

    Router.register('#login', LoginView);
    Router.register('#projects', ProjectsView);
    Router.register('#glazes', GlazesView);
    Router.register('#clays', ClaysView);
    Router.register('#project', ProjectDetailView);
    Router.register('#glaze', GlazeDetailView);
    Router.register('#collection', CollectionDetailView);
    Router.register('#new-project', ProjectFormView);
    Router.register('#edit-project', ProjectFormView);
    Router.register('#new-collection', CollectionFormView);
    Router.register('#edit-collection', CollectionFormView);
    Router.register('#community', CommunityView);
    Router.register('#community-post', CommunityPostView);
    Router.register('#community-profile', CommunityProfileView);
    Router.register('#community-follows', CommunityFollowsView);
    Router.register('#community-activity', CommunityActivityView);
    Router.register('#kilns', KilnsView);
    Router.register('#studio', StudioConnectionView);
    Router.register('#studio-updates', StudioUpdatesView);
    Router.register('#glaze-components', GlazeComponentsView);
    Router.register('#clay-costs', ClayCostsView);
    Router.register('#edit-stages', EditStagesView);
    Router.register('#settings', SettingsView);

    if (Auth.isLoggedIn()) {
      await this.claimLocalData();
      await Promise.all([this.checkPremium(), Identity.init(), Prefs.init()]);
      Track.identify();
    } else await Promise.all([Identity.init(), Prefs.init()]);

    Router.init();

    Sync.initOfflineHandling();

    if (Auth.isLoggedIn()) await Sync.sync();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Auth.isLoggedIn()) {
        this.checkPremium();
        Sync.sync();
      }
    });
  },

  // Signing out removes this account's data from the browser so nothing shows while logged out.
  // Everything is saved to the account in the cloud, so signing back in brings it back.
  async signOut() {
    await Sync.sync();
    await Auth.signOut();
    await this.clearLocalAccountData();
    Track.reset();
    Router.navigate('#login');
  },

  // The browser's local data belongs to one account. If a different account signs in
  // (e.g. the previous session expired without signing out), clear the old account's data first.
  OWNER_KEY: 'pp_data_owner',
  async claimLocalData() {
    let owner = null;
    try { owner = localStorage.getItem(this.OWNER_KEY); } catch { /* ignore */ }
    const me = Auth.userId();
    if (owner && owner !== me) await this.clearLocalAccountData();
    try { localStorage.setItem(this.OWNER_KEY, me); } catch { /* ignore */ }
  },

  async clearLocalAccountData() {
    await DB.clearAll();
    for (const k of ['pottery_pal_last_synced_at', 'pottery_pal_initial_sync_done', 'pp_identity', 'pp_prefs', this.OWNER_KEY]) {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    }
    Images._objectUrls.forEach(u => URL.revokeObjectURL(u));
    Images._objectUrls.clear();
    CommunityAPI.cachedGlobalFeed = [];
    CommunityAPI.cachedActivity = [];
    CommunityAPI.unreadActivityCount = 0;
    this.premium = false;
    Store.reset();
    await Promise.all([Identity.init(), Prefs.init()]);
  },

  async checkPremium() {
    this.premium = await Store.refresh();
    if (window.Track) Track.identify();
    return this.premium;
  },

  // Free-tier gate shared by every view: true if the action may proceed, otherwise opens the paywall.
  requirePro(reason, source) {
    if (this.premium) return true;
    Paywall.open({ reason, source });
    return false;
  },

  async getData(table) {
    if (this.cloud()) {
      const { data, error } = await sb
        .from('ud_' + table)
        .select('*')
        .eq('user_id', Auth.userId())
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return DB.getAll(table);
  },

  async saveData(table, record) {
    record.updated_at = new Date().toISOString();
    await DB.put(table, record);

    if (this.cloud()) {
      record.user_id = Auth.userId();
      const { error } = await sb
        .from('ud_' + table)
        .upsert(record, { onConflict: 'id' });
      if (error) throw error;
    }
  },

  async deleteData(table, id) {
    await DB.delete(table, id);

    if (this.cloud()) {
      const { error } = await sb
        .from('ud_' + table)
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', Auth.userId());
      if (error) throw error;
    }
  },

  showToast(message, duration = 3000) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.add('hidden'), duration);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());

window.App = App;
