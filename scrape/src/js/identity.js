// The community/studio identity. iOS keeps it per device (StudioAPI.appUserID); when signed in
// both platforms share it through ud_app_identity so the web is the same person.
const Identity = {
  LOCAL_KEY: 'pp_identity',
  state: null,

  _defaults(appUserId) {
    return {
      app_user_id: appUserId || crypto.randomUUID(),
      joined_studios: [],
      primary_studio_index: 0,
      community_opted_in: false,
      community_display_name: '',
      updated_at: new Date().toISOString(),
    };
  },

  _readLocal() {
    try { return JSON.parse(localStorage.getItem(this.LOCAL_KEY) || 'null'); } catch { return null; }
  },

  _writeLocal() {
    try { localStorage.setItem(this.LOCAL_KEY, JSON.stringify(this.state)); } catch { /* private mode */ }
  },

  async init() {
    const local = this._readLocal();
    this.state = local || this._defaults();
    if (!Auth.isLoggedIn()) { this._writeLocal(); return; }

    const { data, error } = await sb.from('ud_app_identity').select('*').eq('user_id', Auth.userId()).maybeSingle();
    if (error) {
      console.warn('[Identity] ud_app_identity unavailable, using browser identity:', error.message);
      this._writeLocal();
      return;
    }
    if (data) {
      this.state = {
        app_user_id: data.app_user_id,
        joined_studios: data.joined_studios || [],
        primary_studio_index: data.primary_studio_index || 0,
        community_opted_in: !!data.community_opted_in,
        community_display_name: data.community_display_name || '',
        updated_at: data.updated_at,
      };
      this._writeLocal();
    } else {
      await this._push();
    }
  },

  async _push() {
    this._writeLocal();
    if (!Auth.isLoggedIn()) return;
    const { error } = await sb.from('ud_app_identity').upsert({ user_id: Auth.userId(), ...this.state }, { onConflict: 'user_id' });
    if (error) console.warn('[Identity] save failed:', error.message);
  },

  async update(patch) {
    this.state = { ...this.state, ...patch, updated_at: new Date().toISOString() };
    await this._push();
  },

  get appUserId() { return this.state.app_user_id; },
  get optedIn() { return !!this.state.community_opted_in; },
  get displayName() { return this.state.community_display_name || ''; },
  get joinedStudios() { return this.state.joined_studios || []; },
  get isJoined() { return this.joinedStudios.length > 0; },
  get primaryStudio() {
    const list = this.joinedStudios;
    if (!list.length) return null;
    return list[Math.min(this.state.primary_studio_index || 0, list.length - 1)];
  },
};

window.Identity = Identity;
