const Auth = {
  session: null,
  listeners: [],

  async init() {
    const { data } = await sb.auth.getSession();
    this.session = data.session;

    sb.auth.onAuthStateChange((_event, session) => {
      this.session = session;
      this.listeners.forEach(fn => fn(session));
    });
  },

  onChange(fn) {
    this.listeners.push(fn);
  },

  isLoggedIn() {
    return !!this.session;
  },

  userId() {
    return this.session?.user?.id;
  },

  userEmail() {
    return this.session?.user?.email;
  },

  userName() {
    return this.session?.user?.user_metadata?.full_name
      || this.session?.user?.user_metadata?.name
      || this.userEmail()?.split('@')[0]
      || 'User';
  },

  accessToken() {
    return this.session?.access_token;
  },

  async signInWithApple() {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'apple',
      options: { redirectTo: window.location.origin + '/my/' }
    });
    if (error) throw error;
  },

  async signInWithGoogle() {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/my/' }
    });
    if (error) throw error;
  },

  async signInWithEmail(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  async signUpWithEmail(email, password) {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + '/my/' }
    });
    if (error) throw error;
    return data;
  },

  async signOut() {
    const { error } = await sb.auth.signOut();
    if (error) throw error;
  },

  // Kept for older callers; Store.refresh() is the source of truth (it also counts web purchases).
  async isPremium() {
    if (!this.isLoggedIn()) return false;
    try {
      const { data, error } = await sb
        .from('ud_subscriptions')
        .select('status, expires_at, product_id')
        .eq('user_id', this.userId())
        .maybeSingle();
      if (error || !data) return false;
      if (data.product_id === 'com.potterytracker.pro.lifetime') return data.status === 'active';
      const activeStatuses = ['active', 'cancelled', 'grace_period'];
      if (!activeStatuses.includes(data.status)) return false;
      if (data.expires_at && new Date(data.expires_at) < new Date()) return false;
      return true;
    } catch {
      return false;
    }
  }
};

window.Auth = Auth;
