// Settings and My Kilns.
// Left out on purpose (internal-only build): Pro upgrade, cloud sync, store review and policy links, Studio rows.
import { esc, reloadApp } from '../core/dom.js?v=02e8f0356b';
import { Store } from '../core/store.js?v=02e8f0356b';
import { duplicateKiln } from './piece-actions.js?v=02e8f0356b';
import { Router } from '../core/router.js?v=02e8f0356b';
import { Auth } from '../core/auth.js?v=02e8f0356b';
import { Prefs } from '../core/prefs.js?v=02e8f0356b';
import { APP, FORMING_METHODS } from '../data/constants.js?v=02e8f0356b';
import { Library } from '../data/library.js?v=02e8f0356b';
import { icon } from '../ui/icons.js?v=02e8f0356b';
import { openMenu, closeMenu, confirmDialog, toast } from '../ui/overlay.js?v=02e8f0356b';
import { segmented, bindSegmented } from '../ui/controls.js?v=02e8f0356b';
import { AiConfig, aiHealth } from '../core/ai.js?v=02e8f0356b';
import { Money } from '../core/money.js?v=02e8f0356b';
import { openTwoFactor } from '../ui/two-factor.js?v=02e8f0356b';
import { openHelpfulTips } from './helpful-tips.js?v=02e8f0356b';
import { LibrarySheets } from './library-sheets.js?v=02e8f0356b';
import { openGlazeRules } from './glaze-rules-sheet.js?v=02e8f0356b';
import { openFiringCosts } from './firing-cost-sheet.js?v=02e8f0356b';
import { formGroups } from '../data/forms.js?v=02e8f0356b';
import { mount, loadingHtml, emptyHtml, errorHtml, backHeader, bindBack } from './support.js?v=02e8f0356b';

const go = (hash) => Router.navigate(hash);

// ---------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------
let host = null;

const link = (href, label, sub = '') => `<a class="row row-link" href="${href}">
  <span class="grow"><span>${label}</span>${sub ? `<span class="caption">${esc(sub)}</span>` : ''}</span>${icon('chevronRight', 14)}</a>`;
const picker = (id, label, value) => `<div class="row"><span class="grow">${label}</span><span class="row-value"><button type="button" class="picker" id="${id}"><span class="picker-text">${esc(value || 'None')}</span>${icon('chevrons', 11)}</button></span></div>`;

async function setPref(patch, redraw = true) {
  const ok = await Prefs.set(patch);
  if (!ok) toast('Saved on this device. Could not reach your account.');
  if (redraw) SettingsView.render();
}

