// Ports of the iOS StudioAPI / CommunityAPI. Same endpoints, same anon key + x-app-user-id header.
async function ppRest(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'x-app-user-id': Identity.appUserId,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`[PP API] ${res.status} ${method} ${path}: ${text}`);
    throw new Error(`Request failed (${res.status})`);
  }
  return text ? JSON.parse(text) : null;
}

const inList = (ids) => ids.map(id => `"${id}"`).join(',');

const StudioAPI = {
  lookupStudio(code) {
    const trimmed = code.trim().toLowerCase();
    return ppRest(`studios?code=eq.${encodeURIComponent(trimmed)}&select=id,name,code`, { headers: { 'x-studio-code': trimmed } })
      .then(rows => (rows && rows[0]) || null);
  },

  searchStudios({ query, lat, lng, radiusKm = 80 } = {}) {
    const params = { p_radius_km: radiusKm };
    if (query) params.p_search = query;
    if (lat != null && lng != null) { params.p_lat = lat; params.p_lng = lng; }
    return ppRest('rpc/search_studios', { method: 'POST', body: params });
  },

  suggestStudio(name) {
    return ppRest('studio_suggestions', { method: 'POST', body: { name, app_user_id: Identity.appUserId, device_token: '' } });
  },

  async joinStudio(studio, displayName) {
    await ppRest('studio_members', {
      method: 'POST',
      body: { studio_id: studio.id, app_user_id: Identity.appUserId, display_name: displayName, device_token: '' },
    });
    const list = Identity.joinedStudios.slice();
    if (!list.some(s => s.id === studio.id)) {
      list.push({ id: studio.id, name: studio.name, code: studio.code, displayName });
      await Identity.update({ joined_studios: list, primary_studio_index: list.length === 1 ? 0 : Identity.state.primary_studio_index });
    }
  },

  async leaveStudio(studioId) {
    try {
      await ppRest(`studio_members?app_user_id=eq.${Identity.appUserId}&studio_id=eq.${studioId}`, { method: 'DELETE' });
    } catch { /* iOS ignores errors here too */ }
    const list = Identity.joinedStudios.filter(s => s.id !== studioId);
    let idx = Identity.state.primary_studio_index || 0;
    if (idx >= list.length) idx = Math.max(0, list.length - 1);
    await Identity.update({ joined_studios: list, primary_studio_index: idx });
  },

  async switchPrimary(studioId) {
    const idx = Identity.joinedStudios.findIndex(s => s.id === studioId);
    if (idx >= 0) await Identity.update({ primary_studio_index: idx });
  },

  async updateMemberDisplayName(name, studioId) {
    await ppRest(`studio_members?app_user_id=eq.${Identity.appUserId}&studio_id=eq.${studioId}`, { method: 'PATCH', body: { display_name: name } });
    const list = Identity.joinedStudios.map(s => s.id === studioId ? { ...s, displayName: name } : s);
    await Identity.update({ joined_studios: list });
  },

  async refreshJoinedStudios() {
    const list = Identity.joinedStudios.slice();
    let changed = false;
    for (let i = 0; i < list.length; i++) {
      try {
        const found = await this.lookupStudio(list[i].code);
        if (found && found.name !== list[i].name) { list[i] = { ...list[i], name: found.name }; changed = true; }
      } catch { /* keep cached name */ }
    }
    if (changed) await Identity.update({ joined_studios: list });
  },

  fetchShelves(studioId) {
    return ppRest(`shelves?studio_id=eq.${studioId}&select=id,name,label&order=name.asc`).catch(() => []);
  },

  checkIn({ projectName, firingType, shelfId, checkedInAt }) {
    const studio = Identity.primaryStudio;
    if (!studio) return Promise.resolve(null);
    const body = {
      studio_id: studio.id, app_user_id: Identity.appUserId, project_name: projectName,
      firing_type: firingType, checked_in_at: (checkedInAt || new Date()).toISOString(),
    };
    if (shelfId) body.shelf_id = shelfId;
    return ppRest('piece_check_ins', { method: 'POST', body }).then(r => r?.[0]?.id || null);
  },

  fetchCheckInStatuses() {
    return ppRest('rpc/get_my_check_in_statuses', { method: 'POST', body: {} });
  },

  fetchStudioGlazes(studioId) {
    return ppRest('rpc/get_studio_glazes', { method: 'POST', body: { p_studio_id: studioId } });
  },

  fetchStudioClays(studioId) {
    return ppRest('rpc/get_studio_clays', { method: 'POST', body: { p_studio_id: studioId } });
  },
};

