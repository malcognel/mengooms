const Router = {
  routes: {},
  currentView: null,

  register(hash, viewFn) {
    this.routes[hash] = viewFn;
  },

  navigate(hash) {
    window.location.hash = hash;
  },

  async resolve() {
    const hash = window.location.hash || '#community';
    const [route, param] = hash.split('/').length > 1
      ? [hash.substring(0, hash.indexOf('/', 1)), hash.substring(hash.indexOf('/', 1) + 1)]
      : [hash, null];

    if (Auth.isLoggedIn() && route === '#login') {
      window.location.hash = '#community';
      return;
    }

    // Logged out: only public pages. Everything with account data requires sign-in.
    const PUBLIC = ['#login', '#studio', '#studio-updates'];
    if (!Auth.isLoggedIn() && !route.startsWith('#community') && !PUBLIC.includes(route)) {
      window.location.hash = '#login';
      return;
    }

    const viewFn = this.routes[route];
    if (!viewFn) {
      window.location.hash = Auth.isLoggedIn() ? '#community' : '#login';
      return;
    }

    const blocked = window.ProGates ? await ProGates.redirectFor(route) : null;
    if (blocked) { window.location.hash = blocked; return; }

    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    Layout.show();

    if (this.currentView && this.currentView.cleanup) {
      this.currentView.cleanup();
    }

    this.currentView = viewFn;
    window.scrollTo(0, 0);
    await viewFn.render(param);
    if (window.Track) Track.page(route);

    document.querySelectorAll('#main-nav a').forEach(a => {
      const href = a.getAttribute('href');
      const isActive = href === route ||
        (href === '#projects' && (route === '#project' || route === '#collection' || route === '#new-project' || route === '#new-collection' || route === '#edit-project' || route === '#edit-collection')) ||
        (href === '#glazes' && route === '#glaze') ||
        (href === '#community' && route.startsWith('#community')) ||
        (href === '#settings' && ['#kilns', '#studio', '#studio-updates', '#glaze-components', '#clay-costs', '#edit-stages'].includes(route));
      a.classList.toggle('active', isActive);
    });
  },

  init() {
    window.addEventListener('hashchange', () => this.resolve());
    this.resolve();
  }
};

window.Router = Router;