function draw(data) {
  const { counts, stages, clays } = data;
  const visible = stages.filter((s) => s.is_visible !== false).length;
  const appearance = Prefs.get('appAppearance') || 'System';
  const loggedIn = Auth.isLoggedIn();
  const formCount = formGroups().reduce((n, g) => n + g.items.length, 0);
  host.innerHTML = `
    <div class="page-header"><h1 class="page-title">Settings</h1></div>
    <div class="section"><div class="section-title">${icon('info', 16)}<span>About</span></div><div class="group"><div class="row"><span>Version</span><span class="row-value">${APP.version}</span></div>
      <button type="button" class="row row-link row-btn" id="set-reload"><span class="grow"><span>Reload app</span><span class="caption">Fetch the latest version. Your data stays.</span></span>${icon('refresh', 14)}</button></div></div>
    <div class="section"><div class="section-title">${icon('listChecks', 16)}<span>Workflow</span></div><div class="group">${link('#edit-stages', 'Edit Stages', `${visible} of ${stages.length} stages visible`)}${link('#forms', 'Forms', `${formCount} forms in ${formGroups().length} groups: add, rename or delete`)}</div></div>
    <div class="section"><div class="section-title">${icon('sliders', 16)}<span>Defaults</span></div><div class="group">
      ${picker('set-clay', 'Default Clay', Prefs.get('onboardingDefaultClay'))}
      ${picker('set-method', 'Default Method', Prefs.get('onboardingDefaultFormingMethod'))}
      ${link('#kilns', 'My Kilns')}</div></div>
    <div class="section"><div class="section-title">${icon('cube', 16)}<span>Materials Tracking</span></div><div class="group">
      ${link('#clays', 'Clay Library')}${link('#glaze-components', 'Glaze Components')}${link('#clay-costs', 'Clay Costs')}
      <button type="button" class="row row-link row-btn" id="set-glaze-rules"><span class="grow"><span>Glaze Usage Rules</span><span class="caption">How much glaze each method uses, for glaze cost</span></span>${icon('chevronRight', 14)}</button>
      <button type="button" class="row row-link row-btn" id="set-firing-costs"><span class="grow"><span>Firing Costs</span><span class="caption">Rented kiln price by piece size</span></span>${icon('chevronRight', 14)}</button></div></div>
    <div class="section"><div class="section-title">${icon('chartBar', 16)}<span>Stats</span></div><div class="group">
      ${[['Projects', counts.projects], ['Glazes', counts.glazes], ['Kilns', counts.studios], ['Clays', counts.clays], ['Forms', formCount]]
    .map(([l, n]) => `<div class="row"><span>${l}</span><span class="row-value">${n}</span></div>`).join('')}</div></div>
    <div class="section"><div class="section-title">${icon('palette', 16)}<span>Appearance</span></div><div class="group"><div class="row">${segmented('set-appearance', ['System', 'Light', 'Dark'], appearance, 'segmented--full')}</div></div></div>
    <div class="section"><div class="section-title">${icon('coins', 16)}<span>Currency</span></div><div class="group">
      <div class="row"><label class="row-label" for="set-rate">1 USD =</label><span class="row-value"><input class="row-input" id="set-rate" inputmode="decimal" autocomplete="off" value="${esc(Money.rate())}"><span class="unit">₫</span></span></div></div>
      <div class="section-footer">All prices are in Vietnamese dong (₫). The dollar amount shown next to each price uses this rate. It stays on this device.</div></div>
    <div class="section"><div class="section-title">${icon('sparkle', 16)}<span>AI Import</span></div><div class="group">
      <div class="row"><label class="row-label" for="set-ai-url">Server</label><span class="row-value"><input class="row-input" id="set-ai-url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://mengooms-token.lmlengvn.workers.dev" value="${esc(AiConfig.get().url)}"></span></div>
      <div class="row"><label class="row-label" for="set-ai-token">Token</label><span class="row-value"><input class="row-input" id="set-ai-token" type="password" autocomplete="off" placeholder="Optional" value="${esc(AiConfig.get().token)}"></span></div>
      <button type="button" class="row row-link row-btn" id="set-ai-test"><span class="grow">Test connection</span>${icon('chevronRight', 14)}</button></div>
      <div class="section-footer">The Fill with AI button on New Clay, New Glaze and New Test Tile sends the link, photo and note to an AI service (Google Gemini or OpenAI) through this server, only when you tap Extract. The AI key stays on the server. The default server is your Cloudflare helper; it works on phones too, once Google Drive is connected on that device.</div></div>
    ${loggedIn ? `<div class="section"><div class="section-title">${icon('cloudArrowUp', 16)}<span>Backup</span></div><div class="group">${link('#backups', 'Backup history', 'Live snapshots of your data, restore and download')}</div></div>` : ''}
    <div class="section"><div class="section-title">${icon('lifebuoy', 16)}<span>Help</span></div><div class="group">
      <button type="button" class="row row-link row-btn" id="set-tips"><span class="grow">Helpful Tips</span>${icon('chevronRight', 14)}</button></div></div>
    ${loggedIn ? `<div class="section"><div class="section-title">${icon('person', 16)}<span>Account</span></div><div class="group">
      <div class="row"><span>Login id</span><span class="row-value">${esc(Auth.email() || '—')}</span></div>
      <button type="button" class="row row-link row-btn" id="set-2fa"><span class="grow"><span>Two-step verification</span><span class="caption">${data.twoFactor ? 'On: asks for a code from your authenticator app' : 'Off: add a code from Google Authenticator or a similar app'}</span></span>${icon('chevronRight', 14)}</button>
      ${data.isAdmin ? link('#admin', 'Administration', 'Users, sign-up and their backups') : ''}
      <button type="button" class="row row-btn row-danger" id="set-signout">Sign Out</button></div></div>` : ''}`;

  const $ = (id) => host.querySelector(`#${id}`);
  $('set-clay').onclick = () => {
    const cur = Prefs.get('onboardingDefaultClay');
    const groups = {};
    clays.forEach((c) => { (groups[c.firing_range || 'Other'] ||= []).push(c); });
    const keys = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
    openMenu($('set-clay'), [
      { items: [{ label: 'None', selected: !cur, onSelect: () => setPref({ onboardingDefaultClay: '' }) }] },
      ...keys.map((k) => ({ title: k, items: groups[k].map((c) => ({ label: Library.clayLabel(c), selected: cur === c.name, onSelect: () => setPref({ onboardingDefaultClay: c.name }) })) })),
    ]);
  };
  $('set-method').onclick = () => {
    const cur = Prefs.get('onboardingDefaultFormingMethod');
    openMenu($('set-method'), [{ items: [{ label: 'None', selected: !cur, onSelect: () => setPref({ onboardingDefaultFormingMethod: '' }) },
      ...FORMING_METHODS.map((m) => ({ label: m, selected: cur === m, onSelect: () => setPref({ onboardingDefaultFormingMethod: m }) }))] }]);
  };
  bindSegmented(host, 'set-appearance', (v) => setPref({ appAppearance: v }, false));
  $('set-tips').onclick = () => openHelpfulTips();
  $('set-reload').onclick = () => reloadApp();
  $('set-glaze-rules').onclick = () => openGlazeRules();
  $('set-firing-costs').onclick = () => openFiringCosts();
  $('set-rate').onchange = (e) => { e.target.value = Money.setRate(e.target.value); };
  $('set-ai-url').onchange = (e) => { AiConfig.set({ url: e.target.value.trim() }); };
  $('set-ai-token').onchange = (e) => { AiConfig.set({ token: e.target.value.trim() }); };
  $('set-ai-test').onclick = async () => {
    AiConfig.set({ url: $('set-ai-url').value.trim(), token: $('set-ai-token').value.trim() });
    try {
      const h = await aiHealth();
      toast(h.hasKey ? `AI server is ready (${h.model}).` : 'AI server is running but has no AI key yet. Add GEMINI_API_KEY in Cloudflare.', 5000);
    } catch (e) { toast(e.message, 6000); }
  };
  const tf = $('set-2fa');
  if (tf) tf.onclick = async () => { try { if (await openTwoFactor()) SettingsView.render(); } catch (e) { toast(e.message, 5000); } };
  const out = $('set-signout');
  if (out) out.onclick = async () => { if (await confirmDialog('Sign out?', '', 'Sign Out', true)) Auth.signOut(); };
}

