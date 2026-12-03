// Domain constants: the option lists and limits the product is built around.

export const FORMING_METHODS = ['Wheel Thrown', 'Handbuilt', 'Slip Cast', 'Coiled', 'Pinched', 'Slab Built', 'Other'];

export const CONES = [
  'Cone 022', 'Cone 018', 'Cone 06', 'Cone 04', 'Cone 02', 'Cone 01',
  'Cone 1', 'Cone 2', 'Cone 3', 'Cone 4', 'Cone 5', 'Cone 6',
  'Cone 7', 'Cone 8', 'Cone 9', 'Cone 10', 'Cone 11', 'Cone 12',
];

export const FIRING_TYPES = ['Oxidation', 'Reduction', 'Soda', 'Raku', 'Pit', 'Wood', 'Other'];
export const KILN_TYPES = ['Electric', 'Gas', ...FIRING_TYPES];
export const CLAY_TYPES = ['Stoneware', 'Porcelain', 'Earthenware', 'Terracotta', 'Raku', 'Mid-Fire', 'Other'];

// Thứ tự theo yêu cầu của cậu (2026-12-03); mặc định là mục đầu: All Over, Brush.
export const GLAZE_LOCATIONS = ['All Over', 'Inside', 'Outside', 'Rim', 'Foot', 'Top Half', 'Bottom Half'];
export const GLAZE_METHODS = ['Brush', 'Dip', 'Pour', 'Sponge', 'Splatter', 'Stipple', 'Trail', 'Spray', 'Bubble', 'Top Coat', 'Bottom Coat'];
/** Dip and Pour record a hold time; the others record a number of coats. */
export const TIMED_METHODS = ['Dip', 'Pour'];
export const COATED_METHODS = ['Brush', 'Sponge', 'Splatter', 'Stipple', 'Trail', 'Spray', 'Bubble', 'Top Coat', 'Bottom Coat'];

/** Location chips: the known list plus any unknown stored value, so it stays selected. */
export function glazeLocationOptions(current) {
  const value = (current || '').trim();
  return value && !GLAZE_LOCATIONS.includes(value) ? [...GLAZE_LOCATIONS, value] : GLAZE_LOCATIONS;
}

export const POTTERY_COLORS = [
  ['White', '#FFFFFF'], ['Cream', '#FFF7E0'], ['Tan', '#D1B58C'], ['Brown', '#8C5E3D'],
  ['Red', '#CC3326'], ['Orange', '#FF9500'], ['Yellow', '#F2D94D'], ['Green', '#4D9959'],
  ['Blue', '#4073BF'], ['Purple', '#8C4DA6'], ['Pink', '#E68099'], ['Black', '#000000'],
  ['Gray', '#8E8E93'], ['Clear', '#D9EDF2'], ['Speckled', '#B3A68C'], ['Multicolor', '#9980B3'],
].map(([name, hex]) => ({ name, hex }));

export const DEFAULT_STAGES = [
  { base_name: 'Draft', icon: 'lightbulb', color_category: 'planning', stage_type: 'generic' },
  { base_name: 'Project', icon: 'hands.sparkles', color_category: 'active', stage_type: 'generic' },
  { base_name: 'Bisque Kiln', icon: 'flame', color_category: 'firing', stage_type: 'kiln' },
  { base_name: 'Glazing', icon: 'paintbrush', color_category: 'active', stage_type: 'glazing' },
  { base_name: 'Firing Kiln', icon: 'flame.fill', color_category: 'firing', stage_type: 'kiln' },
  { base_name: 'Complete', icon: 'checkmark.circle', color_category: 'complete', stage_type: 'completion' },
  { base_name: 'Sold', icon: 'dollarsign.circle', color_category: 'complete', stage_type: 'sale' },
  { base_name: 'Archived', icon: 'archivebox', color_category: 'complete', stage_type: 'archive' },
].map((s, i) => ({ ...s, display_name: s.base_name, sort_order: i }));

export const STAGE_COLOR_VAR = {
  planning: 'var(--stage-planning)',
  active: 'var(--stage-active)',
  firing: 'var(--stage-firing)',
  complete: 'var(--stage-complete)',
};

export const MATERIAL_CATEGORIES = [
  'Boron Sources', 'Silica & Alumina', 'Feldspars', 'Alkaline Earth Fluxes',
  'Binders & Suspenders', 'Colorants & Opacifiers', 'Other',
];

const MATERIALS_BY_CATEGORY = {
  'Boron Sources': ['Frit 3134', 'Frit 3124', 'Frit 3110', 'Frit 3195', 'Gerstley Borate'],
  'Silica & Alumina': ['Silica (200 mesh)', 'EPK Kaolin', 'Tile 6 Kaolin', 'Kaolin (other)', 'Calcined Alumina'],
  Feldspars: ['Feldspar (G200-EU)', 'Nepheline Syenite', 'Cornwall Stone', 'Custer Feldspar', 'Minspar 200'],
  'Alkaline Earth Fluxes': ['Whiting (Calcium Carbonate)', 'Talc', 'Dolomite', 'Wollastonite', 'Barium Carbonate', 'Strontium Carbonate', 'Zinc Oxide'],
  'Binders & Suspenders': ['Bentonite', 'Veegum-T', 'CMC Gum'],
  'Colorants & Opacifiers': [
    'Titanium Dioxide', 'Zircopax', 'Tin Oxide', 'Red Iron Oxide', 'Yellow Iron Oxide', 'Black Iron Oxide',
    'Copper Carbonate', 'Copper Oxide', 'Cobalt Carbonate', 'Cobalt Oxide', 'Manganese Dioxide',
    'Chrome Oxide', 'Nickel Oxide', 'Rutile', 'Mason Stain',
  ],
  Other: ['Bone Ash', 'Spodumene', 'Petalite', 'Wood Ash'],
};
/** [name, category] pairs in display order. */
export const DEFAULT_MATERIALS = MATERIAL_CATEGORIES.flatMap((c) => MATERIALS_BY_CATEGORY[c].map((n) => [n, c]));
export const RECIPE_UNITS = ['g', 'kg', 'lb', 'oz', 'wt%'];

export const APP = { version: '4.1.0', name: 'MENGOOMS' };
