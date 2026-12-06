// Row builders for every user-data table. Each returns exactly the columns the table holds.
import { TIMED_METHODS } from './constants.js?v=77c6dbcb66';
import { cleanSuppliers } from '../ui/suppliers.js?v=77c6dbcb66';

const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();

/** Columns every row carries. */
function stamp(f, withDeleted = true) {
  const t = now();
  const base = { id: f.id || uuid(), created_at: f.created_at || t, updated_at: t };
  return withDeleted ? { ...base, deleted_at: null } : base;
}
const or = (v, d) => (v === undefined || v === null || v === '' ? d : v);

export const Records = {
  project(f) {
    return {
      ...stamp(f), name: f.name, form: f.form || '', clay_body: f.clay_body || '',
      forming_method: f.forming_method || 'Wheel Thrown', location: f.location || '',
      weight_pounds: f.weight_pounds || 0, weight_ounces: f.weight_ounces || 0, weight_kg: f.weight_kg || 0,
      weight_unit: f.weight_unit || 'kg',
      dim_length: f.dim_length || 0, dim_width: f.dim_width || 0, dim_height: f.dim_height || 0, dim_unit: f.dim_unit || 'cm',
      customer_tag: f.customer_tag || '', order_number: f.order_number || '', notes: f.notes || '',
      display_photo_id: f.display_photo_id || null, final_color: f.final_color || null,
      sale_price: f.sale_price ?? null, studio_name: f.studio_name || '', cone_temp: f.cone_temp || '',
      glaze_area_cm2: f.glaze_area_cm2 ?? null,
      // Hình học món cho diện tích men và tiền đất (2026-12-03), đơn vị cm và g; null = dùng mặc định / theo Form.
      wall_cm: f.wall_cm ?? null, base_cm: f.base_cm ?? null, has_handle: f.has_handle ?? null, single_fire: f.single_fire ?? null, firing_provider_id: f.firing_provider_id ?? null,
      handle_l_cm: f.handle_l_cm ?? null, handle_w_cm: f.handle_w_cm ?? null, handle_t_cm: f.handle_t_cm ?? null,
      handle_weight_g: f.handle_weight_g ?? null,
      // Kích thước đo lúc nào: 'wet' (mặc định) hoặc 'fired'; độ co của đất lúc lưu, để quy về ướt (2026-12-03).
      dim_stage: f.dim_stage === 'fired' ? 'fired' : 'wet', fired_shrink_pct: f.fired_shrink_pct ?? null,
      weight_stage: f.weight_stage === 'fired' ? 'fired' : 'wet',
    };
  },

  collection(f) {
    return {
      ...stamp(f), name: f.name, form: f.form || '', clay_body: f.clay_body || '',
      forming_method: f.forming_method || 'Wheel Thrown', quantity: f.quantity || 1,
      location: f.location || '', notes: f.notes || '', studio_name: f.studio_name || '', cone_temp: f.cone_temp || '',
      weight_pounds: f.weight_pounds || 0, weight_ounces: f.weight_ounces || 0, weight_kg: f.weight_kg || 0,
      weight_unit: f.weight_unit || 'kg', all_weights_same: f.all_weights_same !== false,
      dim_length: f.dim_length || 0, dim_width: f.dim_width || 0, dim_height: f.dim_height || 0, dim_unit: f.dim_unit || 'cm',
      all_dimensions_same: f.all_dimensions_same !== false,
      display_photo_item_index: f.display_photo_item_index ?? null,
      // Hình học cho diện tích men và tiền đất, dùng chung cho mọi item (2026-12-03); ý nghĩa như ở project.
      glaze_area_cm2: f.glaze_area_cm2 ?? null,
      wall_cm: f.wall_cm ?? null, base_cm: f.base_cm ?? null, has_handle: f.has_handle ?? null, single_fire: f.single_fire ?? null, firing_provider_id: f.firing_provider_id ?? null,
      handle_l_cm: f.handle_l_cm ?? null, handle_w_cm: f.handle_w_cm ?? null, handle_t_cm: f.handle_t_cm ?? null,
      handle_weight_g: f.handle_weight_g ?? null,
      dim_stage: f.dim_stage === 'fired' ? 'fired' : 'wet', fired_shrink_pct: f.fired_shrink_pct ?? null,
      weight_stage: f.weight_stage === 'fired' ? 'fired' : 'wet',
    };
  },

  collectionItem(f) {
    const nullable = ['weight_pounds', 'weight_ounces', 'weight_kg', 'dim_length', 'dim_width', 'dim_height',
      'clay_body', 'forming_method', 'form', 'cone_temp', 'sale_price', 'image_path', 'thumbnail_path', 'stage', 'firing_provider_id'];
    const row = { ...stamp(f), collection_id: f.collection_id, item_index: f.item_index, notes: f.notes || '' };
    for (const k of nullable) row[k] = f[k] ?? null;
    return row;
  },

  stageEntry(f) {
    return {
      ...stamp({}), project_id: f.project_id || null, collection_id: f.collection_id || null, stage: f.stage,
      date: f.date || now(), location: f.location || '', notes: f.notes || '',
      firing_cone: f.firing_cone || '', kiln_type: f.kiln_type || '',
    };
  },

  glazeApplication(f) {
    return {
      ...stamp({}), project_id: f.project_id || null, collection_id: f.collection_id || null,
      collection_item_id: f.collection_item_id || null, glaze_id: f.glaze_id || null, sequence: f.sequence,
      glaze_location: f.glaze_location, method: f.method, dip_time_seconds: f.dip_time_seconds || 0,
      coats: f.coats || 1, notes: f.notes || '', result: f.result || '',
    };
  },

  photo(f) {
    return {
      ...stamp(f), project_id: f.project_id || null, collection_id: f.collection_id || null,
      glaze_application_id: f.glaze_application_id || null, test_tile_id: f.test_tile_id || null, glaze_result_id: f.glaze_result_id || null,
      // Album ảnh của men và đất (2026-12-03, js/ui/album.js).
      glaze_id: f.glaze_id || null, clay_id: f.clay_id || null,
      sort_order: Number.isFinite(f.sort_order) ? f.sort_order : null, // thứ tự kéo thả trong album (js/ui/photo-tools.js)
      category: f.category || 'Process', captured_at: f.captured_at || now(), notes: f.notes || '',
      crop_offset_x: f.crop_offset_x ?? null, crop_offset_y: f.crop_offset_y ?? null, crop_scale: f.crop_scale ?? null,
      image_path: f.image_path ?? null, thumbnail_path: f.thumbnail_path ?? null,
      // Bản gốc trước lần sửa ảnh đầu tiên (js/ui/photo-editor.js), để Restore original.
      original_image_path: f.original_image_path ?? null, original_thumbnail_path: f.original_thumbnail_path ?? null,
    };
  },

  testTile(f) {
    const rating = Number(f.rating);
    return {
      ...stamp(f, false), name: f.name || '', layers: normalizeLayers(f.layers),
      clay_body: f.clay_body || '', cone_temp: f.cone_temp || '', atmosphere: f.atmosphere || '',
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null, is_favorite: f.is_favorite === true,
      notes: f.notes || '', tested_at: f.tested_at || now(),
    };
  },

  clay(f) {
    return {
      ...stamp(f), name: f.name, brand: f.brand || '', clay_type: f.clay_type || 'Stoneware',
      cone_temp: f.cone_temp || 'Cone 6', firing_range: f.firing_range || '', color_wet: f.color_wet || '',
      color_fired: f.color_fired || '', shrinkage: f.shrinkage || '', is_food_safe: f.is_food_safe !== false,
      notes: f.notes || '', image_path: f.image_path ?? null, thumbnail_path: f.thumbnail_path ?? null,
      last_used_at: f.last_used_at ?? null,
      suppliers: cleanSuppliers(f.suppliers), // bảng nhà cung cấp (2026-12-03)
    };
  },

  glaze(f) {
    return {
      ...stamp(f), name: f.name, brand: f.brand || '', code: f.code || null, firing_range: f.firing_range || '',
      cone_temp: f.cone_temp || 'Cone 6', is_food_safe: !!f.is_food_safe, notes: f.notes || '',
      tags_raw: f.tags_raw || null, display_image_path: f.display_image_path ?? null,
      display_thumbnail_path: f.display_thumbnail_path ?? null,
      suppliers: cleanSuppliers(f.suppliers), // bảng nhà cung cấp (2026-12-03)
    };
  },

  kiln(f) {
    const firing = f.firing_cone_temp || 'Cone 6';
    return {
      ...stamp(f), name: f.name || 'My Kiln', default_cone_temp: firing, bisque_cone_temp: f.bisque_cone_temp || 'Cone 06',
      firing_cone_temp: firing, firing_type: f.firing_type || 'Oxidation', default_kiln_type: f.default_kiln_type ?? 'Electric',
      is_selected: !!f.is_selected,
    };
  },

  recipeComponent(f) {
    return { ...stamp({}), glaze_id: f.glaze_id, material_name: f.material_name, amount: f.amount, unit: f.unit || 'g', sequence: f.sequence };
  },

  componentMaterial(f) {
    return { ...stamp({}), name: f.name, category: f.category || 'Other', is_default: !!f.is_default, is_enabled: true, sort_order: f.sort_order || 0 };
  },

  persistedCombo(f) {
    return {
      ...stamp({}), glaze_names_raw: f.glaze_names_raw, custom_name: f.custom_name || '', clay_body: '', cone_temp: '', method: '',
      dip_time_seconds: 0, notes: '', is_imported: false, hero_image_path: null, hero_thumbnail_path: null,
    };
  },

  materialCost(f) {
    return { ...stamp({}), material_name: f.material_name, cost_per_unit: f.cost_per_unit, unit: f.unit || 'lb', category: f.category || 'Clay',
      pack_price: f.pack_price ?? null, pack_size: f.pack_size ?? null, pack_unit: f.pack_unit ?? null };
  },

  stageConfig(f) {
    return {
      ...stamp(f), base_name: f.base_name, display_name: f.display_name || f.base_name, icon: f.icon || 'circle',
      color_category: f.color_category || 'active', sort_order: f.sort_order ?? 0, stage_type: f.stage_type || 'generic',
      is_visible: f.is_visible !== false,
    };
  },
};

/** Test-tile layers: timed methods keep seconds (coats 1); coated methods keep coats (0 seconds). */
function normalizeLayers(raw) {
  let list = raw;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list)) return [];
  return list.filter((l) => l && typeof l === 'object').map((l) => {
    const timed = TIMED_METHODS.includes(l.method);
    const out = {
      ...l, glaze_id: l.glaze_id || null, glaze_name: l.glaze_name || '', brand: l.brand || '', method: l.method || 'Dip',
      dip_time_seconds: timed ? Number(l.dip_time_seconds) || 0 : 0,
      coats: timed ? 1 : Math.max(1, Number(l.coats) || 1),
    };
    for (const k of ['location', 'notes']) if (typeof out[k] !== 'string' || !out[k].trim()) delete out[k];
    return out;
  });
}

export { or };
