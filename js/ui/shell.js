// App shell: collapsible sidebar on wide screens, floating bottom tab bar on narrow ones (like the iPhone app).
import { icon } from './icons.js?v=2540246b9b';
import { APP } from '../data/constants.js?v=2540246b9b';
import { navGroupOf } from '../core/router.js?v=2540246b9b';

const COLLAPSED_KEY = 'pp_sidebar_collapsed';
const narrow = window.matchMedia('(max-width: 899px)');

const LINKS = [
  // Community ẩn từ 2026-12-03, làm sau. Bật lại: thêm dòng { href: '#community', label: 'Community', icon: 'people' } vào đầu danh sách
  // và dòng link('#community', 'Community') ở js/views/settings.js. Đường dẫn #community vẫn còn trong router.
  { href: '#projects', label: 'Projects', icon: 'grid' },
  { href: '#glazes', label: 'Glazes', icon: 'circle' },
  { href: '#clays', label: 'Clays', icon: 'stack' },
];
const TABS = [
  { href: '#projects', label: 'Projects', icon: 'grid' },
  { href: '#glazes', label: 'Glazes', icon: 'palette' },
  { href: '#clays', label: 'Clays', icon: 'stack' },
  { href: '#settings', label: 'Settings', icon: 'gear' },
];
const FOOT_LINKS = [
  { href: '#settings', label: 'Settings', icon: 'gear' },
];

const link = (l) => `
  <a href="${l.href}" class="nav-link" title="${l.label}" ${l.external ? 'target="_blank" rel="noopener"' : ''}>
    ${icon(l.icon, 20)}<span class="nav-label">${l.label}</span>
  </a>`;

const $id = (id) => document.getElementById(id);

export const Shell = {
  init() {
    $id('main-nav').innerHTML = `
      <div class="sidebar-head">
        <span class="brand"><img class="brand-logo" src="img/brand-logo.png?v=2" alt="${APP.name}"><img class="brand-mark" src="img/brand-icon.png?v=2" alt="" aria-hidden="true"></span>
        <button type="button" class="icon-btn" id="sb-toggle" aria-label="Collapse menu" aria-expanded="true">${icon('menu', 20)}</button>
      </div>
      <div class="nav">${LINKS.map(link).join('')}</div>
      <div class="nav-foot">${FOOT_LINKS.map(link).join('')}</div>`;
    $id('topbar-menu').innerHTML = icon('menu', 20);
    const tabbar = document.createElement('nav');
    tabbar.id = 'tabbar';
    tabbar.className = 'tabbar hidden';
    tabbar.setAttribute('aria-label', 'Main tabs');
    tabbar.innerHTML = TABS.map((t) => `<a href="${t.href}" class="tab-item">${icon(t.icon, 26)}<span>${t.label}</span></a>`).join('');
    document.body.appendChild(tabbar);

    let collapsed = false;
    try { collapsed = localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { /* private mode */ }
    document.body.classList.toggle('sb-collapsed', collapsed);
    this.syncToggle();

    $id('sb-toggle').onclick = () => {
      if (narrow.matches) return this.closeDrawer();
      const next = !document.body.classList.contains('sb-collapsed');
      document.body.classList.toggle('sb-collapsed', next);
      try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      this.syncToggle();
    };
    $id('topbar-menu').onclick = () => this.openDrawer();
    $id('nav-scrim').onclick = () => this.closeDrawer();
    $id('main-nav').addEventListener('click', (e) => {
      if (e.target.closest('.nav-link') && narrow.matches) this.closeDrawer();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('drawer-open')) this.closeDrawer();
    });
    narrow.addEventListener('change', () => { this.closeDrawer(); this.syncToggle(); });
  },

  show() {
    $id('main-nav').classList.remove('hidden');
    $id('tabbar').classList.remove('hidden');
    $id('topbar').classList.remove('hidden');
    document.body.classList.add('has-shell');
  },

  hide() {
    $id('main-nav').classList.add('hidden');
    $id('tabbar').classList.add('hidden');
    $id('topbar').classList.add('hidden');
    document.body.classList.remove('has-shell');
    this.closeDrawer();
  },

  /** Highlight the sidebar entry that owns `route`. */
  setActive(route) {
    const group = navGroupOf(route);
    document.querySelectorAll('#main-nav a[href^="#"]').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === group));
    const tabGroup = group === '#community' ? '#settings' : group; // Community lives under Settings on the tab bar
    document.querySelectorAll('#tabbar a[href^="#"]').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === tabGroup));
  },

  syncToggle() {
    const btn = $id('sb-toggle');
    const collapsed = document.body.classList.contains('sb-collapsed') && !narrow.matches;
    btn.setAttribute('aria-label', narrow.matches ? 'Close menu' : collapsed ? 'Expand menu' : 'Collapse menu');
    btn.setAttribute('aria-expanded', String(!collapsed));
  },

  openDrawer() {
    document.body.classList.add('drawer-open');
    $id('nav-scrim').hidden = false;
    $id('topbar-menu').setAttribute('aria-expanded', 'true');
    document.querySelector('#main-nav .nav-link')?.focus();
  },

  closeDrawer() {
    document.body.classList.remove('drawer-open');
    $id('nav-scrim').hidden = true;
    $id('topbar-menu').setAttribute('aria-expanded', 'false');
  },
};
