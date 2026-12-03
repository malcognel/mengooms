// Server-side functions (RPC). Return column names match what the hosted service returns.
import { HttpError } from './errors.js?v=e692893807';

const lower = (s) => (s || '').toLowerCase();

/** Great-circle distance in km. */
function haversine(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** One feed row with the per-caller flags (liked, saved) and joined author fields. */
function feedRow(s, post, viewer) {
  const author = s.rows('community_profiles').find((p) => p.app_user_id === post.app_user_id) || {};
  const count = (table) => s.rows(table).filter((r) => r.post_id === post.id).length;
  const mine = (table) => !!viewer && s.rows(table).some((r) => r.post_id === post.id && r.app_user_id === viewer);
  return {
    post_id: post.id, app_user_id: post.app_user_id, caption: post.caption, project_name: post.project_name, form: post.form,
    clay_body: post.clay_body, forming_method: post.forming_method, cone_temp: post.cone_temp, studio_name: post.studio_name,
    firing_type: post.firing_type, photo_urls: post.photo_urls, glaze_info: post.glaze_info, created_at: post.created_at,
    author_display_name: author.display_name || '', author_profile_photo_url: author.profile_photo_url || null,
    comment_count: count('community_comments'), like_count: count('community_likes'),
    is_saved: mine('community_saves'), is_liked: mine('community_likes'),
    post_type: post.post_type, visibility: post.visibility, final_color: post.final_color || '',
  };
}

function sortedPage(rows, { p_limit = 20, p_offset = 0 }) {
  return rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(p_offset, p_offset + p_limit);
}

const hasAll = (info, names) => names.every((n) => (info || []).some((g) => lower(g.name) === lower(n)));

export const rpcHandlers = {
  get_community_feed(s, p, ctx) {
    const viewer = ctx.appUserId;
    const myStudios = s.rows('studio_members').filter((m) => m.app_user_id === viewer).map((m) => lower(s.rows('studios').find((x) => x.id === m.studio_id)?.name));
    let rows = s.rows('community_posts').filter((post) => post.visibility !== 'studio' || myStudios.includes(lower(post.studio_name)));
    if (p.p_post_id) rows = rows.filter((r) => r.id === p.p_post_id);
    if (p.p_post_type) rows = rows.filter((r) => r.post_type === p.p_post_type);
    if (p.p_clay_body) rows = rows.filter((r) => lower(r.clay_body) === lower(p.p_clay_body));
    if (p.p_cone_temp) rows = rows.filter((r) => r.cone_temp === p.p_cone_temp);
    if (p.p_forming_method) rows = rows.filter((r) => r.forming_method === p.p_forming_method);
    if (p.p_firing_type) rows = rows.filter((r) => r.firing_type === p.p_firing_type);
    if (p.p_studio_name) rows = rows.filter((r) => lower(r.studio_name) === lower(p.p_studio_name));
    if (p.p_final_color) rows = rows.filter((r) => r.final_color === p.p_final_color);
    if (p.p_glaze_names?.length) rows = rows.filter((r) => hasAll(r.glaze_info, p.p_glaze_names));
    if (p.p_search) {
      const q = lower(p.p_search);
      rows = rows.filter((r) => [r.caption, r.project_name, r.clay_body, r.form].some((v) => lower(v).includes(q)));
    }
    return sortedPage(rows.map((r) => feedRow(s, r, viewer)), p);
  },

  get_saved_posts(s, p, ctx) {
    const saved = new Set(s.rows('community_saves').filter((r) => r.app_user_id === ctx.appUserId).map((r) => r.post_id));
    return sortedPage(s.rows('community_posts').filter((r) => saved.has(r.id)).map((r) => feedRow(s, r, ctx.appUserId)), p);
  },

  get_user_posts(s, p, ctx) {
    return sortedPage(s.rows('community_posts').filter((r) => r.app_user_id === p.p_app_user_id).map((r) => feedRow(s, r, ctx.appUserId)), p);
  },

  get_user_profile(s, p, ctx) {
    const profile = s.rows('community_profiles').find((x) => x.app_user_id === p.p_app_user_id);
    if (!profile) return [];
    const follows = s.rows('community_follows');
    return [{
      app_user_id: profile.app_user_id, display_name: profile.display_name, studio_name: profile.studio_name || '', bio: profile.bio || '',
      profile_photo_url: profile.profile_photo_url || null, created_at: profile.created_at,
      post_count: s.rows('community_posts').filter((r) => r.app_user_id === profile.app_user_id).length,
      follower_count: follows.filter((f) => f.following_id === profile.app_user_id).length,
      following_count: follows.filter((f) => f.follower_id === profile.app_user_id).length,
      is_following: follows.some((f) => f.follower_id === ctx.appUserId && f.following_id === profile.app_user_id),
      is_own_profile: profile.app_user_id === ctx.appUserId,
    }];
  },

  search_studios(s, p) {
    const q = lower(p.p_search);
    const radius = p.p_radius_km ?? 80;
    const hasPoint = p.p_lat != null && p.p_lng != null;
    return s.rows('studios')
      .map((st) => ({ ...st, distance_km: hasPoint ? haversine(p.p_lat, p.p_lng, st.latitude, st.longitude) : null }))
      .filter((st) => (!q || lower(st.name).includes(q) || lower(st.city).includes(q)) && (!hasPoint || st.distance_km <= radius))
      .map(({ id, name, code, address, city, state, country, latitude, longitude, distance_km }) => ({ id, name, code, address, city, state, country, latitude, longitude, distance_km }));
  },

  get_my_check_in_statuses(s, _p, ctx) {
    return s.rows('piece_check_ins').filter((c) => c.app_user_id === ctx.appUserId).map((c) => ({
      check_in_id: c.id, project_name: c.project_name, firing_type: c.firing_type, checked_in_at: c.checked_in_at,
      load_status: c.load_status || 'checked_in', output_shelf_name: c.output_shelf_name || null,
    }));
  },

  get_studio_glazes(s, p) {
    if (!p.p_studio_id) throw new HttpError(400, 'p_studio_id is required');
    return s.rows('studio_glazes').filter((g) => g.studio_id === p.p_studio_id)
      .map(({ id, name, brand, code, firing_range, cone_temp, is_food_safe, tags, notes }) => ({ id, name, brand, code, firing_range, cone_temp, is_food_safe, tags, notes }));
  },

  get_studio_clays(s, p) {
    if (!p.p_studio_id) throw new HttpError(400, 'p_studio_id is required');
    return s.rows('studio_clays').filter((c) => c.studio_id === p.p_studio_id)
      .map(({ id, name, brand, clay_type, firing_range, cone_temp, color_wet, color_fired, shrinkage, is_food_safe, notes }) => ({ id, name, brand, clay_type, firing_range, cone_temp, color_wet, color_fired, shrinkage, is_food_safe, notes }));
  },
};
