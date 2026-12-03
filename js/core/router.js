// Hash router. A view is { render(param), cleanup?() }; routes are registered by their first segment.
import { Auth } from './auth.js?v=d2dc3ff43e';

/** Where a signed-in user lands. The original uses #community; that screen is multi-user and comes later. */
export const LANDING = '#projects';

const PUBLIC_ROUTES = ['#login', '#studio', '#studio-updates'];

/** Which sidebar entry a route belongs to. */
const NAV_GROUPS = {
  '#projects': ['#project', '#collection', '#new-project', '#new-collection', '#edit-project', '#edit-collection'],
  '#glazes': ['#glaze'],
  '#settings': ['#kilns', '#studio', '#studio-updates', '#glaze-components', '#clay-costs', '#edit-stages', '#forms', '#admin', '#backups'],
};

export function navGroupOf(route) {
  if (route.startsWith('#community')) return '#community';
  for (const [nav, members] of Object.entries(NAV_GROUPS)) if (nav === route || members.includes(route)) return nav;
  return route;
}

export const Router = {
  routes: new Map(),
  current: null,
  /** Called after each route renders: (route) => void. */
  onRoute: null,
  /** Called before the first render of a signed-in route; lets the shell appear. */
  onShow: null,
  _token: 0,

  register(route, view) { this.routes.set(route, view); },

  navigate(hash) { window.location.hash = hash; },

  parse() {
    const hash = window.location.hash || LANDING;
    const slash = hash.indexOf('/', 1);
    return slash === -1 ? [hash, null] : [hash.slice(0, slash), decodeURIComponent(hash.slice(slash + 1))];
  },

  async resolve() {
    const [route, param] = this.parse();
    const signedIn = Auth.isLoggedIn();

    if (signedIn && route === '#login') return this.navigate(LANDING);
    if (!signedIn && !route.startsWith('#community') && !PUBLIC_ROUTES.includes(route)) return this.navigate('#login');

    const view = this.routes.get(route);
    if (!view) return this.navigate(signedIn ? LANDING : '#login');

    const token = ++this._token;
    document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
    this.onShow?.(route);
    this.current?.cleanup?.();
    this.current = view;
    window.scrollTo(0, 0);
    try {
      await view.render(param);
    } catch (e) {
      if (token === this._token) view.fail?.(e) ?? console.error(e);
    }
    if (token === this._token) this.onRoute?.(route);
  },

  start() {
    window.addEventListener('hashchange', () => this.resolve());
    return this.resolve();
  },
};