export const SettingsView = {
  async render() {
    host = mount('settings', { narrow: true });
    host.innerHTML = loadingHtml();
    try {
      const me = await Auth.me();
      const [d, stages, clays] = await Promise.all([
        Store.load('projects', 'glazes', 'studios', 'clays'), Library.stages(), Library.clays().catch(() => []),
      ]);
      draw({ counts: { projects: d.projects.length, glazes: d.glazes.length, studios: d.studios.length, clays: d.clays.length }, stages, clays, isAdmin: me?.role === 'admin', twoFactor: !!me?.two_factor });
    } catch (e) {
      host.innerHTML = errorHtml(e);
      host.querySelector('[data-act="retry"]').onclick = () => this.render();
    }
  },
  cleanup() { closeMenu(); host = null; },
};

// ---------------------------------------------------------------------
// My Kilns
// ---------------------------------------------------------------------
let kHost = null;
let kilns = [];

async function selectKiln(chosen) {
  for (const k of kilns) {
    const want = k.id === chosen.id;
    if (!!k.is_selected === want) continue;
    await Store.save('studios', { ...Store.editable(k), is_selected: want });
  }
}

function drawKilns() {
  kHost.innerHTML = `${backHeader('Settings', '#settings')}
    <div class="page-header"><h1 class="page-title">My Kilns</h1>
      <button type="button" class="btn btn-primary btn-sm" id="kl-add">${icon('plus', 14)} Kiln</button></div>
    <div class="callout">${icon('info', 18)}<span><strong>Your kiln data stays private</strong>
      <span class="caption">Add your kilns and cone temps to auto-fill projects. This data is private and never shared.</span></span></div>
    ${kilns.length ? `<div class="group">${kilns.map((k) => `
      <div class="row">
        <span class="kiln-icon ${k.is_selected ? 'is-on' : ''}">${icon('flame', 18)}</span>
        <button type="button" class="kiln-main grow" data-edit="${esc(k.id)}">
          <span class="kiln-name">${esc(k.name)}${k.is_selected ? '<span class="badge badge--sage">Active</span>' : ''}</span>
          <span class="caption">Bisque ${esc(k.bisque_cone_temp)} · Firing ${esc(k.firing_cone_temp)} · ${esc(k.firing_type)}</span></button>
        <button type="button" class="icon-link" data-more="${esc(k.id)}" aria-label="Options for ${esc(k.name)}">${icon('dotsRing', 22)}</button>
      </div>`).join('')}</div>`
    : emptyHtml({ icon: 'flame', title: 'No Kilns', text: 'Add your first kiln to set default cone temps and firing type.' })}`;
  bindBack(kHost, go);
  const reload = () => KilnsView.render();
  kHost.querySelector('#kl-add').onclick = async () => { if (await LibrarySheets.kiln()) reload(); };
  kHost.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = async () => { if (await LibrarySheets.kiln(kilns.find((x) => x.id === b.dataset.edit))) reload(); };
  });
  kHost.querySelectorAll('[data-more]').forEach((b) => {
    b.onclick = () => {
      const k = kilns.find((x) => x.id === b.dataset.more);
      openMenu(b, [{ items: [
        ...(k.is_selected ? [] : [{ label: 'Select', onSelect: async () => { try { await selectKiln(k); } catch (e) { toast(`Could not select: ${e.message}`, 5000); } reload(); } }]),
        { label: 'Duplicate', onSelect: async () => { try { await duplicateKiln(k); toast('Kiln duplicated'); } catch (e) { toast(`Could not duplicate: ${e.message}`, 5000); } reload(); } },
        { label: 'Delete', destructive: true, onSelect: async () => {
          if (!(await confirmDialog(`Delete "${k.name}"?`, '', 'Delete', true))) return;
          try { await Store.remove('studios', k.id); } catch (e) { toast(`Could not delete: ${e.message}`, 5000); }
          reload();
        } },
      ] }]);
    };
  });
}

export const KilnsView = {
  async render() {
    kHost = mount('kilns', { narrow: true });
    kHost.innerHTML = loadingHtml();
    try {
      kilns = await Library.kilns();
    } catch (e) {
      kHost.innerHTML = errorHtml(e);
      kHost.querySelector('[data-act="retry"]').onclick = () => this.render();
      return;
    }
    drawKilns();
  },
  cleanup() { closeMenu(); kHost = null; },
};
