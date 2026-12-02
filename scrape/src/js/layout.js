// Website shell: collapsible sidebar on wide screens, slide-in drawer on narrow ones.
const Layout = {
  KEY: 'pp_sidebar_collapsed',
  mq: window.matchMedia('(max-width: 899px)'),

  init() {
    const nav = document.getElementById('main-nav');
    let collapsed = false;
    try { collapsed = localStorage.getItem(this.KEY) === '1'; } catch { /* private mode */ }
    document.body.classList.toggle('sb-collapsed', collapsed);
    this.syncToggle();

    document.getElementById('sb-toggle').onclick = () => {
      if (this.mq.matches) { this.closeDrawer(); return; }
      const now = !document.body.classList.contains('sb-collapsed');
      document.body.classList.toggle('sb-collapsed', now);
      try { localStorage.setItem(this.KEY, now ? '1' : '0'); } catch { /* ignore */ }
      this.syncToggle();
    };
    document.getElementById('topbar-menu').onclick = () => this.openDrawer();
    document.getElementById('nav-scrim').onclick = () => this.closeDrawer();
    nav.addEventListener('click', (e) => { if (e.target.closest('.nav-link') && this.mq.matches) this.closeDrawer(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('drawer-open')) this.closeDrawer();
    });
    this.mq.addEventListener('change', () => { this.closeDrawer(); this.syncToggle(); });
  },

  show() {
    document.getElementById('main-nav').classList.remove('hidden');
    document.getElementById('topbar').classList.remove('hidden');
    document.body.classList.add('has-shell');
  },

  syncToggle() {
    const btn = document.getElementById('sb-toggle');
    if (!btn) return;
    const collapsed = document.body.classList.contains('sb-collapsed') && !this.mq.matches;
    btn.setAttribute('aria-label', this.mq.matches ? 'Close menu' : (collapsed ? 'Expand menu' : 'Collapse menu'));
    btn.setAttribute('aria-expanded', String(!collapsed));
  },

  openDrawer() {
    document.body.classList.add('drawer-open');
    document.getElementById('nav-scrim').hidden = false;
    document.getElementById('topbar-menu').setAttribute('aria-expanded', 'true');
    const first = document.querySelector('#main-nav .nav-link');
    if (first) first.focus();
  },

  closeDrawer() {
    document.body.classList.remove('drawer-open');
    document.getElementById('nav-scrim').hidden = true;
    document.getElementById('topbar-menu').setAttribute('aria-expanded', 'false');
  },
};

window.Layout = Layout;
