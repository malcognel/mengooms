// Libraries the forms pick from: clays, kilns, glazes, stages and glaze materials.
import { Store } from '../core/store.js?v=602dc3a6e4';
import { Prefs } from '../core/prefs.js?v=602dc3a6e4';
import { byName } from '../core/dom.js?v=602dc3a6e4';
import { DEFAULT_STAGES, DEFAULT_MATERIALS, MATERIAL_CATEGORIES } from './constants.js?v=602dc3a6e4';
import { Records } from './records.js?v=602dc3a6e4';

export const Library = {
  async clays() { return (await Store.list('clays')).sort(byName); },
  async kilns() { return (await Store.list('studios')).sort(byName); },
  async glazes() { return (await Store.list('glazes')).sort(byName); },

  /** Stage configurations; the built-in defaults stand in (never written) while the account has none. */
  async stages() {
    let rows = [];
    try { rows = await Store.list('stage_configurations'); } catch { rows = []; }
    const configs = rows.length ? uniqueStages(rows) : DEFAULT_STAGES.map((s) => ({ ...s, id: `default-${s.base_name}`, is_visible: true }));
    return configs.sort((a, b) => a.sort_order - b.sort_order);
  },

  /** Synced materials plus built-ins the account has not stored yet (virtual until edited). */
  async materials() {
    let rows = [];
    try { rows = await Store.list('glaze_component_materials'); } catch { rows = []; }
    const have = new Set(rows.map((r) => (r.name || '').toLowerCase()));
    const virtual = DEFAULT_MATERIALS
      .filter(([name]) => !have.has(name.toLowerCase()))
      .map(([name, category], i) => ({ id: `default:${name}`, name, category, is_default: true, is_enabled: true, sort_order: i, virtual: true }));
    const rank = (m) => MATERIAL_CATEGORIES.indexOf(m.category || 'Other');
    return [...rows, ...virtual].sort((a, b) => rank(a) - rank(b) || (a.sort_order || 0) - (b.sort_order || 0) || byName(a, b));
  },

  /** Save a material; a virtual one is created first. */
  async saveMaterial(material, patch = {}) {
    const base = material.virtual
      ? { ...Records.componentMaterial({ name: material.name, category: material.category, sort_order: material.sort_order }), is_default: true }
      : { ...material };
    delete base.virtual;
    return Store.save('glaze_component_materials', { ...Store.editable(base), ...patch });
  },

  clayLabel: (c) => (c.brand ? `${c.name} — ${c.brand}` : c.name),

  shrinkagePercent(clay) {
    const n = parseFloat(String(clay?.shrinkage || '').replace('%', '').trim());
    return Number.isFinite(n) ? n : 0;
  },

  /** Clay menu sections: Recent (three newest used), then one per firing range, "Other" last. */
  claySections(clays, isSelected, onSelect) {
    const item = (c) => ({ label: this.clayLabel(c), selected: !!isSelected(c), onSelect: () => onSelect(c) });
    const recent = clays.filter((c) => c.last_used_at).sort((a, b) => new Date(b.last_used_at) - new Date(a.last_used_at)).slice(0, 3);
    const groups = {};
    for (const c of clays) (groups[c.firing_range || 'Other'] ||= []).push(c);
    const keys = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
    return [
      ...(recent.length ? [{ title: 'Recent', items: recent.map(item) }] : []),
      ...keys.map((k) => ({ title: k, items: groups[k].map(item) })),
    ];
  },

  /** Clay picker menu: sections, then "+ Add New Clay Body" and, while one is set, "None". */
  clayPickerSections(clays, value, { onSelect, onAddNew, onNone }) {
    const v = (value || '').toLowerCase();
    return [
      ...this.claySections(clays, (c) => !!v && (c.name || '').toLowerCase() === v, onSelect),
      { items: [{ label: '+ Add New Clay Body', onSelect: onAddNew }, ...(value ? [{ label: 'None', onSelect: onNone }] : [])] },
    ];
  },

  /** Picking a clay stamps its last-used date, which feeds the Recent section. */
  async markClayUsed(clay) {
    if (!clay?.id) return;
    clay.last_used_at = new Date().toISOString();
    await Store.save('clays', Store.editable(clay)).catch(() => {});
  },

  /** The default clay from settings, matched loosely (case, hyphens, brand prefix). */
  defaultClay(clays) {
    const saved = Prefs.get('onboardingDefaultClay') || '';
    if (!saved || saved === 'I use multiple') return null;
    const norm = (v) => (v || '').toLowerCase().replace(/-/g, '');
    const n = norm(saved);
    const match = clays.find((c) => (c.name || '').toLowerCase() === saved.toLowerCase())
      || clays.find((c) => norm(c.name).includes(n) || n.includes(norm(c.name)) || norm(`${c.brand} ${c.name}`).includes(n));
    return match ? { clay: match, name: match.name } : { clay: null, name: saved };
  },

  /** The selected kiln, else the first. */
  defaultKiln: (kilns) => kilns.find((k) => k.is_selected) || kilns[0] || null,

  kilnSections(kilns, kiln, onPick) {
    return [{ items: [
      { label: 'None', selected: !kiln, onSelect: () => onPick(null) },
      ...kilns.map((k) => ({ label: `${k.name} · ${k.firing_cone_temp}`, selected: kiln?.id === k.id, onSelect: () => onPick(k) })),
    ] }];
  },
};

/** Two devices can each seed the defaults; keep one row per stage: the most recently edited. */
function uniqueStages(rows) {
  const keep = new Map();
  for (const r of rows) {
    const cur = keep.get(r.base_name);
    if (!cur) { keep.set(r.base_name, r); continue; }
    const t = Date.parse(r.updated_at || 0) || 0;
    const tc = Date.parse(cur.updated_at || 0) || 0;
    if (t !== tc ? t > tc : String(r.id).toUpperCase() < String(cur.id).toUpperCase()) keep.set(r.base_name, r);
  }
  return [...keep.values()];
}