const CommunityAPI = {
  STORAGE: `${SUPABASE_URL}/storage/v1`,
  BUCKET: 'community-photos',
  feedNeedsRefresh: false,
  cachedGlobalFeed: [],
  cachedFeedTime: 0,
  cachedActivity: [],
  unreadActivityCount: 0,
  postInteractions: {},

  get lastSeenActivity() {
    try { return Number(localStorage.getItem('pp_community_last_seen_activity') || 0); } catch { return 0; }
  },
  markActivitySeen() {
    try { localStorage.setItem('pp_community_last_seen_activity', String(Date.now())); } catch { /* ignore */ }
    this.unreadActivityCount = 0;
  },

  async upsertProfile(displayName, extra = {}) {
    await ppRest('community_profiles?on_conflict=app_user_id', {
      method: 'POST',
      headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
      body: { app_user_id: Identity.appUserId, display_name: displayName, studio_name: Identity.primaryStudio?.name || '', ...extra },
    });
    await Identity.update({ community_display_name: displayName });
  },

  updateProfile({ displayName, bio, profilePhotoURL }) {
    const extra = { bio };
    if (profilePhotoURL) extra.profile_photo_url = profilePhotoURL;
    return this.upsertProfile(displayName, extra);
  },

  // cacheSeconds: post photos never change at their path, so they can be cached for 30 days (less
  // egress); the profile avatar is overwritten in place, so it keeps Supabase's 1-hour default.
  async uploadObject(path, blob, cacheSeconds = 3600) {
    const res = await fetch(`${this.STORAGE}/object/${this.BUCKET}/${path}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'image/jpeg', 'x-upsert': 'true', 'cache-control': `max-age=${cacheSeconds}`,
      },
      body: blob,
    });
    if (!res.ok) throw new Error('Photo upload failed.');
    return `${this.STORAGE}/object/public/${this.BUCKET}/${path}`;
  },

  deleteObject(path) {
    return fetch(`${this.STORAGE}/object/${this.BUCKET}/${path}`, {
      method: 'DELETE',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    }).catch(() => {});
  },

  async uploadProfilePhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await Images.loadImage(url);
      const blob = await Images.toJpeg(img, 400, 0.8);
      const publicUrl = await this.uploadObject(`${Identity.appUserId}/profile/avatar.jpg`, blob);
      return `${publicUrl}?v=${Date.now()}`;
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  async fetchUserProfile(appUserId) {
    const rows = await ppRest('rpc/get_user_profile', { method: 'POST', body: { p_app_user_id: appUserId } });
    return rows?.[0] || null;
  },

  fetchUserPosts(appUserId, limit = 20, offset = 0) {
    return ppRest('rpc/get_user_posts', { method: 'POST', body: { p_app_user_id: appUserId, p_limit: limit, p_offset: offset } });
  },

  followUser(appUserId) {
    return ppRest('community_follows', {
      method: 'POST', headers: { Prefer: 'return=minimal,resolution=merge-duplicates' },
      body: { follower_id: Identity.appUserId, following_id: appUserId },
    });
  },

  unfollowUser(appUserId) {
    return ppRest(`community_follows?follower_id=eq.${Identity.appUserId}&following_id=eq.${appUserId}`, { method: 'DELETE' });
  },

  async _profiles(ids) {
    if (!ids.length) return [];
    const rows = await ppRest(`community_profiles?app_user_id=in.(${inList(ids)})&select=app_user_id,display_name,profile_photo_url`);
    return (rows || []).map(p => ({
      appUserId: p.app_user_id,
      displayName: p.display_name || 'A potter',
      profilePhotoURL: p.profile_photo_url || null,
    }));
  },

  async fetchFollowers(appUserId) {
    const rows = await ppRest(`community_follows?following_id=eq.${appUserId}&select=follower_id`);
    return this._profiles((rows || []).map(r => r.follower_id));
  },

  async fetchFollowing(appUserId) {
    const rows = await ppRest(`community_follows?follower_id=eq.${appUserId}&select=following_id`);
    return this._profiles((rows || []).map(r => r.following_id));
  },

  async fetchFollowingFeed(limit = 20, offset = 0) {
    const rows = await ppRest(`community_follows?follower_id=eq.${Identity.appUserId}&select=following_id`);
    const ids = (rows || []).map(r => r.following_id).slice(0, 30);
    if (!ids.length) return [];
    const all = [];
    for (const uid of ids) all.push(...(await this.fetchUserPosts(uid, 10)));
    all.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return all.slice(offset, offset + limit);
  },

  fetchFeed({ limit = 20, offset = 0, filters = null, postType = null, postId = null } = {}) {
    const p = { p_limit: limit, p_offset: offset };
    if (filters) {
      if (filters.clayBody) p.p_clay_body = filters.clayBody;
      if (filters.coneTemp) p.p_cone_temp = filters.coneTemp;
      if (filters.formingMethod) p.p_forming_method = filters.formingMethod;
      if (filters.firingType) p.p_firing_type = filters.firingType;
      if (filters.studioName) p.p_studio_name = filters.studioName;
      if (filters.glazeNames && filters.glazeNames.length) p.p_glaze_names = filters.glazeNames;
      if (filters.search) p.p_search = filters.search;
      if (filters.finalColor) p.p_final_color = filters.finalColor;
    }
    if (postType) p.p_post_type = postType;
    if (postId) p.p_post_id = postId;
    return ppRest('rpc/get_community_feed', { method: 'POST', body: p });
  },

  fetchSavedPosts(limit = 20, offset = 0) {
    return ppRest('rpc/get_saved_posts', { method: 'POST', body: { p_limit: limit, p_offset: offset } });
  },

  async createPost({ caption, projectName, form, clayBody, formingMethod, coneTemp, studioName, firingType = '', glazeInfo, photos, visibility, finalColor = '' }) {
    const postId = crypto.randomUUID();
    const urls = [];
    for (let i = 0; i < photos.length; i++) {
      urls.push(await this.uploadObject(`${Identity.appUserId}/${postId}/${i}.jpg`, photos[i], 2592000));
    }
    await ppRest('community_posts', {
      method: 'POST',
      body: {
        id: postId, app_user_id: Identity.appUserId, caption, project_name: projectName, form,
        clay_body: clayBody, forming_method: formingMethod, cone_temp: coneTemp, studio_name: studioName,
        firing_type: firingType, photo_urls: urls, glaze_info: glazeInfo, post_type: 'project',
        visibility: visibility === 'studio' ? 'studio' : 'global', final_color: finalColor,
      },
    });
    return postId;
  },

  async createTextPost(caption, visibility) {
    const postId = crypto.randomUUID();
    const includesStudio = visibility !== 'global_no_studio';
    await ppRest('community_posts', {
      method: 'POST',
      body: {
        id: postId, app_user_id: Identity.appUserId, caption, project_name: '', form: '', clay_body: '',
        forming_method: '', cone_temp: '', studio_name: includesStudio ? (Identity.primaryStudio?.name || '') : '',
        firing_type: '', photo_urls: [], glaze_info: [], post_type: 'text',
        visibility: visibility === 'studio' ? 'studio' : 'global',
      },
    });
    return postId;
  },

  async deletePost(id) {
    for (let i = 0; i < 10; i++) await this.deleteObject(`${Identity.appUserId}/${id}/${i}.jpg`);
    await ppRest(`community_posts?id=eq.${id}`, { method: 'DELETE' });
  },

  async fetchComments(postId) {
    const raw = await ppRest(`community_comments?post_id=eq.${postId}&select=*&order=created_at.asc`) || [];
    const ids = [...new Set(raw.map(c => c.app_user_id))];
    const profiles = await this._profiles(ids).catch(() => []);
    const byId = Object.fromEntries(profiles.map(p => [p.appUserId, p]));
    const all = raw.map(c => {
      const parent = c.parent_comment_id ? raw.find(x => x.id === c.parent_comment_id) : null;
      const author = byId[c.app_user_id];
      return {
        id: c.id, postId: c.post_id, appUserId: c.app_user_id, body: c.body, createdAt: c.created_at,
        authorDisplayName: author && author.displayName !== 'A potter' ? author.displayName : 'A potter',
        authorProfilePhotoURL: author?.profilePhotoURL || null,
        parentCommentId: c.parent_comment_id || null,
        replyToDisplayName: parent ? (byId[parent.app_user_id]?.displayName || 'A potter') : null,
        replies: [],
      };
    });
    const top = all.filter(c => !c.parentCommentId);
    for (const t of top) t.replies = all.filter(c => c.parentCommentId === t.id);
    return top;
  },

  addComment(postId, body, parentCommentId = null) {
    const payload = { post_id: postId, app_user_id: Identity.appUserId, body };
    if (parentCommentId) payload.parent_comment_id = parentCommentId;
    return ppRest('community_comments', { method: 'POST', body: payload });
  },

  deleteComment(id) {
    return ppRest(`community_comments?id=eq.${id}`, { method: 'DELETE' });
  },

  likePost(postId) {
    return ppRest('community_likes', {
      method: 'POST', headers: { Prefer: 'return=minimal,resolution=merge-duplicates' },
      body: { post_id: postId, app_user_id: Identity.appUserId },
    });
  },

  unlikePost(postId) {
    return ppRest(`community_likes?post_id=eq.${postId}&app_user_id=eq.${Identity.appUserId}`, { method: 'DELETE' });
  },

  savePost(postId) {
    return ppRest('community_saves', {
      method: 'POST', headers: { Prefer: 'return=minimal,resolution=merge-duplicates' },
      body: { post_id: postId, app_user_id: Identity.appUserId },
    });
  },

  unsavePost(postId) {
    return ppRest(`community_saves?post_id=eq.${postId}&app_user_id=eq.${Identity.appUserId}`, { method: 'DELETE' });
  },

  async deleteAccount() {
    const uid = Identity.appUserId;
    const posts = await ppRest(`community_posts?app_user_id=eq.${uid}&select=id`) || [];
    for (const p of posts) for (let i = 0; i < 10; i++) await this.deleteObject(`${uid}/${p.id}/${i}.jpg`);
    for (const path of [
      `community_comments?app_user_id=eq.${uid}`, `community_saves?app_user_id=eq.${uid}`,
      `community_likes?app_user_id=eq.${uid}`, `community_follows?follower_id=eq.${uid}`,
      `community_follows?following_id=eq.${uid}`,
    ]) await ppRest(path, { method: 'DELETE' }).catch(() => {});
    await ppRest(`community_posts?app_user_id=eq.${uid}`, { method: 'DELETE' });
    await ppRest(`community_profiles?app_user_id=eq.${uid}`, { method: 'DELETE' }).catch(() => {});
    this.cachedGlobalFeed = [];
    this.cachedFeedTime = 0;
    this.cachedActivity = [];
    this.unreadActivityCount = 0;
    this.feedNeedsRefresh = true;
    await Identity.update({ community_opted_in: false, community_display_name: '' });
  },

  async fetchActivity() {
    const uid = Identity.appUserId;
    const myPosts = await ppRest(`community_posts?app_user_id=eq.${uid}&select=id,project_name`) || [];
    const postName = Object.fromEntries(myPosts.map(p => [p.id, p.project_name || '']));
    const postIds = Object.keys(postName);
    let likes = [], comments = [], replies = [];
    if (postIds.length) {
      likes = await ppRest(`community_likes?post_id=in.(${inList(postIds)})&app_user_id=neq.${uid}&order=created_at.desc&limit=30`) || [];
      comments = await ppRest(`community_comments?post_id=in.(${inList(postIds)})&app_user_id=neq.${uid}&order=created_at.desc&limit=30`) || [];
    }
    const mine = await ppRest(`community_comments?app_user_id=eq.${uid}&select=id,post_id`) || [];
    if (mine.length) {
      replies = await ppRest(`community_comments?parent_comment_id=in.(${inList(mine.map(c => c.id))})&app_user_id=neq.${uid}&order=created_at.desc&limit=30`) || [];
      const missing = [...new Set(replies.map(r => r.post_id))].filter(id => !(id in postName));
      if (missing.length) {
        const rp = await ppRest(`community_posts?id=in.(${inList(missing)})&select=id,project_name`).catch(() => []) || [];
        for (const p of rp) postName[p.id] = p.project_name || '';
      }
    }
    const follows = await ppRest(`community_follows?following_id=eq.${uid}&follower_id=neq.${uid}&order=created_at.desc&limit=30`) || [];
    const actors = [...new Set([...likes, ...comments, ...replies].map(x => x.app_user_id).concat(follows.map(f => f.follower_id)))];
    const profiles = await this._profiles(actors).catch(() => []);
    const name = Object.fromEntries(profiles.map(p => [p.appUserId, p.displayName]));

    const items = [
      ...likes.map(l => ({ id: 'like_' + l.id, type: 'like', actorName: name[l.app_user_id] || 'A potter', actorUserId: l.app_user_id, postId: l.post_id, postName: postName[l.post_id] || '', body: null, createdAt: l.created_at })),
      ...comments.map(c => ({ id: 'comment_' + c.id, type: 'comment', actorName: name[c.app_user_id] || 'A potter', actorUserId: c.app_user_id, postId: c.post_id, postName: postName[c.post_id] || '', body: c.body, createdAt: c.created_at })),
      ...replies.map(c => ({ id: 'reply_' + c.id, type: 'reply', actorName: name[c.app_user_id] || 'A potter', actorUserId: c.app_user_id, postId: c.post_id, postName: postName[c.post_id] || '', body: c.body, createdAt: c.created_at })),
      ...follows.map(f => ({ id: 'follow_' + f.follower_id, type: 'follow', actorName: name[f.follower_id] || 'A potter', actorUserId: f.follower_id, postId: '', postName: '', body: null, createdAt: f.created_at })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    this.cachedActivity = items;
    const seen = this.lastSeenActivity;
    this.unreadActivityCount = seen ? items.filter(i => new Date(i.createdAt).getTime() > seen).length : items.length;
    return items;
  },

  async fetchPost(id) {
    if (!id) return null;
    try {
      const rows = await ppRest(`community_posts?id=eq.${id}&select=app_user_id`);
      const owner = rows?.[0]?.app_user_id;
      if (owner) {
        const posts = await this.fetchUserPosts(owner, 50);
        const hit = posts.find(p => p.post_id === id);
        if (hit) return hit;
      }
    } catch { /* fall through */ }
    try {
      const posts = await this.fetchFeed({ limit: 1, offset: 0, postId: id });
      if (posts?.[0]) return posts[0];
    } catch { /* fall through */ }
    try {
      const own = await this.fetchUserPosts(Identity.appUserId, 100);
      return own.find(p => p.post_id === id) || null;
    } catch { return null; }
  },

  updateNotificationPreferences(prefs) {
    return ppRest(`community_profiles?app_user_id=eq.${Identity.appUserId}`, {
      method: 'PATCH',
      body: {
        notif_likes: prefs.likes, notif_comments: prefs.comments, notif_studio_posts: prefs.studioPosts,
        notif_followers: prefs.followers, notif_replies: prefs.replies,
      },
    }).catch(() => {});
  },

  recordLike(postId, isLiked, likeCount) {
    const prev = this.postInteractions[postId];
    this.postInteractions[postId] = { isLiked, likeCount, commentCountDelta: prev ? prev.commentCountDelta : 0 };
  },

  recordCommentAdded(postId) {
    const prev = this.postInteractions[postId] || { isLiked: false, likeCount: 0, commentCountDelta: 0 };
    prev.commentCountDelta += 1;
    this.postInteractions[postId] = prev;
  },

  clearInteractions() {
    this.postInteractions = {};
  },

  isPublicName(name) {
    return !!name && name !== 'A potter';
  },
};

window.ppRest = ppRest;
window.StudioAPI = StudioAPI;
window.CommunityAPI = CommunityAPI;
