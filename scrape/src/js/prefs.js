// Settings stored in iOS UserDefaults, shared through ud_preferences (see PreferencesSync.swift).
const Prefs = {
  KEY: 'pp_prefs',
  state: { onboardingDefaultClay: '', onboardingDefaultFormingMethod: '', appAppearance: 'System', hideHelpIcon: false },

  async init() {
    try { Object.assign(this.state, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch { /* private mode */ }
    if (Auth.isLoggedIn()) {
      const { data, error } = await sb.from('ud_preferences').select('prefs').eq('user_id', Auth.userId()).maybeSingle();
      if (!error && data && data.prefs) Object.assign(this.state, data.prefs);
      if (error) console.warn('[Prefs] ud_preferences unavailable:', error.message);
      this._writeLocal();
    }
    this.applyAppearance();
  },

  get(key) { return this.state[key]; },

  async set(patch) {
    Object.assign(this.state, patch);
    this._writeLocal();
    this.applyAppearance();
    if (!Auth.isLoggedIn()) return;
    const { error } = await sb.from('ud_preferences').upsert(
      { user_id: Auth.userId(), prefs: this.state, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
    if (error) App.showToast('Could not sync settings: ' + error.message);
  },

  _writeLocal() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  },

  applyAppearance() {
    const mode = this.state.appAppearance;
    if (mode === 'Light') document.documentElement.dataset.theme = 'light';
    else if (mode === 'Dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
  },
};

window.Prefs = Prefs;
