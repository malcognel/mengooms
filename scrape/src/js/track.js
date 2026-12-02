// Minimal PostHog analytics for the web app: page views, identity, and upgrade/App Store interest.
// Identity matches iOS (Analytics.identify uses the uppercase Supabase user id) so one person's
// iPhone and web activity merge into the same PostHog profile.
const Track = {
  ph() { return window.posthog && typeof window.posthog.capture === 'function' ? window.posthog : null; },

  page(route) {
    const ph = this.ph();
    if (!ph) return;
    ph.capture('$pageview', { $current_url: window.location.href, route: route || window.location.hash || '#' });
  },

  event(name, props = {}) {
    const ph = this.ph();
    if (ph) ph.capture(name, props);
  },

  identify() {
    const ph = this.ph();
    if (!ph || !Auth.isLoggedIn()) return;
    ph.identify(String(Auth.userId()).toUpperCase(), { name: Auth.userName() });
    ph.register({ is_premium: !!App.premium });
  },

  reset() {
    const ph = this.ph();
    if (ph) { ph.reset(); ph.register({ platform: 'web' }); }
  },

  // Clicks on any App Store or Google Play link (sidebar, paywall, Leave a Review).
  init() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href*="apps.apple.com"], a[href*="play.google.com"]');
      if (!a) return;
      const view = a.closest('.view, #main-nav');
      this.event(a.href.includes('play.google.com') ? 'web_play_store_clicked' : 'web_app_store_clicked', {
        source: view ? view.id : 'unknown',
        label: (a.textContent || '').trim().slice(0, 60),
        is_review: a.href.includes('write-review'),
      });
    }, true);
  },
};

window.Track = Track;
