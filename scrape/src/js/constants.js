// Mirrors the Swift enums in the iOS app (Models/Studio.swift, GlazeApplication.swift, Clay.swift, Stage.swift).
const PP = {
  FORMING_METHODS: ['Wheel Thrown', 'Handbuilt', 'Slip Cast', 'Coiled', 'Pinched', 'Slab Built', 'Other'],

  CONES: [
    'Cone 022', 'Cone 018', 'Cone 06', 'Cone 04', 'Cone 02', 'Cone 01',
    'Cone 1', 'Cone 2', 'Cone 3', 'Cone 4', 'Cone 5', 'Cone 6',
    'Cone 7', 'Cone 8', 'Cone 9', 'Cone 10', 'Cone 11', 'Cone 12',
  ],

  FIRING_TYPES: ['Oxidation', 'Reduction', 'Soda', 'Raku', 'Pit', 'Wood', 'Other'],

  // Kiln Type picker in the new-piece "Firing Details" card: Electric, Gas, then every FiringType.
  KILN_TYPES: ['Electric', 'Gas', 'Oxidation', 'Reduction', 'Soda', 'Raku', 'Pit', 'Wood', 'Other'],

  CLAY_TYPES: ['Stoneware', 'Porcelain', 'Earthenware', 'Terracotta', 'Raku', 'Mid-Fire', 'Other'],

  GLAZE_LOCATIONS: ['Inside', 'Outside', 'Rim', 'Foot', 'All Over', 'Top Half', 'Bottom Half'],
  // Chip options for a location picker: the known values, plus a stored value we don't know (§5),
  // shown as-is so it stays selected and is kept on save instead of being replaced.
  glazeLocationOptions(current) {
    const cur = (current || '').trim();
    return cur && !this.GLAZE_LOCATIONS.includes(cur) ? [...this.GLAZE_LOCATIONS, cur] : this.GLAZE_LOCATIONS;
  },
  GLAZE_METHODS: ['Dip', 'Pour', 'Brush', 'Spray', 'Top Coat', 'Bottom Coat'],
  TIMED_METHODS: ['Dip', 'Pour'],
  COATED_METHODS: ['Brush', 'Spray', 'Top Coat', 'Bottom Coat'],

  POTTERY_COLORS: [
    { name: 'White', hex: '#FFFFFF' }, { name: 'Cream', hex: '#FFF7E0' },
    { name: 'Tan', hex: '#D1B58C' }, { name: 'Brown', hex: '#8C5E3D' },
    { name: 'Red', hex: '#CC3326' }, { name: 'Orange', hex: '#FF9500' },
    { name: 'Yellow', hex: '#F2D94D' }, { name: 'Green', hex: '#4D9959' },
    { name: 'Blue', hex: '#4073BF' }, { name: 'Purple', hex: '#8C4DA6' },
    { name: 'Pink', hex: '#E68099' }, { name: 'Black', hex: '#000000' },
    { name: 'Gray', hex: '#8E8E93' }, { name: 'Clear', hex: '#D9EDF2' },
    { name: 'Speckled', hex: '#B3A68C' }, { name: 'Multicolor', hex: '#9980B3' },
  ],

  // StageConfiguration.defaultConfigurations. Used in memory only when the account has
  // no synced stage configurations; never written, so it can't duplicate the iOS seed.
  DEFAULT_STAGES: [
    { base_name: 'Draft', display_name: 'Draft', icon: 'lightbulb', color_category: 'planning', sort_order: 0, stage_type: 'generic' },
    { base_name: 'Project', display_name: 'Project', icon: 'hands.sparkles', color_category: 'active', sort_order: 1, stage_type: 'generic' },
    { base_name: 'Bisque Kiln', display_name: 'Bisque Kiln', icon: 'flame', color_category: 'firing', sort_order: 2, stage_type: 'kiln' },
    { base_name: 'Glazing', display_name: 'Glazing', icon: 'paintbrush', color_category: 'active', sort_order: 3, stage_type: 'glazing' },
    { base_name: 'Firing Kiln', display_name: 'Firing Kiln', icon: 'flame.fill', color_category: 'firing', sort_order: 4, stage_type: 'kiln' },
    { base_name: 'Complete', display_name: 'Complete', icon: 'checkmark.circle', color_category: 'complete', sort_order: 5, stage_type: 'completion' },
    { base_name: 'Sold', display_name: 'Sold', icon: 'dollarsign.circle', color_category: 'complete', sort_order: 6, stage_type: 'sale' },
    { base_name: 'Archived', display_name: 'Archived', icon: 'archivebox', color_category: 'complete', sort_order: 7, stage_type: 'archive' },
  ],

  STAGE_COLOR_VAR: {
    planning: 'var(--stage-planning)',
    active: 'var(--stage-active)',
    firing: 'var(--stage-firing)',
    complete: 'var(--stage-complete)',
  },

  FREE_GLAZE_LAYER_LIMIT: 2,

  // GlazeComponentCategory (in display order) and GlazeComponentMaterial.defaultMaterials.
  MATERIAL_CATEGORIES: ['Boron Sources', 'Silica & Alumina', 'Feldspars', 'Alkaline Earth Fluxes', 'Binders & Suspenders', 'Colorants & Opacifiers', 'Other'],
  DEFAULT_MATERIALS: [["Frit 3134", "Boron Sources"], ["Frit 3124", "Boron Sources"], ["Frit 3110", "Boron Sources"], ["Frit 3195", "Boron Sources"], ["Gerstley Borate", "Boron Sources"], ["Silica (200 mesh)", "Silica & Alumina"], ["EPK Kaolin", "Silica & Alumina"], ["Tile 6 Kaolin", "Silica & Alumina"], ["Kaolin (other)", "Silica & Alumina"], ["Calcined Alumina", "Silica & Alumina"], ["Feldspar (G200-EU)", "Feldspars"], ["Nepheline Syenite", "Feldspars"], ["Cornwall Stone", "Feldspars"], ["Custer Feldspar", "Feldspars"], ["Minspar 200", "Feldspars"], ["Whiting (Calcium Carbonate)", "Alkaline Earth Fluxes"], ["Talc", "Alkaline Earth Fluxes"], ["Dolomite", "Alkaline Earth Fluxes"], ["Wollastonite", "Alkaline Earth Fluxes"], ["Barium Carbonate", "Alkaline Earth Fluxes"], ["Strontium Carbonate", "Alkaline Earth Fluxes"], ["Zinc Oxide", "Alkaline Earth Fluxes"], ["Bentonite", "Binders & Suspenders"], ["Veegum-T", "Binders & Suspenders"], ["CMC Gum", "Binders & Suspenders"], ["Titanium Dioxide", "Colorants & Opacifiers"], ["Zircopax", "Colorants & Opacifiers"], ["Tin Oxide", "Colorants & Opacifiers"], ["Red Iron Oxide", "Colorants & Opacifiers"], ["Yellow Iron Oxide", "Colorants & Opacifiers"], ["Black Iron Oxide", "Colorants & Opacifiers"], ["Copper Carbonate", "Colorants & Opacifiers"], ["Copper Oxide", "Colorants & Opacifiers"], ["Cobalt Carbonate", "Colorants & Opacifiers"], ["Cobalt Oxide", "Colorants & Opacifiers"], ["Manganese Dioxide", "Colorants & Opacifiers"], ["Chrome Oxide", "Colorants & Opacifiers"], ["Nickel Oxide", "Colorants & Opacifiers"], ["Rutile", "Colorants & Opacifiers"], ["Mason Stain", "Colorants & Opacifiers"], ["Bone Ash", "Other"], ["Spodumene", "Other"], ["Petalite", "Other"], ["Wood Ash", "Other"]],
  RECIPE_UNITS: ['g', 'kg', 'lb', 'oz', 'wt%'],

  APP_STORE_URL: 'https://apps.apple.com/us/app/pottery-pal/id6761583907',
  PLAY_STORE_URL: 'https://play.google.com/store/apps/details?id=com.grizzlystack.potterytracker&hl=en_US',
  // RevenueCat > Project settings > Apps > Web Billing app > Public API key (starts with "rcb_").
  // Public by design (safe in the browser). Leave empty to hide web checkout and point to the iPhone app.
  REVENUECAT_WEB_API_KEY: '<REDACTED_REVENUECAT_KEY>',
  SUPPORT_EMAIL: 'pottery.pal.support@gmail.com',
  APP_VERSION: '4.1.0',
};

window.PP = PP;
