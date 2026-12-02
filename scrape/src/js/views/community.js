// Community tab — web port of Views/Community/* from the iOS app.
// This file: shared helpers (CommunityUI), the root view (feed / explore / segments / search),
// the filter, onboarding, compose, create-post, picker, share and manage-account sheets, the upload
// banner, and the free-month progress sheet.
// Detail pages (post, profile, follows, activity, viewer, edit profile) live in community-pages.js.
(function () {
  const esc = (s) => UI.escape(s);

  // ---------- Icons not in UI.icon ----------
  const EXTRA_ICONS = {
    refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
    personCircle: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="10" r="3"/><path d="M6.3 18.4c1.3-2.1 3.3-3.2 5.7-3.2s4.4 1.1 5.7 3.2"/>',
    peopleCircle: '<circle cx="12" cy="12" r="10"/><circle cx="9.5" cy="10" r="2.3"/><circle cx="15.3" cy="10.6" r="1.8"/><path d="M5.6 16.6c.8-1.8 2.2-2.8 3.9-2.8s3.1 1 3.9 2.8M13.9 14.1c1.6-.3 3.1.6 3.9 2.2"/>',
    houseCircle: '<circle cx="12" cy="12" r="10"/><path d="M7.5 12L12 8.2l4.5 3.8V16.5h-9z"/><path d="M10.6 16.5v-2.6h2.8v2.6"/>',
    plusCircleOutline: '<circle cx="12" cy="12" r="9.5"/><path d="M12 8v8M8 12h8"/>',
    filterCircle: '<circle cx="12" cy="12" r="9.5"/><path d="M7.5 9.5h9M9.3 12.5h5.4M11 15.5h2"/>',
    filterCircleFill: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 9.5h9M9.3 12.5h5.4M11 15.5h2" stroke="var(--bg-card)" stroke-width="2"/>',
    checkCircleFill: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12.5l3 3 6-6.5" stroke="var(--bg-card)" stroke-width="2.2"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
    chevronUp: '<path d="M6 15l6-6 6 6"/>',
    lockShield: '<path d="M12 2.8l8 3v6.1c0 4.9-3.4 8.3-8 9.3-4.6-1-8-4.4-8-9.3V5.8z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    exclaimCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
    warnFill: '<path d="M12 3l10 17.5H2z" fill="currentColor" stroke="none"/><path d="M12 10v5M12 17.6h.01" stroke="var(--bg-card)" stroke-width="2"/>',
    brush: '<path d="M19.5 3.5l1 1-8.2 9.4-2.2-2.2z" fill="currentColor"/><path d="M9.2 12.6c-2.4-.2-4.2 1.3-4.4 3.8-.1 1.4-.9 2.4-2.3 3 3.8 1.4 8.3.5 8.9-3.4z" fill="currentColor"/>',
    textBubble: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>',
    photos: '<rect x="6.5" y="3" width="14.5" height="12" rx="2"/><path d="M3 7.5V19a2 2 0 0 0 2 2h11.5"/><path d="M21 12.5l-4-4-6.5 6.5"/>',
    multiFill: '<rect x="8" y="3" width="13" height="13" rx="2.2" fill="currentColor" stroke="none"/><rect x="3" y="8" width="13" height="13" rx="2.2" fill="currentColor" stroke="var(--cm-multi-gap, rgba(0,0,0,.35))" stroke-width="1.4"/>',
    dotFill: '<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>',
    flameFill: '<path fill="currentColor" d="M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3 0-5 0-7z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    commentFill: '<path fill="currentColor" d="M4 5h16v11H9l-5 4z"/>',
    replyFill: '<path fill="currentColor" stroke="none" d="M10 5.5L2.5 12l7.5 6.5v-4c4.7 0 8 1.4 11 5-1-5.3-4.2-9.3-11-10z"/>',
    houseFill: '<path fill="currentColor" d="M3 11l9-7 9 7v9H3z"/>',
    personPlus: '<circle cx="10" cy="8" r="4"/><path d="M2.5 21c0-4 3.4-7 7.5-7 1.4 0 2.7.3 3.8.9M18.5 13.5v7M15 17h7"/>',
    personPlusCircle: '<circle cx="11" cy="12" r="9.5"/><circle cx="11" cy="10" r="3"/><path d="M5.6 18.3c1.2-2 3.1-3.1 5.4-3.1"/><circle cx="18.5" cy="18.5" r="4.5" fill="currentColor" stroke="none"/><path d="M18.5 16.4v4.2M16.4 18.5h4.2" stroke="var(--bg-card)" stroke-width="1.8"/>',
    personSlash: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7M3 3l18 18"/>',
    wifiSlash: '<path d="M2 8.8a15 15 0 0 1 20 0M5.2 12.2a10.5 10.5 0 0 1 13.6 0M8.6 15.6a5.5 5.5 0 0 1 6.8 0M12 19.2h.01M3 3l18 18"/>',
    bellSlash: '<path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H4"/><path d="M10 20a2 2 0 0 0 4 0M3 3l18 18"/>',
    sparkleSearch: '<circle cx="10.5" cy="10.5" r="7"/><path d="M20 20l-4.5-4.5"/><path d="M10.5 6.8l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="currentColor"/>',
    photoAngled: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-9 8"/>',
  };

  function ic(name, size = 16, cls = '') {
    if (EXTRA_ICONS[name]) {
      return `<svg class="pp-icon ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA_ICONS[name]}</svg>`;
    }
    return UI.icon(name, size);
  }

  const VISIBILITIES = [
    { value: 'global', label: 'Both', icon: 'globe', description: 'Visible to everyone and shown in your studio feed' },
    { value: 'global_no_studio', label: 'Community', icon: 'people', description: 'Visible to everyone, not tied to your studio' },
    { value: 'studio', label: 'Studio', icon: 'house', description: 'Only visible to members of your studio' },
  ];
  const visInfo = (v) => VISIBILITIES.find(x => x.value === v) || VISIBILITIES[0];
  const includesStudio = (v) => v !== 'global_no_studio';

  const SEGMENTS = [
    { value: 'global', label: 'Global' },
    { value: 'following', label: 'Following' },
    { value: 'explore', label: 'Explore' },
    { value: 'studio', label: 'Studio' },
    { value: 'saved', label: 'Saved' },
  ];

  const POST_TYPES = [
    { label: 'All', value: null },
    { label: 'Project', value: 'project' },
    { label: 'Text', value: 'text' },
  ];

  const toArr = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string' && v) { try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch { return []; } }
    return [];
  };
  const toBool = (v) => v === true || v === 'true' || v === 't' || v === 1;
  const live = (rows) => (rows || []).filter(r => !r.deleted_at);
  const safeData = (table) => App.getData(table).then(live).catch(() => []);
  const byCaptured = (a, b) => new Date(a.captured_at || a.created_at || 0) - new Date(b.captured_at || b.created_at || 0);
  const bySeq = (a, b) => (a.sequence || 0) - (b.sequence || 0);

  // =====================================================================
  // Shared helpers used by both community files
  // =====================================================================
  const CommunityUI = {
    ic, esc, VISIBILITIES,
    postCache: new Map(),
    nameHints: {},
    _depth: 0,

    norm(p) {
      if (!p) return p;
      if (p._cmNorm) { this.postCache.set(p.id, p); return p; }
      p.id = p.post_id || p.id;
      p.photo_urls = toArr(p.photo_urls).filter(Boolean);
      p.glaze_info = toArr(p.glaze_info).map(g => ({
        sequence: Number(g.sequence) || 0,
        name: g.name || '', brand: g.brand || '', location: g.location || '', method: g.method || '',
        coats: Number(g.coats) || 0, dipTimeSeconds: Number(g.dipTimeSeconds ?? g.dip_time_seconds) || 0,
        notes: g.notes || '', result: g.result || '',
      }));
      p.like_count = Number(p.like_count) || 0;
      p.comment_count = Number(p.comment_count) || 0;
      p.is_liked = toBool(p.is_liked);
      p.is_saved = toBool(p.is_saved);
      for (const k of ['caption', 'project_name', 'form', 'clay_body', 'forming_method', 'cone_temp', 'studio_name', 'firing_type', 'final_color', 'post_type']) p[k] = p[k] || '';
      p.author_display_name = p.author_display_name || 'A potter';
      p._cmNorm = true;
      this.postCache.set(p.id, p);
      return p;
    },

    isOwn(p) { return p.app_user_id === Identity.appUserId; },
    isText(p) { return p.post_type === 'text'; },
    colorFor(name) { return PP.POTTERY_COLORS.find(c => c.name === name) || null; },
    colorDot(color, size = 10) {
      return `<span class="cm-color-dot ${color.name === 'White' ? 'is-white' : ''}" style="width:${size}px;height:${size}px;background:${color.hex}"></span>`;
    },
    likeState(p) {
      const o = CommunityAPI.postInteractions[p.id];
      return o ? { isLiked: o.isLiked, likeCount: o.likeCount } : { isLiked: p.is_liked, likeCount: p.like_count };
    },
    commentCount(p) {
      return p.comment_count + ((CommunityAPI.postInteractions[p.id] || {}).commentCountDelta || 0);
    },

    // ---- navigation ----
    go(hash) { this._depth++; Router.navigate(hash); },
    back(fallback = '#community') {
      if (this._depth > 0) { this._depth--; history.back(); } else Router.navigate(fallback);
    },
    openPost(p) { this.postCache.set(p.id, p); this.go('#community-post/' + p.id); },
    openProfile(appUserId, name) {
      if (!appUserId) return;
      if (name) this.nameHints[appUserId] = name;
      this.go('#community-profile/' + appUserId);
    },

    // ---- common markup ----
    emptyState({ icon, title, text = '', action = '' , iconColor = '' }) {
      return `<div class="empty-state cm-empty">
        ${icon ? `<div class="cm-empty-icon" ${iconColor ? `style="color:var(--${iconColor})"` : ''}>${ic(icon, 44)}</div>` : ''}
        <div class="empty-state-title">${esc(title)}</div>
        ${text ? `<div class="empty-state-text">${esc(text)}</div>` : ''}
        ${action}
      </div>`;
    },
    spinner() { return '<div class="loading-container"><div class="spinner"></div></div>'; },

    metaChips(p) {
      const chips = [];
      const color = this.colorFor(p.final_color);
      if (color) chips.push(`<span class="cm-chip">${this.colorDot(color)}${esc(color.name)}</span>`);
      if (p.clay_body) chips.push(`<span class="cm-chip">${ic('dotFill', 8)}${esc(p.clay_body)}</span>`);
      if (p.cone_temp) chips.push(`<span class="cm-chip">${ic('flame', 10)}${esc(p.cone_temp)}</span>`);
      if (p.forming_method) chips.push(`<span class="cm-chip">${ic('sparkle', 10)}${esc(p.forming_method)}</span>`);
      if (p.firing_type) chips.push(`<span class="cm-chip">${ic('flameFill', 10)}${esc(p.firing_type)}</span>`);
      return chips.length ? `<div class="cm-chip-scroll">${chips.join('')}</div>` : '';
    },

    glazeChips(p) {
      if (!p.glaze_info.length) return '';
      const g = p.glaze_info.slice().sort(bySeq);
      return `<div class="cm-chip-scroll">${g.map(x => `<span class="cm-chip cm-chip-glaze"><span class="cm-seq">${x.sequence}</span>${esc(x.name)}</span>`).join('')}</div>`;
    },

    actionsInner(p) {
      const st = this.likeState(p);
      return `
        <button type="button" class="cm-act cm-like ${st.isLiked ? 'is-on' : ''}" data-act="like" aria-pressed="${st.isLiked}" aria-label="${st.isLiked ? 'Unlike' : 'Like'}, ${st.likeCount} likes">${ic(st.isLiked ? 'heartFill' : 'heart', 16)}<span>${st.likeCount}</span></button>
        <span class="cm-act cm-comments" aria-label="${this.commentCount(p)} comments">${ic('comment', 16)}<span>${this.commentCount(p)}</span></span>
        <span class="cm-spacer"></span>
        <button type="button" class="cm-act cm-save ${p.is_saved ? 'is-on' : ''}" data-act="save" aria-pressed="${p.is_saved}" aria-label="${p.is_saved ? 'Remove bookmark' : 'Bookmark'}">${ic(p.is_saved ? 'bookmarkFill' : 'bookmark', 18)}</button>`;
    },

    postCard(p, { authorTap = true } = {}) {
      const tappable = authorTap && CommunityAPI.isPublicName(p.author_display_name);
      const text = this.isText(p);
      const authorInner = `${UI.avatar(p.author_profile_photo_url, 28)}
        <span class="cm-author-text"><span class="cm-author-name">${esc(p.author_display_name)}</span><span class="cm-author-time">${esc(UI.timeAgo(p.created_at))}</span></span>`;
      return `<article class="cm-card" data-post-id="${esc(p.id)}" tabindex="0" role="link" aria-label="${esc(text ? 'Post by ' + p.author_display_name : (p.project_name || 'Post'))}">
        ${tappable
          ? `<button type="button" class="cm-author is-link" data-act="author" aria-label="View ${esc(p.author_display_name)}'s profile">${authorInner}</button>`
          : `<div class="cm-author">${authorInner}</div>`}
        ${this.photoMosaic(p.photo_urls)}
        ${p.project_name ? `<div class="cm-card-title">${esc(p.project_name)}</div>` : ''}
        ${p.caption ? `<div class="cm-card-caption ${text ? 'is-text' : ''}">${esc(p.caption)}</div>` : ''}
        ${this.metaChips(p)}
        ${this.glazeChips(p)}
        <div class="cm-actions">${this.actionsInner(p)}</div>
      </article>`;
    },

    // Feed photos as one mosaic: 1 full, 2 side by side, 3 = large + two stacked, 4 = 2×2, 5 = 2 over 3.
    // Shows at most 5; a post with more marks the last tile "+N".
    photoMosaic(urls, max = 5) {
      if (!urls || !urls.length) return '';
      const shown = urls.slice(0, max);
      const extra = urls.length - shown.length;
      return `<div class="cm-mosaic cm-mosaic-${shown.length}">${shown.map((u, i) => `<div class="cm-mosaic-tile">
          <img src="${esc(u)}" alt="" loading="lazy">
          ${extra > 0 && i === shown.length - 1 ? `<span class="cm-mosaic-more" aria-label="${extra} more photos">+${extra}</span>` : ''}
        </div>`).join('')}</div>`;
    },

    gridCell(p) {
      const label = this.isText(p) ? 'Text post by ' + p.author_display_name : (p.project_name || 'Post');
      return `<button type="button" class="cm-cell" data-post-id="${esc(p.id)}" data-act="open" aria-label="${esc(label)}">
        ${p.photo_urls[0]
          ? `<img src="${esc(p.photo_urls[0])}" alt="" loading="lazy">`
          : `<span class="cm-cell-text"><span>${esc(p.caption)}</span></span>`}
        <span class="cm-cell-overlay">
          ${p.like_count > 0 ? `<span class="cm-cell-likes">${ic('heartFill', 11)}${p.like_count}</span>` : ''}
          ${p.photo_urls.length > 1 ? ic('multiFill', 11) : ''}
        </span>
      </button>`;
    },

    postsHtml(posts, grid, opts) {
      return posts.map(p => grid ? this.gridCell(p) : this.postCard(p, opts)).join('');
    },

    // Event delegation for a list/grid of posts. opts: { onUnsaved(post), beforeOpen() }
    bindPostList(container, opts = {}) {
      container.onclick = (e) => {
        const card = e.target.closest('[data-post-id]');
        if (!card || !container.contains(card)) return;
        const post = this.postCache.get(card.dataset.postId);
        if (!post) return;
        const actEl = e.target.closest('[data-act]');
        const act = actEl && card.contains(actEl) ? actEl.dataset.act : 'open';
        if (act === 'like') { this.toggleLike(post); return; }
        if (act === 'save') { this.toggleSave(post, opts.onUnsaved); return; }
        if (act === 'author') { opts.beforeOpen && opts.beforeOpen(); this.openProfile(post.app_user_id, post.author_display_name); return; }
        if (window.getSelection && String(window.getSelection()).length && card.contains(window.getSelection().anchorNode)) return;
        opts.beforeOpen && opts.beforeOpen();
        this.openPost(post);
      };
      container.onkeydown = (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cm-card')) {
          e.preventDefault();
          e.target.click();
        }
      };
    },

    refreshCards(post) {
      document.querySelectorAll(`.cm-card[data-post-id="${CSS.escape(post.id)}"] .cm-actions`).forEach(el => { el.innerHTML = this.actionsInner(post); });
    },

    _applyLike(post, liked, count) {
      CommunityAPI.recordLike(post.id, liked, count);
      post.is_liked = liked;
      post.like_count = count;
      this.refreshCards(post);
    },

    // Feed cards: optimistic, roll back on error (CommunityPostCard.toggleLike).
    async toggleLike(post) {
      if (!this.canInteract('like posts')) return;
      const st = this.likeState(post);
      const was = st.isLiked;
      this._applyLike(post, !was, st.likeCount + (was ? -1 : 1));
      try {
        if (was) await CommunityAPI.unlikePost(post.id); else await CommunityAPI.likePost(post.id);
      } catch {
        this._applyLike(post, was, st.likeCount);
      }
    },

    async toggleSave(post, onUnsaved) {
      if (!this.canInteract('save posts')) return;
      const was = post.is_saved;
      post.is_saved = !was;
      this.refreshCards(post);
      try {
        if (was) {
          await CommunityAPI.unsavePost(post.id);
          onUnsaved && onUnsaved(post);
        } else {
          await CommunityAPI.savePost(post.id);
        }
      } catch {
        post.is_saved = was;
        this.refreshCards(post);
      }
    },

    colorPickerHtml(selected, attr = 'data-color') {
      return `<div class="cm-color-grid">${PP.POTTERY_COLORS.map(c => {
        const sel = selected === c.name;
        return `<button type="button" class="cm-color-opt ${sel ? 'is-selected' : ''}" ${attr}="${esc(c.name)}" aria-pressed="${sel}">
          <span class="cm-color-swatch ${c.name === 'White' ? 'is-white' : ''}" style="background:${c.hex}"></span>
          <span class="cm-color-name">${esc(c.name)}</span>
        </button>`;
      }).join('')}</div>`;
    },

    // Signed-out visitors can browse Global and Explore. Anything that writes (like, save, comment,
    // follow, post) needs an account, then the Community profile set up. Returns true if allowed now.
    canInteract(action = 'join in') {
      if (!Auth.isLoggedIn()) {
        if (window.Track) Track.event('web_community_signin_prompt', { action });
        UI.confirm(`Sign in to ${action}`, 'Create a free Pottery Pal account or sign in to like posts, comment, follow potters, and share your own work.', 'Sign In')
          .then(ok => { if (ok) Router.navigate('#login'); });
        return false;
      }
      if (!Identity.optedIn) {
        CommunitySheets.onboarding(() => { if (CommunityView._active) CommunityView.render(); });
        return false;
      }
      return true;
    },

    // Keep the tab visible when a sheet is launched from another page.
    ensureOptIn(fn) {
      if (Identity.optedIn) { fn(); return; }
      CommunitySheets.onboarding(() => {
        if (CommunityView._active) CommunityView.render();
        fn();
      });
    },
  };

  // =====================================================================
  // Upload banner state (CommunityUploadManager)
  // =====================================================================
  const CommunityUpload = {
    status: 'idle', // idle | uploading | success | error
    error: null,

    start(job, onSuccess) {
      this.status = 'uploading';
      this.error = null;
      this.render();
      (async () => {
        try {
          await job();
          this.status = 'success';
          CommunityAPI.feedNeedsRefresh = true;
          if (!this.render()) App.showToast('Post shared!');
          CommunityView.onPostCreated();
          if (onSuccess) onSuccess();
        } catch (e) {
          console.error('[Community] upload failed', e);
          this.status = 'error';
          this.error = (e && e.message) || 'Something went wrong.';
          if (!this.render()) App.showToast('Upload failed: ' + this.error, 5000);
        }
      })();
    },

    dismiss() {
      this.status = 'idle';
      this.error = null;
      this.render();
    },

    // Returns true if the banner is on screen.
    render() {
      const host = document.getElementById('cm-upload-banner');
      if (!host || !CommunityView._active) return false;
      let html = '';
      if (this.status === 'uploading') {
        html = `<div class="cm-banner cm-banner-cobalt" role="status"><div class="spinner cm-spinner-sm"></div><span>Uploading your post...</span></div>`;
      } else if (this.status === 'success') {
        html = `<div class="cm-banner cm-banner-sage" role="status"><span class="cm-banner-icon sage">${ic('checkCircleFill', 18)}</span><span>Post shared!</span><button type="button" class="cm-banner-close" aria-label="Dismiss">${ic('close', 13)}</button></div>`;
      } else if (this.status === 'error') {
        html = `<div class="cm-banner cm-banner-danger" role="alert"><span class="cm-banner-icon danger">${ic('warnFill', 18)}</span><span class="cm-banner-err">Upload failed: ${esc(this.error)}</span><button type="button" class="cm-banner-close" aria-label="Dismiss">${ic('close', 13)}</button></div>`;
      }
      host.innerHTML = html;
      const close = host.querySelector('.cm-banner-close');
      if (close) close.onclick = () => this.dismiss();
      return true;
    },
  };

  // =====================================================================
  // Root view: #community
  // =====================================================================
  const CommunityView = {
    el: () => document.getElementById('view-community'),
    _active: false,
    _observer: null,
    _searchTimer: null,
    S: {
      segment: 'global',
      filters: {},
      search: '',
      postType: null,
      studioId: null,
      showGrid: false,
      scrollY: 0,
      feed: { key: null, posts: [], hasMore: true, fetching: false, loading: false, error: null, lastLoad: 0, token: 0 },
      explore: { key: 'explore', posts: [], hasMore: true, fetching: false, loading: false, error: null, lastLoad: 0, token: 0 },
      lastActivityFetch: 0,
      studiosRefreshed: false,
    },

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      this._active = true;
      CommunityUI._depth = 0;
      this.renderShell();
      this.renderContent({ restoreScroll: true });
      window.removeEventListener('scroll', this._onScroll);
      window.addEventListener('scroll', this._onScroll, { passive: true });
      this.backgroundRefresh();
    },

    cleanup() {
      this._active = false;
      window.removeEventListener('scroll', this._onScroll);
      if (this._observer) { this._observer.disconnect(); this._observer = null; }
      clearTimeout(this._searchTimer);
      UI.closeMenu();
    },

    _onScroll: () => { if (CommunityView._active) CommunityView.S.scrollY = window.scrollY; },

    backgroundRefresh() {
      const S = this.S;
      if (Identity.optedIn && Date.now() - S.lastActivityFetch > 300000) {
        S.lastActivityFetch = Date.now();
        CommunityAPI.fetchActivity().then(() => this.updateBell()).catch(() => {});
      }
      if (Identity.isJoined && !S.studiosRefreshed) {
        S.studiosRefreshed = true;
        StudioAPI.refreshJoinedStudios().then(() => {
          if (this._active && S.segment === 'studio') this.renderStudioPicker();
        }).catch(() => {});
      }
    },

    updateBell() {
      const dot = document.querySelector('#view-community .cm-bell-dot');
      if (dot) dot.hidden = !(CommunityAPI.unreadActivityCount > 0);
      const bell = document.getElementById('cm-btn-bell');
      if (bell) bell.setAttribute('aria-label', CommunityAPI.unreadActivityCount > 0 ? 'Activity, new notifications' : 'Activity');
    },

    // ---------- shell ----------
    renderShell() {
      const S = this.S;
      const opted = Identity.optedIn;
      this.el().innerHTML = `
        <div class="cm-root">
          <div class="page-header cm-header">
            <h1 class="page-title">Community</h1>
            ${opted ? `<div class="cm-toolbar">
              <button type="button" class="cm-tb-btn" id="cm-btn-profile" aria-label="My profile" title="My profile">${ic('personCircle', 22)}</button>
              <button type="button" class="cm-tb-btn cm-bell" id="cm-btn-bell" aria-label="Activity" title="Activity">${ic('bell', 16)}<span class="cm-bell-dot" hidden></span></button>
              <button type="button" class="cm-tb-btn" id="cm-btn-add" aria-label="New post" title="New post" aria-haspopup="menu">${ic('plusCircleOutline', 22)}</button>
              <button type="button" class="cm-tb-btn ${S.showGrid ? 'is-active' : ''}" id="cm-btn-grid" aria-label="Grid view" title="Grid view" aria-pressed="${S.showGrid}">${ic('grid', 18)}</button>
              <button type="button" class="cm-tb-btn" id="cm-btn-refresh" aria-label="Refresh" title="Refresh">${ic('refresh', 18)}</button>
            </div>` : (Auth.isLoggedIn() ? '' : '<button type="button" class="btn btn-primary btn-sm" id="cm-btn-signin">Sign In</button>')}
          </div>
          ${opted ? '<div id="cm-upload-banner"></div>' : ''}
          ${this.appBannerHtml()}
          <div id="cm-search-wrap"></div>
          <div class="cm-seg-wrap">${UI.segmented('cm-seg', SEGMENTS, S.segment, 'cm-seg')}</div>
          <div id="cm-studio-picker"></div>
          <div id="cm-content"></div>
        </div>`;

      const banner = document.getElementById('cm-app-banner');
      if (banner) {
        banner.querySelector('.cm-app-dismiss').onclick = () => {
          try { localStorage.setItem(this.APP_BANNER_KEY, '1'); } catch { /* ignore */ }
          if (window.Track) Track.event('web_app_banner_dismissed');
          banner.remove();
        };
        banner.querySelectorAll('a[data-store]').forEach(a => {
          a.addEventListener('click', () => { if (window.Track) Track.event('web_app_banner_clicked', { store: a.dataset.store }); });
        });
        if (!this._bannerShownLogged) { this._bannerShownLogged = true; if (window.Track) Track.event('web_app_banner_shown'); }
      }
      const signin = document.getElementById('cm-btn-signin');
      if (signin) signin.onclick = () => Router.navigate('#login');

      UI.bindSegmented(this.el(), 'cm-seg', (v) => {
        S.segment = v;
        this.renderSearch();
        this.renderContent();
        window.scrollTo(0, 0);
      });

      if (opted) {
        document.getElementById('cm-btn-profile').onclick = () => {
          CommunityUI.openProfile(Identity.appUserId, Identity.displayName || 'A potter');
        };
        document.getElementById('cm-btn-bell').onclick = () => CommunityUI.go('#community-activity');
        const add = document.getElementById('cm-btn-add');
        add.onclick = () => UI.menu(add, [{ items: [
          { label: 'Create a Post', onSelect: () => CommunitySheets.openCreatePost('community_menu') },
          { label: 'Share a Project or Collection', onSelect: () => CommunitySheets.picker() },
          { label: 'Write a Post', onSelect: () => CommunitySheets.compose() },
        ] }]);
        const grid = document.getElementById('cm-btn-grid');
        grid.onclick = () => {
          S.showGrid = !S.showGrid;
          grid.classList.toggle('is-active', S.showGrid);
          grid.setAttribute('aria-pressed', String(S.showGrid));
          if (S.segment !== 'explore') this.renderArea('feed');
        };
        document.getElementById('cm-btn-refresh').onclick = () => {
          if (!Identity.optedIn) return;
          const which = this.currentWhich();
          if (!document.getElementById('cm-posts') && !document.querySelector('#cm-content .cm-empty, #cm-content .loading-container')) return;
          this.loadList(which, true);
        };
        this.updateBell();
        CommunityUpload.render();
      }
      this.renderSearch();
    },

    activeFilterCount() {
      const f = this.S.filters;
      return ['clayBody', 'coneTemp', 'formingMethod', 'firingType', 'glazeNames', 'finalColor'].filter(k => f[k] && (!Array.isArray(f[k]) || f[k].length)).length;
    },

    renderSearch() {
      const S = this.S;
      const wrap = document.getElementById('cm-search-wrap');
      if (!wrap) return;
      if (S.segment === 'explore' || S.segment === 'following') { wrap.innerHTML = ''; return; }
      const count = this.activeFilterCount();
      const typeLabel = (POST_TYPES.find(t => t.value === S.postType) || POST_TYPES[0]).label;
      wrap.innerHTML = `
        <div class="cm-search-row">
          <div class="cm-search">
            ${ic('search', 16)}
            <input type="text" id="cm-search-input" placeholder="Search posts..." value="${esc(S.search)}" aria-label="Search posts" autocomplete="off" enterkeyhint="search">
            <button type="button" class="cm-search-clear" id="cm-search-clear" aria-label="Clear search" ${S.search ? '' : 'hidden'}>${ic('xCircle', 16)}</button>
            <button type="button" class="cm-filter-btn ${count ? 'is-active' : ''}" id="cm-filter-btn" aria-label="Filters${count ? ` (${count} active)` : ''}" title="Filters">${ic(count ? 'filterCircleFill' : 'filterCircle', 20)}</button>
          </div>
          <button type="button" class="cm-type-btn" id="cm-type-btn" aria-haspopup="menu" aria-label="Post type: ${typeLabel}">${esc(typeLabel)} ${ic('chevrons', 12)}</button>
        </div>
        <div id="cm-filter-chips">${this.filterChipsHtml()}</div>`;

      const input = document.getElementById('cm-search-input');
      const clear = document.getElementById('cm-search-clear');
      input.oninput = () => {
        S.search = input.value;
        clear.hidden = !input.value;
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.renderContent(), 350);
      };
      input.onkeydown = (e) => {
        if (e.key === 'Enter') { clearTimeout(this._searchTimer); this.renderContent(); }
      };
      clear.onclick = () => {
        input.value = '';
        S.search = '';
        clear.hidden = true;
        input.focus();
        clearTimeout(this._searchTimer);
        this.renderContent();
      };
      document.getElementById('cm-filter-btn').onclick = () => CommunitySheets.filters();
      const typeBtn = document.getElementById('cm-type-btn');
      typeBtn.onclick = () => UI.menu(typeBtn, [{ items: POST_TYPES.map(t => ({
        label: t.label,
        selected: t.value === S.postType,
        onSelect: () => { S.postType = t.value; this.renderSearch(); this.renderContent(); },
      })) }]);
      this.bindFilterChips();
    },

    filterChipsHtml() {
      if (!this.activeFilterCount()) return '';
      const f = this.S.filters;
      const chip = (label, key) => `<span class="cm-fchip">${esc(label)}<button type="button" data-remove="${key}" aria-label="Remove filter ${esc(label)}">${ic('close', 10)}</button></span>`;
      const out = [];
      if (f.clayBody) out.push(chip('Clay: ' + f.clayBody, 'clayBody'));
      if (f.coneTemp) out.push(chip('Cone: ' + f.coneTemp, 'coneTemp'));
      if (f.formingMethod) out.push(chip('Method: ' + f.formingMethod, 'formingMethod'));
      if (f.firingType) out.push(chip('Firing: ' + f.firingType, 'firingType'));
      if (f.glazeNames && f.glazeNames.length) out.push(chip('Glazes: ' + f.glazeNames.join(', '), 'glazeNames'));
      if (f.finalColor) out.push(chip('Color: ' + f.finalColor, 'finalColor'));
      out.push('<button type="button" class="cm-clear-all" data-clear-all>Clear all</button>');
      return `<div class="cm-chip-scroll cm-fchips">${out.join('')}</div>`;
    },

    bindFilterChips() {
      const host = document.getElementById('cm-filter-chips');
      if (!host) return;
      host.onclick = (e) => {
        const rm = e.target.closest('[data-remove]');
        if (rm) { delete this.S.filters[rm.dataset.remove]; this.filtersChanged(); return; }
        if (e.target.closest('[data-clear-all]')) { this.S.filters = {}; this.filtersChanged(); }
      };
    },

    filtersChanged() {
      this.renderSearch();
      this.renderContent();
    },

    // ---------- content ----------
    currentWhich() { return this.S.segment === 'explore' ? 'explore' : 'feed'; },

    selectedStudio() {
      const studios = Identity.joinedStudios;
      if (studios.length > 1 && this.S.studioId) {
        const s = studios.find(x => x.id === this.S.studioId);
        if (s) return s;
      }
      return Identity.primaryStudio;
    },

    effectiveFilters() {
      const S = this.S;
      const f = { ...S.filters };
      if (S.search) f.search = S.search;
      if (S.segment === 'studio') f.studioName = (this.selectedStudio() || {}).name || '';
      return f;
    },

    isUnfilteredGlobal() {
      const S = this.S;
      return S.segment === 'global' && !this.activeFilterCount() && !S.search && S.postType === null;
    },

    feedKey() {
      const S = this.S;
      return JSON.stringify([S.segment, this.effectiveFilters(), S.postType]);
    },

    renderStudioPicker() {
      const sp = document.getElementById('cm-studio-picker');
      if (!sp) return;
      const studios = Identity.joinedStudios;
      if (this.S.segment !== 'studio' || studios.length < 2 || !Identity.optedIn) { sp.innerHTML = ''; return; }
      const selId = (this.selectedStudio() || {}).id;
      sp.innerHTML = `<div class="cm-chip-scroll cm-studio-chips" role="radiogroup" aria-label="Studio">${studios.map(s =>
        `<button type="button" class="cm-studio-chip ${s.id === selId ? 'is-selected' : ''}" role="radio" aria-checked="${s.id === selId}" data-id="${esc(s.id)}">${esc(s.name)}</button>`).join('')}</div>`;
      sp.onclick = (e) => {
        const b = e.target.closest('[data-id]');
        if (!b) return;
        this.S.studioId = b.dataset.id;
        this.renderStudioPicker();
        this.renderContent();
      };
    },

    renderContent({ restoreScroll = false } = {}) {
      const S = this.S;
      const c = document.getElementById('cm-content');
      if (!c) return;
      if (this._observer) { this._observer.disconnect(); this._observer = null; }
      this.renderStudioPicker();

      const browsing = !Auth.isLoggedIn();
      if (browsing && S.segment !== 'global' && S.segment !== 'explore') {
        c.innerHTML = this.signInHtml(S.segment);
        document.getElementById('cm-signin-cta').onclick = () => Router.navigate('#login');
        return;
      }
      if (S.segment === 'studio' && !Identity.joinedStudios.length) {
        c.innerHTML = this.noStudioHtml();
        StudioConnectionView.embed(document.getElementById('cm-studio-join'), () => {
          const after = () => { if (this._active) this.render(); };
          if (!Identity.optedIn) CommunitySheets.onboarding(after); else after();
        });
        return;
      }
      if (!Identity.optedIn && !browsing) {
        c.innerHTML = this.signUpHtml();
        document.getElementById('cm-get-started').onclick = () => CommunitySheets.onboarding(() => this.render());
        return;
      }

      const which = this.currentWhich();
      const st = which === 'explore' ? S.explore : S.feed;
      const stale = Date.now() - st.lastLoad > 300000;

      if (which === 'feed') {
        const key = this.feedKey();
        if (st.key !== key) {
          st.key = key;
          st.token++;
          st.posts = [];
          st.error = null;
          st.lastLoad = 0;
          st.hasMore = true;
          st.fetching = false;
          st.loading = false;
          if (this.isUnfilteredGlobal() && CommunityAPI.cachedGlobalFeed.length) {
            st.posts = CommunityAPI.cachedGlobalFeed.map(p => CommunityUI.norm(p));
            st.lastLoad = CommunityAPI.cachedFeedTime || 0;
          }
          this.renderArea(which);
          if (!st.posts.length || Date.now() - st.lastLoad > 300000) this.loadList(which, true);
          return;
        }
      }

      this.renderArea(which);
      if (restoreScroll) requestAnimationFrame(() => window.scrollTo(0, S.scrollY));
      if (which === 'feed' && CommunityAPI.feedNeedsRefresh) {
        CommunityAPI.feedNeedsRefresh = false;
        this.loadList(which, true);
      } else if ((!st.posts.length && !st.fetching) || (stale && !st.fetching)) {
        this.loadList(which, true);
      }
    },

    signUpHtml() {
      const bullet = (t) => `<li><span class="cm-bullet-icon">${ic('checkCircleFill', 14)}</span><span>${esc(t)}</span></li>`;
      return `<div class="cm-hero">
        <div class="cm-hero-icon" style="color:var(--terracotta)">${ic('peopleCircle', 56)}</div>
        <h2 class="cm-hero-title">Pottery Community</h2>
        <p class="cm-hero-text">Discover glaze results, share your work, and connect with potters around the world.</p>
        <ul class="cm-bullets">
          ${bullet('Browse posts from potters everywhere')}
          ${bullet('Share your finished pieces and glaze combos')}
          ${bullet('Bookmark results you want to try')}
          ${bullet('Your local data stays private')}
        </ul>
        <button type="button" class="cm-btn-primary" id="cm-get-started">Get Started</button>
      </div>`;
    },

    // Download card for visitors (the Instagram landing traffic): App Store + Google Play, the visitor's
    // own platform first. Signed-in people already use the apps or chose the web, so they don't see it.
    APP_BANNER_KEY: 'pp_app_banner_dismissed',
    appBannerHtml() {
      if (Auth.isLoggedIn()) return '';
      try { if (localStorage.getItem(this.APP_BANNER_KEY)) return ''; } catch { /* show it */ }
      const ua = navigator.userAgent || '';
      const android = /Android/i.test(ua);
      const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      const appleBtn = `<a class="cm-app-btn is-apple ${android ? '' : 'is-primary'}" data-store="ios" href="${PP.APP_STORE_URL}" target="_blank" rel="noopener">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.6c-.02-2.28 1.86-3.38 1.95-3.43-1.06-1.55-2.71-1.77-3.3-1.79-1.4-.14-2.74.83-3.45.83-.71 0-1.81-.81-2.97-.79-1.53.02-2.94.89-3.73 2.26-1.59 2.76-.41 6.85 1.14 9.09.76 1.1 1.66 2.33 2.84 2.28 1.14-.05 1.57-.74 2.95-.74 1.37 0 1.76.74 2.97.71 1.23-.02 2-1.11 2.75-2.21.87-1.27 1.22-2.5 1.24-2.57-.03-.01-2.37-.91-2.39-3.64zM14.1 5.9c.63-.76 1.05-1.82.93-2.88-.9.04-2 .6-2.65 1.36-.58.67-1.09 1.75-.95 2.79 1.01.08 2.03-.51 2.67-1.27z"/></svg><span><small>Download on the</small>App Store</span></a>`;
      const playBtn = `<a class="cm-app-btn is-play ${android ? 'is-primary' : ''}" data-store="android" href="${esc(PP.PLAY_STORE_URL)}" target="_blank" rel="noopener">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M3.6 1.9c-.4.3-.6.8-.6 1.4v17.4c0 .6.2 1.1.6 1.4L13.7 12z"/><path fill="#34A853" d="M3.6 1.9 13.7 12l3.4-3.4L5.4 1.8c-.6-.3-1.3-.3-1.8.1z"/><path fill="#FBBC04" d="m17.1 8.6-3.4 3.4 3.4 3.4 3.8-2.2c1-.6 1-1.8 0-2.4z"/><path fill="#EA4335" d="M13.7 12 3.6 22.1c.5.4 1.2.4 1.8.1l11.7-6.8z"/></svg><span><small>Get it on</small>Google Play</span></a>`;
      return `<section class="cm-app-banner" id="cm-app-banner" aria-label="Get the Pottery Pal app">
        <div class="cm-app-text">
          <strong>Track every piece from clay to kiln</strong>
          <span>Free Pottery Pal app for iPhone and Android</span>
        </div>
        <div class="cm-app-btns">${android ? playBtn + appleBtn : (ios ? appleBtn + playBtn : appleBtn + playBtn)}</div>
        <button type="button" class="cm-app-dismiss" aria-label="Dismiss">${ic('close', 12)}</button>
      </section>`;
    },

    // Signed-out visitors on tabs that are personal (Following, Studio, Saved).
    signInHtml(segment) {
      const copy = {
        following: ['Follow Potters', 'Sign in to follow potters and see their latest work here.'],
        studio: ['Your Studio Feed', 'Sign in to join your studio and see what fellow members are sharing.'],
        saved: ['Saved Posts', 'Sign in to bookmark glaze results and posts you want to try.'],
      }[segment] || ['Join the Community', 'Sign in to take part.'];
      return `<div class="cm-hero">
        <div class="cm-hero-icon" style="color:var(--terracotta)">${ic('peopleCircle', 56)}</div>
        <h2 class="cm-hero-title">${esc(copy[0])}</h2>
        <p class="cm-hero-text">${esc(copy[1])}</p>
        <button type="button" class="cm-btn-primary" id="cm-signin-cta">Sign In or Create Account</button>
      </div>`;
    },

    noStudioHtml() {
      return `<div class="cm-hero">
        <div class="cm-hero-icon" style="color:var(--cobalt)">${ic('houseCircle', 56)}</div>
        <h2 class="cm-hero-title">Join Your Studio</h2>
        <p class="cm-hero-text">Join your studio to share studio-specific glaze combinations, firing schedules, and more with fellow members.</p>
      </div>
      <div class="cm-studio-join" id="cm-studio-join"></div>`;
    },

    _areaCfg(which) {
      const S = this.S;
      if (which === 'explore') {
        return { st: S.explore, size: 30, grid: true, errTitle: "Couldn't Load", emptyIcon: 'sparkleSearch', emptyTitle: 'Nothing to Explore', emptyText: 'Posts from the community will appear here.' };
      }
      const msg = S.segment === 'saved' ? 'Posts you bookmark will appear here.'
        : S.segment === 'following' ? 'Follow potters to see their posts here.'
          : 'Be the first to share your work!';
      return { st: S.feed, size: 20, grid: S.showGrid, errTitle: "Couldn't Load Feed", emptyIcon: S.segment === 'following' ? 'people' : 'photoAngled', emptyTitle: 'No Posts Yet', emptyText: msg };
    },

    _visible(which) {
      return this._active && (Identity.optedIn || !Auth.isLoggedIn()) && this.currentWhich() === which && !!document.getElementById('cm-content')
        && !(this.S.segment === 'studio' && !Identity.joinedStudios.length);
    },

    renderArea(which) {
      const c = document.getElementById('cm-content');
      if (!c) return;
      if (this._observer) { this._observer.disconnect(); this._observer = null; }
      const cfg = this._areaCfg(which);
      const st = cfg.st;
      if (st.loading && !st.posts.length) { c.innerHTML = CommunityUI.spinner(); return; }
      if (st.error && !st.posts.length) {
        c.innerHTML = CommunityUI.emptyState({ icon: 'wifiSlash', title: cfg.errTitle, text: st.error, action: '<button type="button" class="btn btn-secondary btn-sm" id="cm-retry">Try Again</button>' });
        document.getElementById('cm-retry').onclick = () => this.loadList(which, true);
        return;
      }
      if (!st.posts.length) {
        c.innerHTML = CommunityUI.emptyState({ icon: cfg.emptyIcon, title: cfg.emptyTitle, text: cfg.emptyText });
        return;
      }
      c.innerHTML = `
        <div id="cm-posts" class="${cfg.grid ? 'cm-grid cm-bleed' : 'cm-list'}">${CommunityUI.postsHtml(st.posts, cfg.grid)}</div>
        <div id="cm-more" class="cm-more" ${st.fetching ? '' : 'hidden'}><div class="spinner"></div></div>
        <div id="cm-sentinel" class="cm-sentinel" aria-hidden="true"></div>`;
      CommunityUI.bindPostList(document.getElementById('cm-posts'), {
        beforeOpen: () => { this.S.scrollY = window.scrollY; },
        onUnsaved: which === 'feed' && this.S.segment === 'saved' ? (p) => this.removeFromFeed(p.id) : null,
      });
      this._observe(which);
    },

    appendPosts(which, added) {
      const list = document.getElementById('cm-posts');
      if (!list) { this.renderArea(which); return; }
      const cfg = this._areaCfg(which);
      if (added.length) list.insertAdjacentHTML('beforeend', CommunityUI.postsHtml(added, cfg.grid));
      const more = document.getElementById('cm-more');
      if (more) more.hidden = true;
      requestAnimationFrame(() => this._checkSentinel(which));
    },

    _observe(which) {
      const sentinel = document.getElementById('cm-sentinel');
      if (!sentinel || !('IntersectionObserver' in window)) return;
      this._observer = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) this.loadList(which, false);
      }, { rootMargin: '0px 0px 600px 0px' });
      this._observer.observe(sentinel);
    },

    _checkSentinel(which) {
      const st = this._areaCfg(which).st;
      const s = document.getElementById('cm-sentinel');
      if (!s || !st.hasMore || st.fetching || !this._visible(which)) return;
      if (s.getBoundingClientRect().top < window.innerHeight + 600) this.loadList(which, false);
    },

    removeFromFeed(id) {
      const st = this.S.feed;
      st.posts = st.posts.filter(p => p.id !== id);
      if (!this._visible('feed')) return;
      document.querySelectorAll(`#cm-posts [data-post-id="${CSS.escape(id)}"]`).forEach(n => n.remove());
      if (!st.posts.length) this.renderArea('feed');
    },

    // Called by the detail page after a delete.
    forgetPost(id) {
      for (const st of [this.S.feed, this.S.explore]) st.posts = st.posts.filter(p => p.id !== id);
      CommunityAPI.cachedGlobalFeed = (CommunityAPI.cachedGlobalFeed || []).filter(p => (p.post_id || p.id) !== id);
    },

    _fetch(which, offset, size) {
      const S = this.S;
      if (which === 'explore') return CommunityAPI.fetchFeed({ limit: size, offset, filters: {}, postType: null });
      if (S.segment === 'saved') return CommunityAPI.fetchSavedPosts(size, offset);
      if (S.segment === 'following') return CommunityAPI.fetchFollowingFeed(size, offset);
      return CommunityAPI.fetchFeed({ limit: size, offset, filters: this.effectiveFilters(), postType: S.postType });
    },

    async loadList(which, reset) {
      const cfg = this._areaCfg(which);
      const st = cfg.st;
      if (st.fetching && !reset) return;
      if (reset) st.hasMore = true;
      if (!st.hasMore) return;
      const token = ++st.token;
      const cacheable = which === 'feed' && this.isUnfilteredGlobal();
      st.fetching = true;
      if (!st.posts.length) st.loading = true;
      st.error = null;
      const refreshBtn = document.getElementById('cm-btn-refresh');
      if (refreshBtn) refreshBtn.classList.add('is-spinning');
      if (this._visible(which)) {
        if (!st.posts.length) this.renderArea(which);
        else if (!reset) { const more = document.getElementById('cm-more'); if (more) more.hidden = false; }
      }
      const offset = reset ? 0 : st.posts.length;
      try {
        let rows = await this._fetch(which, offset, cfg.size);
        if (token !== st.token) return;
        rows = (rows || []).map(r => CommunityUI.norm(r));
        if (which === 'explore') {
          for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
        }
        let added = rows;
        if (reset) {
          st.posts = rows;
          if (which === 'feed') CommunityAPI.clearInteractions();
        } else {
          const have = new Set(st.posts.map(p => p.id));
          added = rows.filter(r => !have.has(r.id));
          st.posts = st.posts.concat(added);
        }
        st.hasMore = rows.length === cfg.size;
        st.lastLoad = Date.now();
        if (reset && cacheable) {
          CommunityAPI.cachedGlobalFeed = rows;
          CommunityAPI.cachedFeedTime = Date.now();
        }
        st.fetching = false;
        st.loading = false;
        if (this._visible(which)) {
          if (reset) { this.renderArea(which); requestAnimationFrame(() => this._checkSentinel(which)); } else this.appendPosts(which, added);
        }
      } catch (e) {
        if (token !== st.token) return;
        st.fetching = false;
        st.loading = false;
        if (!st.posts.length) st.error = (e && e.message) || 'Something went wrong.';
        if (this._visible(which)) {
          if (!st.posts.length) this.renderArea(which);
          else { const more = document.getElementById('cm-more'); if (more) more.hidden = true; }
        }
      } finally {
        if (token === st.token) {
          const b = document.getElementById('cm-btn-refresh');
          if (b) b.classList.remove('is-spinning');
        }
      }
    },

    onPostCreated() {
      if (!this._visible('feed') || this.S.segment === 'saved') return;
      CommunityAPI.feedNeedsRefresh = false;
      this.loadList('feed', true);
    },
  };

  // =====================================================================
  // Sheets
  // =====================================================================
  const formHeader = (t) => `<div class="cm-form-header">${esc(t)}</div>`;
  const formFooter = (t, id = '') => `<div class="cm-form-footer" ${id ? `id="${id}"` : ''}>${esc(t)}</div>`;

  const CommunitySheets = {
    // ---------- Onboarding (CommunityOnboardingSheet) ----------
    onboarding(onComplete) {
      const st = { step: 0, name: '', anon: false, saving: false };
      const h = UI.sheet({
        title: '',
        size: 'large',
        body: '<div class="cm-onb" id="cm-onb"></div>',
        onMount: (el) => { el.setAttribute('aria-label', 'Join the Community'); },
      });
      const root = h.el.querySelector('#cm-onb');
      const finalName = () => (st.anon || !st.name.trim()) ? 'A potter' : st.name.trim();

      const render = () => {
        const dots = [0, 1].map(i => `<span class="cm-onb-dot ${i <= st.step ? 'is-on' : ''} ${i === st.step ? 'is-current' : ''}"></span>`).join('');
        const step0 = `
          <div class="cm-onb-step">
            <div class="cm-hero-icon" style="color:var(--cobalt)">${ic('personPlusCircle', 56)}</div>
            <h2 class="cm-onb-title">Set Up Your Profile</h2>
            <p class="cm-hero-text">Choose how you appear to others in the community.</p>
            <div class="cm-onb-fields">
              <input type="text" class="form-input" id="cm-onb-name" placeholder="Display Name" aria-label="Display Name" value="${esc(st.name)}" ${st.anon ? 'disabled' : ''} maxlength="60" autocomplete="nickname">
              <button type="button" class="cm-onb-anon" id="cm-onb-anon" role="checkbox" aria-checked="${st.anon}">
                <span class="cm-onb-check ${st.anon ? 'is-on' : ''}">${ic(st.anon ? 'checkCircleFill' : 'circle', 20)}</span>
                <span>Stay anonymous as "A potter"</span>
              </button>
            </div>
            <p class="cm-onb-note">You can always change this later in your profile settings.</p>
          </div>`;
        const step1 = `
          <div class="cm-onb-step">
            <div class="cm-hero-icon" style="color:var(--sage)">${ic('checkCircleFill', 64)}</div>
            <h2 class="cm-onb-title">You're All Set!</h2>
            <div class="cm-onb-appear"><span>You'll appear as</span><strong>${esc(finalName())}</strong></div>
            <p class="cm-hero-text">Start browsing posts or share your first piece!</p>
          </div>`;
        root.innerHTML = `
          <div class="cm-onb-dots" aria-label="Step ${st.step + 1} of 2">${dots}</div>
          ${st.step === 0 ? step0 : step1}
          <div class="cm-onb-bar">
            ${st.step === 1 ? '<button type="button" class="cm-btn-text" id="cm-onb-back">Back</button>' : ''}
            <button type="button" class="cm-btn-primary" id="cm-onb-next" ${st.saving ? 'disabled' : ''}>
              ${st.saving ? '<span class="spinner cm-spinner-sm cm-spinner-light"></span>' : (st.step === 1 ? 'Join the Community' : 'Continue')}
            </button>
          </div>`;

        const input = root.querySelector('#cm-onb-name');
        if (input) {
          input.oninput = () => { st.name = input.value; };
          input.onkeydown = (e) => { if (e.key === 'Enter') root.querySelector('#cm-onb-next').click(); };
          if (!st.anon) setTimeout(() => input.focus(), 30);
        }
        const anon = root.querySelector('#cm-onb-anon');
        if (anon) anon.onclick = () => { st.anon = !st.anon; if (st.anon) st.name = ''; render(); };
        const back = root.querySelector('#cm-onb-back');
        if (back) back.onclick = () => { st.step = 0; render(); };
        root.querySelector('#cm-onb-next').onclick = async () => {
          if (st.step < 1) { st.step = 1; render(); return; }
          st.saving = true;
          render();
          const name = st.anon ? '' : st.name.trim();
          try { await CommunityAPI.upsertProfile(name); } catch { /* iOS ignores errors here */ }
          await Identity.update({ community_opted_in: true });
          h.close();
          onComplete && onComplete();
        };
      };
      render();
      return h;
    },

    // ---------- Text post (TextPostComposeSheet) ----------
    compose() {
      let vis = 'global';
      UI.sheet({
        title: 'New Post',
        confirmLabel: 'Post',
        body: `<div class="cm-form">
          ${formHeader("What's on your mind?")}
          <div class="cm-form-group"><textarea id="cm-compose-text" class="cm-textarea" rows="6" aria-label="What's on your mind?"></textarea></div>
          ${formFooter('Share a thought, question, or tip with your studio or the wider community.')}
          <div class="cm-form-group">
            <button type="button" class="cm-form-row cm-form-row-btn" id="cm-compose-vis" aria-haspopup="menu">
              <span class="cm-row-label" id="cm-compose-vis-label"></span>
              <span class="cm-row-value" id="cm-compose-vis-value"></span>
            </button>
          </div>
          <div class="cm-form-footer" id="cm-compose-vis-desc"></div>
          <div class="cm-form-error" id="cm-compose-err" hidden></div>
        </div>`,
        onMount: (el, h) => {
          h.setConfirmEnabled(false);
          const ta = el.querySelector('#cm-compose-text');
          ta.oninput = () => h.setConfirmEnabled(!!ta.value.trim());
          const updVis = () => {
            const v = visInfo(vis);
            el.querySelector('#cm-compose-vis-label').innerHTML = `${ic(v.icon, 16)}<span>Post to</span>`;
            el.querySelector('#cm-compose-vis-value').innerHTML = `${esc(v.label)} ${ic('chevrons', 12)}`;
            el.querySelector('#cm-compose-vis-desc').textContent = v.description;
          };
          updVis();
          const btn = el.querySelector('#cm-compose-vis');
          btn.onclick = () => UI.menu(btn, [{ items: VISIBILITIES.map(v => ({
            label: v.label, sublabel: v.description, selected: v.value === vis,
            onSelect: () => { vis = v.value; updVis(); },
          })) }]);
        },
        onConfirm: async (h) => {
          const text = h.el.querySelector('#cm-compose-text').value.trim();
          if (!text) return false;
          const err = h.el.querySelector('#cm-compose-err');
          err.hidden = true;
          h.setBusy(true);
          try {
            await CommunityAPI.createTextPost(text, vis);
            CommunityAPI.feedNeedsRefresh = true;
            CommunityView.onPostCreated();
            return true;
          } catch (e) {
            err.textContent = (e && e.message) || 'Something went wrong.';
            err.hidden = false;
            h.setBusy(false);
            h.setConfirmEnabled(true);
            return false;
          }
        },
      });
    },

    // ---------- Create a Post (CreateCommunityPostSheet, §17.1) ----------
    // A standalone photo post written straight to community_posts. Nothing is saved locally,
    // so it never becomes a project and never counts toward the free piece limit.
    openCreatePost(source) {
      if (!Auth.isLoggedIn()) { CommunityUI.canInteract('share posts'); return; }
      CommunityUI.ensureOptIn(() => this.createPost(source));
    },

    createPost(source) {
      const MAX_PHOTOS = 4;
      let lib = { glazes: [], clays: [], kilns: [] };
      // Layers come from the shared Add Glaze Layer sheet: { glaze, location, method, dipTimeSeconds, coats, notes }.
      const st = {
        photos: [], adding: false, pieceName: '', layers: [], clay: '', cone: 'Cone 6',
        color: null, showColor: false, form: '', formingMethod: '', caption: '',
        displayName: Identity.displayName, visibility: 'global', studioName: (Identity.primaryStudio || {}).name || '',
        kiln: null,
      };
      // New Piece's kiln: picking one sets the cone, and its firing type goes out with the post.
      const applyKiln = (k) => {
        st.kiln = k;
        const c = k && (k.firing_cone_temp || k.default_cone_temp);
        if (c && PP.CONES.includes(c)) st.cone = c;
      };
      const missing = () => {
        const m = [];
        if (!st.photos.length) m.push('Add at least one photo');
        if (!st.layers.length) m.push('Add at least one glaze layer');
        if (!st.clay.trim()) m.push('Add a clay body');
        if (!st.color) m.push('Choose a final color');
        return m;
      };
      const canPost = () => !st.adding && !missing().length;
      const revoke = () => st.photos.forEach(ph => URL.revokeObjectURL(ph.url));

      if (window.Track) Track.event('community_create_post_opened', { source });
      const h = UI.sheet({
        title: 'Create a Post',
        confirmLabel: 'Post',
        size: 'large',
        body: `<div class="cms" id="cmc-root">${CommunityUI.spinner()}</div>`,
        onMount: (el, hh) => hh.setConfirmEnabled(false),
        onCancel: () => {
          revoke();
          if (window.Track) Track.event('community_create_post_cancelled', { source });
        },
        onConfirm: () => {
          if (!canPost()) return false;
          const glazeInfo = st.layers.map((l, i) => {
            const timed = PP.TIMED_METHODS.includes(l.method);
            return {
              sequence: i + 1, name: l.glaze.name || '', brand: l.glaze.brand || '', location: l.location, method: l.method,
              coats: timed ? 1 : l.coats, dipTimeSeconds: timed ? l.dipTimeSeconds : 0, notes: (l.notes || '').trim(), result: '',
            };
          });
          const payload = {
            caption: st.caption.trim(), projectName: st.pieceName.trim(), form: st.form.trim(), clayBody: st.clay.trim(),
            formingMethod: st.formingMethod, coneTemp: st.cone, studioName: includesStudio(st.visibility) ? st.studioName : '',
            firingType: st.kiln ? (st.kiln.firing_type || '') : '', glazeInfo, visibility: st.visibility, finalColor: st.color || '',
            photos: st.photos.map(ph => ph.blob),
          };
          const props = {
            source, photo_count: payload.photos.length, glaze_layer_count: glazeInfo.length,
            has_caption: !!payload.caption, has_piece_name: !!payload.projectName,
          };
          const name = (st.displayName || '').trim();
          revoke();
          CommunityUpload.start(async () => {
            if (name && name !== Identity.displayName) await CommunityAPI.upsertProfile(name);
            await CommunityAPI.createPost(payload);
          }, () => {
            if (window.Track) Track.event('community_create_post_published', props);
            CommunityFreeMonth.afterPhotoPost();
          });
          return true;
        },
      });
      const root = h.el.querySelector('#cmc-root');

      const sel = (f, opts, v, label, extra = '') => `<select class="form-input cmc-select" data-f="${f}" aria-label="${esc(label)}" ${extra}>${opts.map(o => {
        const [val, text] = Array.isArray(o) ? o : [o, o];
        return `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(text)}</option>`;
      }).join('')}</select>`;
      const photosHtml = () => {
        const tiles = st.photos.map((ph, i) => `<div class="cms-photo cmc-photo">
            <img src="${ph.url}" alt="Photo ${i + 1}">
            <button type="button" class="cmc-photo-remove" data-cmc="photo-remove" data-idx="${i}" aria-label="Remove photo ${i + 1}">${ic('close', 11)}</button>
          </div>`).join('');
        const adders = st.photos.length < MAX_PHOTOS ? `
          <button type="button" class="cms-photo cmc-photo-add" data-cmc="photo-camera" aria-label="Take a photo" ${st.adding ? 'disabled' : ''}>${ic('camera', 20)}<span>Camera</span></button>
          <button type="button" class="cms-photo cmc-photo-add" data-cmc="photo-library" aria-label="Choose photos from your library" ${st.adding ? 'disabled' : ''}>${st.adding ? '<span class="spinner cm-spinner-sm"></span>' : ic('photos', 20)}<span>Library</span></button>` : '';
        return this._sec('PHOTOS<span class="cms-req" aria-label="required">*</span>',
          `<div class="cm-chip-scroll cms-photos">${tiles}${adders}</div>`,
          `<span class="cms-muted cms-small">${st.photos.length}/${MAX_PHOTOS}</span>`);
      };
      const layerMeta = (l) => [l.method, l.location, PP.TIMED_METHODS.includes(l.method)
        ? `${l.dipTimeSeconds} sec` : `${l.coats} coat${l.coats === 1 ? '' : 's'}`].join(' · ');
      const layersHtml = () => this._sec('GLAZE LAYERS<span class="cms-req" aria-label="required">*</span>', `
        ${st.layers.length ? `<div class="ios-card ios-card-pad cmc-layers">${st.layers.map((l, i) => `
          <div class="pending-layer cmc-layer" data-idx="${i}">
            <span class="cm-seq">${i + 1}</span>
            <span class="cmc-layer-text"><span class="pending-layer-name">${esc(l.glaze.name)}</span><span class="pending-layer-meta">${esc(layerMeta(l))}</span></span>
            <button type="button" class="cmc-icon-btn" data-cmc="layer-up" aria-label="Move ${esc(l.glaze.name)} up" ${i === 0 ? 'disabled' : ''}>${ic('chevronUp', 14)}</button>
            <button type="button" class="cmc-icon-btn" data-cmc="layer-down" aria-label="Move ${esc(l.glaze.name)} down" ${i === st.layers.length - 1 ? 'disabled' : ''}>${ic('chevronDown', 14)}</button>
            <button type="button" class="ios-icon-btn muted" data-cmc="layer-remove" aria-label="Remove ${esc(l.glaze.name)}">${ic('xCircle', 20)}</button>
          </div>`).join('')}</div>` : '<div class="cms-muted cms-empty-line">No glazes added yet</div>'}
        <button type="button" class="cm-btn-pill cmc-add-layer" data-cmc="layer-add">${ic('plus', 14)}<span>Add Glaze Layer</span></button>`);

      const updLive = () => {
        const req = root.querySelector('#cmc-req');
        if (req) req.innerHTML = this._required(missing());
        const prev = root.querySelector('#cms-preview-slot');
        if (prev) prev.innerHTML = this._preview({
          title: st.pieceName.trim(), displayName: st.displayName, caption: st.caption, color: st.color,
          chips: [st.clay.trim(), st.form.trim(), st.cone, st.formingMethod],
          glazes: st.layers.map(l => l.glaze),
        });
        h.setConfirmEnabled(canPost());
      };
      const render = () => {
        root.innerHTML = `
          ${photosHtml()}
          ${this._sec('PIECE NAME', `<input type="text" class="form-input" id="cmc-piece" data-f="pieceName" placeholder="Optional" aria-label="Piece name" value="${esc(st.pieceName)}" maxlength="100">`)}
          ${layersHtml()}
          ${this._sec('CLAY BODY<span class="cms-req" aria-label="required">*</span>', `<div class="ios-card"><div class="ios-row"><span class="ios-row-value" style="justify-content:space-between">${Library.clayFieldHtml('cmc-clay', lib.clays, st.clay, 'data-f="clay" maxlength="100" autocomplete="off" style="text-align:left"')}</span></div></div>`)}
          ${this._sec('FIRING', `<div class="ios-card">
            <div class="ios-row"><span class="ios-row-label">Kiln</span><span class="ios-row-value">${Library.kilnFieldHtml('cmc-kiln', lib.kilns, st.kiln)}</span></div>
            <div class="ios-row"><span class="ios-row-label">Cone</span><span class="ios-row-value">
              <button type="button" class="ios-picker" id="cmc-cone" aria-label="Cone"><span class="ios-picker-text">${esc(st.cone)}</span>${ic('chevrons', 11)}</button></span></div>
          </div>`)}
          ${this._finalColor(st.color, st.showColor, 'What color is the finished piece?')}
          <div class="cmc-row2">
            ${this._sec('FORM', `<input type="text" class="form-input" data-f="form" placeholder="Optional, e.g. Mug" aria-label="Form" value="${esc(st.form)}" maxlength="60">`)}
            ${this._sec('FORMING METHOD', sel('formingMethod', [['', 'None'], ...PP.FORMING_METHODS], st.formingMethod, 'Forming method'))}
          </div>
          ${this._caption(st.caption)}
          ${this._visibility(st.visibility)}
          ${includesStudio(st.visibility) && Identity.joinedStudios.length > 1 ? this._studios(st.studioName) : ''}
          ${!Identity.displayName ? this._displayName(st.displayName) : ''}
          <div id="cmc-req"></div>
          <div id="cms-preview-slot"></div>`;
        updLive();
      };

      const addFiles = async (files) => {
        const room = MAX_PHOTOS - st.photos.length;
        const list = [...(files || [])].slice(0, room);
        if (!list.length) return;
        st.adding = true;
        render();
        for (const f of list) {
          const url = URL.createObjectURL(f);
          try {
            const blob = await Images.toJpeg(await Images.loadImage(url), 1600, 0.75);
            st.photos.push({ blob, url: URL.createObjectURL(blob) });
          } catch (e) {
            App.showToast((e && e.message) || 'Could not read that image.');
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        st.adding = false;
        render();
      };
      const pickFiles = (capture) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        if (capture) input.capture = 'environment';
        else input.multiple = true;
        input.onchange = () => addFiles(input.files);
        input.click();
      };

      const onField = (e) => {
        const f = e.target.dataset && e.target.dataset.f;
        if (e.target.id === 'cms-caption') st.caption = e.target.value;
        else if (e.target.id === 'cms-name') st.displayName = e.target.value;
        else if (!f) return;
        const layerEl = e.target.closest('.cmc-layer');
        if (!layerEl && f) st[f] = e.target.value;
        updLive();
      };
      root.addEventListener('input', onField);
      root.addEventListener('change', onField);
      // Clay Body and Kiln work like New Piece's: library menus, + for New Clay, Create a Kiln when there are none.
      // A clay or kiln created here is selected once it's saved.
      root.addEventListener('click', async (e) => {
        const b = e.target.closest('#cmc-clay, #cmc-clay-new, #cmc-kiln, #cmc-kiln-create, #cmc-cone');
        if (!b || !root.contains(b)) return;
        const focus = (id) => { const x = root.querySelector('#' + id); if (x) x.focus({ preventScroll: true }); };
        // iOS ClayBodyPicker: picking a clay (or saving a new one) sets its last-used date.
        const pickClay = (c) => { st.clay = c.name; Library.markClayUsed(c); render(); focus('cmc-clay'); };
        const newClay = async () => {
          const clay = await LibrarySheets.newClay();
          if (!clay) return;
          lib.clays.push(clay);
          lib.clays.sort((x, y) => (x.name || '').localeCompare(y.name || ''));
          pickClay(clay);
        };
        if (b.id === 'cmc-clay') {
          UI.menu(b, Library.clayPickerSections(lib.clays, st.clay, {
            onSelect: pickClay, onAddNew: newClay, onNone: () => { st.clay = ''; render(); focus('cmc-clay'); },
          }), { align: 'left' });
        } else if (b.id === 'cmc-clay-new') {
          await newClay();
        } else if (b.id === 'cmc-cone') {
          UI.menu(b, [{ items: PP.CONES.map(c => ({ label: c, selected: c === st.cone, onSelect: () => { st.cone = c; render(); focus('cmc-cone'); } })) }]);
        } else if (b.id === 'cmc-kiln') {
          UI.menu(b, Library.kilnSections(lib.kilns, st.kiln, (k) => { applyKiln(k); render(); focus('cmc-kiln'); }));
        } else {
          const k = await LibrarySheets.kiln();
          if (!k) return;
          lib.kilns.push(k);
          applyKiln(k);
          render(); focus('cmc-kiln');
        }
      });
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cmc], [data-cms], [data-color]');
        if (!b || !root.contains(b) || b.disabled) return;
        let focusSel = null;
        if (b.dataset.color !== undefined) {
          st.color = st.color === b.dataset.color ? null : b.dataset.color;
          focusSel = `[data-color="${CSS.escape(b.dataset.color)}"]`;
        } else if (b.dataset.cms) {
          const act = b.dataset.cms;
          if (act === 'color-toggle') { st.showColor = !st.showColor; focusSel = '[data-cms="color-toggle"]'; }
          else if (act === 'vis') { st.visibility = b.dataset.v; focusSel = `[data-cms="vis"][data-v="${b.dataset.v}"]`; }
          else if (act === 'studio') { st.studioName = b.dataset.name; focusSel = `[data-cms="studio"][data-name="${CSS.escape(b.dataset.name)}"]`; }
          else return;
        } else {
          const act = b.dataset.cmc;
          const layerEl = b.closest('.cmc-layer');
          const idx = layerEl ? Number(layerEl.dataset.idx) : -1;
          const l = st.layers[idx];
          if (act === 'photo-camera') { pickFiles(true); return; }
          if (act === 'photo-library') { pickFiles(false); return; }
          if (act === 'photo-remove') {
            const [ph] = st.photos.splice(Number(b.dataset.idx), 1);
            if (ph) URL.revokeObjectURL(ph.url);
            focusSel = '[data-cmc="photo-library"]';
          } else if (act === 'layer-add') {
            // The project / New Piece Add Glaze Layer sheet, with no layer limit for posts.
            LibrarySheets.glazeLayers({ glazes: lib.glazes, pending: st.layers, isPremium: true }).then(() => {
              render();
              const add = root.querySelector('[data-cmc="layer-add"]'); if (add) add.focus({ preventScroll: true });
            });
            return;
          } else if (!l) return;
          else if (act === 'layer-remove') { st.layers.splice(idx, 1); focusSel = '[data-cmc="layer-add"]'; }
          else if (act === 'layer-up' || act === 'layer-down') {
            const to = act === 'layer-up' ? idx - 1 : idx + 1;
            if (to < 0 || to >= st.layers.length) return;
            [st.layers[idx], st.layers[to]] = [st.layers[to], st.layers[idx]];
            const edge = to === 0 || to === st.layers.length - 1;
            focusSel = `.cmc-layer[data-idx="${to}"] [data-cmc="${edge ? (act === 'layer-up' ? 'layer-down' : 'layer-up') : act}"]`;
          } else return;
        }
        render();
        const again = focusSel && root.querySelector(focusSel);
        if (again && !again.disabled) again.focus({ preventScroll: true });
      });

      Promise.all([safeData('glazes'), safeData('clays'), safeData('studios')]).then(([glazes, clays, kilns]) => {
        const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
        lib = {
          glazes: glazes.filter(g => g.name).sort(byName),
          clays: clays.filter(c => c.name).sort(byName),
          kilns: kilns.filter(k => k.name).sort(byName),
        };
        // New Piece's starting kiln and default clay.
        applyKiln(Library.defaultKiln(lib.kilns));
        if (!PP.CONES.includes(st.cone)) st.cone = 'Cone 6';
        const def = Library.defaultClay(lib.clays);
        if (def && !st.clay) st.clay = def.name;
        render();
        const first = root.querySelector('[data-cmc="photo-library"]');
        if (first) first.focus({ preventScroll: true });
      });
      return h;
    },

    // ---------- Filters (CommunityFilterSheet) ----------
    filters() {
      const cur = CommunityView.S.filters;
      const st = {
        clayBody: cur.clayBody || '', coneTemp: cur.coneTemp || '', formingMethod: cur.formingMethod || '', firingType: cur.firingType || '',
        glazes: new Set(cur.glazeNames || []), color: cur.finalColor || null,
        claySearch: '', glazeSearch: '', showClay: false, showGlaze: false, showColor: false,
      };
      let knownClays = [];
      let knownGlazes = [];
      const hasAny = () => !!(st.clayBody || st.coneTemp || st.formingMethod || st.firingType || st.glazes.size || st.color);
      const chevron = (open) => `<span class="cm-chev ${open ? 'is-open' : ''}">${ic('chevronDown', 12)}</span>`;
      const check = `<span class="cm-check">${ic('check', 14)}</span>`;
      const lc = (s) => s.toLowerCase();

      const filteredClays = () => st.claySearch ? knownClays.filter(c => lc(c).includes(lc(st.claySearch))) : knownClays;
      const filteredGlazes = () => st.glazeSearch ? knownGlazes.filter(g => lc(g).includes(lc(st.glazeSearch))) : knownGlazes;

      const clayList = () => {
        const list = filteredClays();
        const q = st.claySearch.trim();
        return `
          <button type="button" class="cm-option" data-clay-any><span class="cm-muted">Any</span>${!st.clayBody ? check : ''}</button>
          ${list.map(c => `<button type="button" class="cm-option" data-clay="${esc(c)}"><span>${esc(c)}</span>${st.clayBody === c ? check : ''}</button>`).join('')}
          ${q && !list.some(c => lc(c) === lc(st.claySearch)) ? `<button type="button" class="cm-option cm-option-use" data-clay-use>${ic('plusCircle', 14)}<span>Use "${esc(st.claySearch)}"</span></button>` : ''}`;
      };
      const glazeList = () => {
        const list = filteredGlazes();
        const q = st.glazeSearch.trim();
        return `
          ${!st.glazes.size ? `<div class="cm-option is-static"><span class="cm-muted">Any</span>${check}</div>` : ''}
          ${list.map(g => `<button type="button" class="cm-option" data-glaze="${esc(g)}" aria-pressed="${st.glazes.has(g)}"><span>${esc(g)}</span>${st.glazes.has(g) ? check : ''}</button>`).join('')}
          ${q && !list.some(g => lc(g) === lc(st.glazeSearch)) ? `<button type="button" class="cm-option cm-option-use" data-glaze-use>${ic('plusCircle', 14)}<span>Use "${esc(st.glazeSearch)}"</span></button>` : ''}`;
      };

      const secClay = () => `
        <button type="button" class="cm-form-row cm-form-row-btn" data-toggle="clay" aria-expanded="${st.showClay}">
          <span>Clay Body</span><span class="cm-row-value ${st.clayBody ? 'is-set' : ''}">${esc(st.clayBody || 'Any')}${chevron(st.showClay)}</span>
        </button>
        ${st.showClay ? `<div class="cm-disclosure-body">
          <input type="text" class="form-input cm-input-sm" id="cmf-clay-search" placeholder="Search or type clay body..." aria-label="Search or type clay body" value="${esc(st.claySearch)}" autocomplete="off">
          <div class="cm-option-list" id="cmf-clay-list">${clayList()}</div>
        </div>` : ''}`;
      const secGlaze = () => `
        <button type="button" class="cm-form-row cm-form-row-btn" data-toggle="glaze" aria-expanded="${st.showGlaze}">
          <span>Glazes</span><span class="cm-row-value ${st.glazes.size ? 'is-set' : ''}">${st.glazes.size ? `${st.glazes.size} selected` : 'Any'}${chevron(st.showGlaze)}</span>
        </button>
        ${st.showGlaze ? `<div class="cm-disclosure-body">
          ${st.glazes.size ? `<div class="cm-chip-scroll cm-sel-chips">${[...st.glazes].sort().map(g => `<span class="cm-fchip cm-fchip-cobalt">${esc(g)}<button type="button" data-glaze-remove="${esc(g)}" aria-label="Remove ${esc(g)}">${ic('close', 10)}</button></span>`).join('')}</div>` : ''}
          <input type="text" class="form-input cm-input-sm" id="cmf-glaze-search" placeholder="Search glazes..." aria-label="Search glazes" value="${esc(st.glazeSearch)}" autocomplete="off">
          <div class="cm-option-list" id="cmf-glaze-list">${glazeList()}</div>
        </div>` : ''}`;
      const select = (id, label, key, options) => `
        <div class="cm-form-row">
          <label for="${id}">${esc(label)}</label>
          <select id="${id}" class="cm-select" data-key="${key}">
            <option value="">Any</option>
            ${options.map(o => `<option value="${esc(o)}" ${st[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
          </select>
        </div>`;
      const secColor = () => {
        const c = CommunityUI.colorFor(st.color);
        return `
          <button type="button" class="cm-form-row cm-form-row-btn" data-toggle="color" aria-expanded="${st.showColor}">
            <span>Final Color</span>
            <span class="cm-row-value ${c ? 'is-set' : ''}">${c ? `${CommunityUI.colorDot(c, 12)}${esc(c.name)}` : 'Any'}${chevron(st.showColor)}</span>
          </button>
          ${st.showColor ? `<div class="cm-disclosure-body">${CommunityUI.colorPickerHtml(st.color)}</div>` : ''}`;
      };
      const secReset = () => hasAny() ? `<div class="cm-form-group"><button type="button" class="cm-form-row cm-form-row-btn cm-destructive" data-reset>Reset All</button></div>` : '';

      const h = UI.sheet({
        title: 'Filter Posts',
        confirmLabel: 'Apply',
        size: 'large',
        body: `<div class="cm-form" id="cmf">
          <div class="cm-form-group">
            <div id="cmf-sec-clay"></div>
            <div id="cmf-sec-glaze"></div>
            ${select('cmf-cone', 'Cone Temp', 'coneTemp', PP.CONES)}
            ${select('cmf-method', 'Forming Method', 'formingMethod', PP.FORMING_METHODS)}
            ${select('cmf-firing', 'Firing Type', 'firingType', PP.FIRING_TYPES)}
          </div>
          <div class="cm-form-group"><div id="cmf-sec-color"></div></div>
          <div id="cmf-sec-reset"></div>
        </div>`,
        onConfirm: () => {
          const f = {};
          if (st.clayBody) f.clayBody = st.clayBody;
          if (st.coneTemp) f.coneTemp = st.coneTemp;
          if (st.formingMethod) f.formingMethod = st.formingMethod;
          if (st.firingType) f.firingType = st.firingType;
          if (st.glazes.size) f.glazeNames = [...st.glazes].sort();
          if (st.color) f.finalColor = st.color;
          CommunityView.S.filters = f;
          if (CommunityView._active) CommunityView.filtersChanged();
          return true;
        },
      });
      const root = h.el.querySelector('#cmf');
      const upd = (name) => {
        const map = { clay: secClay, glaze: secGlaze, color: secColor, reset: secReset };
        root.querySelector('#cmf-sec-' + name).innerHTML = map[name]();
      };
      const updAll = () => { ['clay', 'glaze', 'color', 'reset'].forEach(upd); };
      const focusSearch = (id) => { const i = root.querySelector(id); if (i) i.focus(); };
      updAll();

      Promise.all([safeData('projects'), safeData('collections'), safeData('glazes')]).then(([projects, collections, glazes]) => {
        knownClays = [...new Set([...projects, ...collections].map(r => r.clay_body || '').filter(Boolean))].sort();
        knownGlazes = [...new Set(glazes.map(g => g.name || '').filter(Boolean))].sort();
        const cl = root.querySelector('#cmf-clay-list'); if (cl) cl.innerHTML = clayList();
        const gl = root.querySelector('#cmf-glaze-list'); if (gl) gl.innerHTML = glazeList();
      });

      root.addEventListener('input', (e) => {
        if (e.target.id === 'cmf-clay-search') { st.claySearch = e.target.value; root.querySelector('#cmf-clay-list').innerHTML = clayList(); }
        if (e.target.id === 'cmf-glaze-search') { st.glazeSearch = e.target.value; root.querySelector('#cmf-glaze-list').innerHTML = glazeList(); }
      });
      root.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        if (e.target.id === 'cmf-clay-search') { e.preventDefault(); const b = root.querySelector('[data-clay-use]') || root.querySelector('[data-clay]'); if (b && st.claySearch.trim()) b.click(); }
        if (e.target.id === 'cmf-glaze-search') { e.preventDefault(); const b = root.querySelector('[data-glaze-use]'); if (b) b.click(); }
      });
      root.addEventListener('change', (e) => {
        const k = e.target.dataset && e.target.dataset.key;
        if (k) { st[k] = e.target.value; upd('reset'); }
      });
      root.addEventListener('click', (e) => {
        const t = e.target.closest('button');
        if (!t || !root.contains(t)) return;
        const d = t.dataset;
        if (d.toggle) {
          const key = { clay: 'showClay', glaze: 'showGlaze', color: 'showColor' }[d.toggle];
          st[key] = !st[key];
          upd(d.toggle);
          if (st[key] && d.toggle !== 'color') focusSearch(`#cmf-${d.toggle}-search`);
          const again = root.querySelector(`[data-toggle="${d.toggle}"]`);
          if (!st[key] && again) again.focus();
          return;
        }
        if ('clayAny' in d) { st.clayBody = ''; st.claySearch = ''; st.showClay = false; upd('clay'); upd('reset'); root.querySelector('[data-toggle="clay"]').focus(); return; }
        if (d.clay !== undefined) { st.clayBody = d.clay; st.claySearch = ''; st.showClay = false; upd('clay'); upd('reset'); root.querySelector('[data-toggle="clay"]').focus(); return; }
        if ('clayUse' in d) { st.clayBody = st.claySearch.trim(); st.claySearch = ''; st.showClay = false; upd('clay'); upd('reset'); root.querySelector('[data-toggle="clay"]').focus(); return; }
        if (d.glaze !== undefined) {
          if (st.glazes.has(d.glaze)) st.glazes.delete(d.glaze); else st.glazes.add(d.glaze);
          const search = st.glazeSearch;
          upd('glaze'); upd('reset');
          const s = root.querySelector('#cmf-glaze-search'); if (s) s.value = search;
          const again = root.querySelector(`[data-glaze="${CSS.escape(d.glaze)}"]`); if (again) again.focus();
          return;
        }
        if (d.glazeRemove !== undefined) { st.glazes.delete(d.glazeRemove); upd('glaze'); upd('reset'); focusSearch('#cmf-glaze-search'); return; }
        if ('glazeUse' in d) { st.glazes.add(st.glazeSearch.trim()); st.glazeSearch = ''; upd('glaze'); upd('reset'); focusSearch('#cmf-glaze-search'); return; }
        if (d.color !== undefined) {
          st.color = st.color === d.color ? null : d.color;
          upd('color'); upd('reset');
          const again = root.querySelector(`[data-color="${CSS.escape(d.color)}"]`); if (again) again.focus();
          return;
        }
        if ('reset' in d) {
          Object.assign(st, { clayBody: '', coneTemp: '', formingMethod: '', firingType: '', color: null, claySearch: '', glazeSearch: '', showClay: false, showGlaze: false });
          st.glazes = new Set();
          root.querySelectorAll('select[data-key]').forEach(s => { s.value = ''; });
          updAll();
        }
      });
    },

    // ---------- Picker (CommunityProjectPickerSheet) ----------
    picker() {
      const h = UI.sheet({
        title: 'Share to Community',
        size: 'large',
        body: `<div class="cm-picker">
          <div class="cm-search cm-search-sheet">${ic('search', 16)}<input type="text" id="cmp-search" placeholder="Search..." aria-label="Search projects and collections" autocomplete="off"></div>
          <div id="cmp-list">${CommunityUI.spinner()}</div>
        </div>`,
      });
      const listEl = h.el.querySelector('#cmp-list');
      const search = h.el.querySelector('#cmp-search');
      let items = [];

      const row = (it) => {
        const r = it.rec;
        const meta = [r.clay_body, r.form].filter(Boolean).map(esc).join(' &middot; ');
        const thumb = it.thumb
          ? Images.tag(it.thumb.kind, it.thumb.id, it.thumb.path, { cls: 'cm-thumb-img' })
          : '';
        const countLabel = it.kind === 'project'
          ? `${it.count} photo${it.count === 1 ? '' : 's'}`
          : `${it.count} piece${it.count === 1 ? '' : 's'}`;
        return `<button type="button" class="cm-pick-row" data-kind="${it.kind}" data-id="${esc(r.id)}">
          <span class="cm-thumb cm-thumb-50"><span class="pp-img-fallback">${ic(it.kind === 'project' ? 'photo' : 'stack', 18)}</span>${thumb}</span>
          <span class="cm-pick-text">
            <span class="cm-pick-name"><span class="cm-pick-title">${esc(r.name || 'Untitled')}</span>${it.kind === 'collection' ? '<span class="cm-pill-cobalt">Collection</span>' : ''}</span>
            ${meta ? `<span class="cm-pick-meta">${meta}</span>` : ''}
            <span class="cm-pick-count">${countLabel}</span>
          </span>
          <span class="cm-pick-chev">${ic('chevronRight', 14)}</span>
        </button>`;
      };

      const render = () => {
        const q = search.value.trim().toLowerCase();
        const list = q ? items.filter(it => (it.rec.name || '').toLowerCase().includes(q)) : items;
        if (!list.length) {
          listEl.innerHTML = CommunityUI.emptyState({
            icon: 'grid', title: 'No Projects', text: 'Create a project or collection first, then share it here.',
            action: `<button type="button" class="cm-btn-pill" id="cmp-new">${ic('plus', 14)}<span>Create a Project</span></button>`,
          });
          listEl.querySelector('#cmp-new').onclick = () => { h.close(); Router.navigate('#new-project'); };
          return;
        }
        listEl.innerHTML = `<div class="cm-pick-list">${list.map(row).join('')}</div>`;
        Images.hydrate(listEl);
      };

      listEl.onclick = (e) => {
        const b = e.target.closest('.cm-pick-row');
        if (!b) return;
        h.close();
        if (b.dataset.kind === 'project') this.shareProject(b.dataset.id);
        else this.shareCollection(b.dataset.id);
      };
      search.oninput = render;

      Promise.all([safeData('projects'), safeData('collections'), safeData('photos'), safeData('collection_items')]).then(([projects, collections, photos, colItems]) => {
        const photosBy = {};
        for (const ph of photos.slice().sort(byCaptured)) {
          const k = ph.project_id || ph.collection_id;
          if (k) (photosBy[k] = photosBy[k] || []).push(ph);
        }
        const itemsBy = {};
        for (const it of colItems) if (it.collection_id) (itemsBy[it.collection_id] = itemsBy[it.collection_id] || []).push(it);
        const phThumb = (ph) => ph ? { kind: 'photo', id: ph.id, path: ph.thumbnail_path || ph.image_path } : null;
        items = [
          ...projects.map(p => ({ kind: 'project', rec: p, count: (photosBy[p.id] || []).length, thumb: phThumb((photosBy[p.id] || [])[0]) })),
          ...collections.map(c => ({ kind: 'collection', rec: c, count: (itemsBy[c.id] || []).length, thumb: phThumb((photosBy[c.id] || [])[0]) })),
        ].sort((a, b) => new Date(b.rec.created_at || 0) - new Date(a.rec.created_at || 0));
        render();
      });
    },

    // ---------- shared share-sheet pieces ----------
    _sec(title, inner, extra = '') {
      return `<section class="cms-sec"><div class="cms-sec-head"><span class="cms-label">${title}</span>${extra}</div>${inner}</section>`;
    },
    _privacy() {
      return `<div class="cms-callout cms-callout-sage">
        <span class="cms-callout-icon" style="color:var(--sage)">${ic('lockShield', 22)}</span>
        <span><strong>Your privacy is protected</strong><span class="cms-callout-sub">Only the info below will be visible. Your account and local data stay private.</span></span>
      </div>`;
    },
    _required(msgs) {
      if (!msgs.length) return '';
      return `<div class="cms-callout cms-callout-terracotta" role="note">${msgs.map(m => `<div class="cms-line"><span style="color:var(--terracotta)">${ic('exclaimCircle', 16)}</span><span>${esc(m)}</span></div>`).join('')}</div>`;
    },
    _tips(msgs) {
      if (!msgs.length) return '';
      return `<div class="cms-callout cms-callout-cobalt">${msgs.map(m => `<div class="cms-line cms-muted"><span class="cms-bulb">${ic('bulb', 16)}</span><span>${esc(m)}</span></div>`).join('')}</div>`;
    },
    _displayName(v) {
      return this._sec('DISPLAY NAME', `<input type="text" class="form-input" id="cms-name" placeholder="Optional &mdash; defaults to &quot;A potter&quot;" aria-label="Display name" value="${esc(v)}" maxlength="60">`);
    },
    _finalColor(color, open, prompt) {
      const c = CommunityUI.colorFor(color);
      return `<section class="cms-sec">
        <button type="button" class="cms-color-toggle" data-cms="color-toggle" aria-expanded="${open}">
          <span class="cms-label">FINAL COLOR<span class="cms-req" aria-label="required">*</span></span>
          <span class="cm-spacer"></span>
          ${c ? `<span class="cms-color-val">${CommunityUI.colorDot(c, 12)}${esc(c.name)}</span>` : '<span class="cms-muted">Select</span>'}
          <span class="cm-chev ${open ? 'is-open' : ''}">${ic('chevronDown', 12)}</span>
        </button>
        ${open ? `<div class="cms-muted cms-small">${esc(prompt)}</div>${CommunityUI.colorPickerHtml(color)}` : ''}
      </section>`;
    },
    _photos(sources, selected, emptyText) {
      const inner = !sources.length
        ? `<div class="cms-muted cms-empty-line">${esc(emptyText)}</div>`
        : `<div class="cm-chip-scroll cms-photos">${sources.map((s, i) => {
          const on = selected.includes(i);
          return `<button type="button" class="cms-photo ${on ? 'is-selected' : ''}" data-cms="photo" data-idx="${i}" aria-pressed="${on}" aria-label="Photo ${i + 1}">
            <span class="pp-img-fallback">${ic('photo', 18)}</span>
            ${Images.tag(s.kind, s.id, s.thumbPath || s.imagePath, { cls: 'cm-thumb-img' })}
            <span class="cms-photo-check">${ic(on ? 'checkCircleFill' : 'circle', 20)}</span>
          </button>`;
        }).join('')}</div>`;
      return this._sec('PHOTOS', inner, `<span class="cms-muted cms-small" id="cms-photo-count">${selected.length}/4 selected</span>`);
    },
    _caption(v) {
      return this._sec('CAPTION', `<textarea class="form-input cms-caption" id="cms-caption" rows="3" placeholder="Tell others about this piece..." aria-label="Caption">${esc(v)}</textarea>`);
    },
    _visibility(vis) {
      return this._sec('POST TO', `
        <div class="cms-opts" role="radiogroup" aria-label="Post to">${VISIBILITIES.map(v => `
          <button type="button" class="cms-opt ${v.value === 'global_no_studio' ? 'is-grow' : ''} ${vis === v.value ? 'is-selected' : ''}" role="radio" aria-checked="${vis === v.value}" data-cms="vis" data-v="${v.value}">${ic(v.icon, 14)}<span>${v.label}</span></button>`).join('')}
        </div>
        <div class="cms-muted cms-small">${esc(visInfo(vis).description)}</div>`);
    },
    _studios(studioName) {
      return this._sec('SHARE TO STUDIO', `<div class="cms-opts cms-wrap" role="radiogroup" aria-label="Share to studio">${Identity.joinedStudios.map(s => `
        <button type="button" class="cms-opt ${studioName === s.name ? 'is-selected' : ''}" role="radio" aria-checked="${studioName === s.name}" data-cms="studio" data-name="${esc(s.name)}">${ic('house', 13)}<span>${esc(s.name)}</span></button>`).join('')}
      </div>`);
    },
    _preview({ title, displayName, caption, color, chips, glazes }) {
      const c = CommunityUI.colorFor(color);
      const chipHtml = [
        c ? `<span class="cm-chip cm-chip-mini">${CommunityUI.colorDot(c, 9)}${esc(c.name)}</span>` : '',
        ...chips.filter(Boolean).map(t => `<span class="cm-chip cm-chip-mini">${esc(t)}</span>`),
      ].join('');
      return this._sec('PREVIEW', `
        <div class="card cms-preview" id="cms-preview-card">
          <div class="cms-prev-author"><span class="cms-prev-avatar">${ic('personCircle', 22)}</span><strong>${esc(displayName.trim() || 'A potter')}</strong></div>
          <div class="cms-prev-title">${esc(title)}</div>
          ${caption ? `<div class="cms-prev-caption">${esc(caption)}</div>` : ''}
          ${chipHtml ? `<div class="cm-chip-scroll">${chipHtml}</div>` : ''}
          ${glazes.length ? `<div class="cms-prev-glazes">${glazes.map(g => `<div class="cms-prev-glaze"><span style="color:var(--cobalt)">${ic('brush', 11)}</span><span>${esc(g.name)}</span>${g.brand ? `<span class="cms-muted">(${esc(g.brand)})</span>` : ''}</div>`).join('')}</div>` : ''}
        </div>`);
    },

    async _photoBlob(src) {
      const path = src.imagePath || src.thumbPath;
      if (path) return Images.fromUrl(Images.publicUrl(path), 1200, 0.7);
      const blob = (await DB.getBlob(`${src.kind}:${src.id}:full`)) || (await DB.getBlob(`${src.kind}:${src.id}:thumb`));
      if (!blob) throw new Error('A selected photo is not available in this browser.');
      const url = URL.createObjectURL(blob);
      try {
        const img = await Images.loadImage(url);
        return await Images.toJpeg(img, 1600, 0.75);
      } finally {
        URL.revokeObjectURL(url);
      }
    },

    _glazeInfo(apps, glazeMap) {
      return apps.map(a => {
        const g = glazeMap[a.glaze_id] || {};
        return {
          sequence: Number(a.sequence) || 0, name: g.name || '', brand: g.brand || '',
          location: a.glaze_location || '', method: a.method || '', coats: Number(a.coats) || 0,
          dipTimeSeconds: Number(a.dip_time_seconds) || 0, notes: a.notes || '', result: a.result || '',
        };
      });
    },

    // Opens the share sheet shell; build(h, root) fills it once data is loaded.
    _shareShell(onConfirm) {
      return UI.sheet({
        title: 'Share to Community',
        confirmLabel: 'Share',
        size: 'large',
        body: `<div class="cms" id="cms-root">${CommunityUI.spinner()}</div>`,
        onMount: (el, h) => h.setConfirmEnabled(false),
        onConfirm,
      });
    },

    _startUpload(chosen, payload, displayName, afterSaveHook) {
      const name = (displayName || '').trim();
      CommunityUpload.start(async () => {
        if (afterSaveHook) { try { await afterSaveHook(); } catch (e) { console.warn('[Community] could not save final color', e); } }
        const photos = [];
        for (const s of chosen) photos.push(await this._photoBlob(s));
        if (name && name !== Identity.displayName) await CommunityAPI.upsertProfile(name);
        await CommunityAPI.createPost({ ...payload, photos });
      }, () => CommunityFreeMonth.afterPhotoPost());
    },

    // ---------- ShareToCommunitySheet ----------
    shareProject(projectId) {
      let ctx = null;
      const st = {
        caption: '', displayName: Identity.displayName, selected: [], visibility: 'global',
        studioName: (Identity.primaryStudio || {}).name || '', color: null, showColor: false,
      };
      const canShare = () => ctx && !ctx.missingClay && !ctx.missingGlaze && st.selected.length > 0 && !!st.color;

      const h = this._shareShell(() => {
        if (!canShare()) return false;
        const p = ctx.project;
        const chosen = st.selected.slice().sort((a, b) => a - b).map(i => ctx.sources[i]).filter(Boolean);
        const payload = {
          caption: st.caption, projectName: p.name || '', form: p.form || '', clayBody: p.clay_body || '',
          formingMethod: p.forming_method || '', coneTemp: p.cone_temp || '',
          studioName: includesStudio(st.visibility) ? st.studioName : '', firingType: '',
          glazeInfo: this._glazeInfo(ctx.apps, ctx.glazeMap), visibility: st.visibility, finalColor: st.color || '',
        };
        const color = st.color;
        const saveColor = color && p.final_color !== color
          ? () => App.saveData('projects', { ...p, final_color: color })
          : null;
        this._startUpload(chosen, payload, st.displayName, saveColor);
        return true;
      });
      const root = h.el.querySelector('#cms-root');

      const updPreview = () => {
        const p = ctx.project;
        const prev = root.querySelector('#cms-preview-slot');
        if (prev) prev.innerHTML = this._preview({
          title: p.name || '', displayName: st.displayName, caption: st.caption, color: st.color,
          chips: [p.clay_body, p.form, p.cone_temp, p.forming_method],
          glazes: ctx.apps.map(a => ctx.glazeMap[a.glaze_id]).filter(g => g && g.name),
        });
      };
      const render = () => {
        const p = ctx.project;
        const req = [];
        if (ctx.missingClay) req.push('Add a clay body to your project before sharing');
        if (ctx.missingGlaze) req.push('Add at least one glaze application to share');
        const tips = [];
        if (!(p.cone_temp || '').trim()) tips.push('Tip: Adding a cone temperature helps others find your work');
        if (!ctx.photos.some(ph => ph.category === 'Glazed' || ph.category === 'Finished')) tips.push('Tip: A photo of the final glazed result helps others see how this turned out');
        root.innerHTML = `
          ${this._privacy()}
          ${this._required(req)}
          ${this._tips(tips)}
          ${!Identity.displayName ? this._displayName(st.displayName) : ''}
          ${this._finalColor(st.color, st.showColor, 'What color is the finished piece?')}
          ${this._photos(ctx.sources, st.selected, 'No photos on this project yet.')}
          ${this._caption(st.caption)}
          ${this._visibility(st.visibility)}
          ${includesStudio(st.visibility) && Identity.joinedStudios.length > 1 ? this._studios(st.studioName) : ''}
          <div id="cms-preview-slot"></div>`;
        updPreview();
        Images.hydrate(root);
        h.setConfirmEnabled(canShare());
      };
      this._bindShareEvents(root, st, { render, updPreview, h, canShare, onMode: null });

      (async () => {
        const [projects, photos, apps, glazes] = await Promise.all([safeData('projects'), safeData('photos'), safeData('glaze_applications'), safeData('glazes')]);
        const project = projects.find(p => p.id === projectId);
        if (!project) { root.innerHTML = CommunityUI.emptyState({ title: 'Project not found' }); return; }
        const myPhotos = photos.filter(ph => ph.project_id === projectId).sort(byCaptured);
        const myApps = apps.filter(a => a.project_id === projectId).sort(bySeq);
        ctx = {
          project,
          photos: myPhotos,
          sources: myPhotos.map(ph => ({ kind: 'photo', id: ph.id, imagePath: ph.image_path, thumbPath: ph.thumbnail_path })),
          apps: myApps,
          glazeMap: Object.fromEntries(glazes.map(g => [g.id, g])),
          missingClay: !(project.clay_body || '').trim(),
          missingGlaze: myApps.length === 0,
        };
        const pc = CommunityUI.colorFor(project.final_color);
        st.color = pc ? pc.name : null;
        render();
      })().catch((e) => { root.innerHTML = CommunityUI.emptyState({ title: 'Something went wrong', text: e.message }); });
    },

    // Shared delegated handlers for both share sheets.
    _bindShareEvents(root, st, { render, updPreview, h, canShare, getSources }) {
      root.addEventListener('input', (e) => {
        if (e.target.id === 'cms-caption') { st.caption = e.target.value; updPreview(); }
        if (e.target.id === 'cms-name') { st.displayName = e.target.value; updPreview(); }
      });
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cms], [data-color]');
        if (!b || !root.contains(b)) return;
        if (b.dataset.color !== undefined) {
          st.color = st.color === b.dataset.color ? null : b.dataset.color;
          render();
          const again = root.querySelector(`[data-color="${CSS.escape(b.dataset.color)}"]`); if (again) again.focus();
          return;
        }
        const act = b.dataset.cms;
        if (act === 'photo') {
          const i = Number(b.dataset.idx);
          const at = st.selected.indexOf(i);
          if (at >= 0) st.selected.splice(at, 1);
          else if (st.selected.length < 4) st.selected.push(i);
          else return;
          const on = st.selected.includes(i);
          b.classList.toggle('is-selected', on);
          b.setAttribute('aria-pressed', String(on));
          b.querySelector('.cms-photo-check').innerHTML = ic(on ? 'checkCircleFill' : 'circle', 20);
          const cnt = root.querySelector('#cms-photo-count'); if (cnt) cnt.textContent = `${st.selected.length}/4 selected`;
          h.setConfirmEnabled(canShare());
          return;
        }
        if (act === 'color-toggle') st.showColor = !st.showColor;
        else if (act === 'vis') st.visibility = b.dataset.v;
        else if (act === 'studio') st.studioName = b.dataset.name;
        else if (act === 'mode') { if (st.mode === b.dataset.mode) return; st.mode = b.dataset.mode; st.selected = []; if (st.mode === 'collection') st.itemIndex = null; }
        else if (act === 'item') { const idx = Number(b.dataset.idx); if (st.itemIndex === idx) return; st.itemIndex = idx; st.selected = []; }
        else return;
        render();
        const sel = act === 'color-toggle' ? '[data-cms="color-toggle"]'
          : act === 'vis' ? `[data-cms="vis"][data-v="${b.dataset.v}"]`
            : act === 'studio' ? `[data-cms="studio"][data-name="${CSS.escape(b.dataset.name)}"]`
              : act === 'mode' ? `[data-cms="mode"][data-mode="${b.dataset.mode}"]`
                : `[data-cms="item"][data-idx="${b.dataset.idx}"]`;
        const again = root.querySelector(sel); if (again) again.focus({ preventScroll: true });
      });
    },

    // ---------- ShareCollectionToCommunitySheet ----------
    shareCollection(collectionId) {
      let ctx = null;
      const st = {
        caption: '', displayName: Identity.displayName, selected: [], visibility: 'global',
        studioName: (Identity.primaryStudio || {}).name || '', color: null, showColor: false,
        mode: 'collection', itemIndex: null,
      };

      const selItem = () => (st.mode === 'individual' && st.itemIndex !== null) ? ctx.items.find(i => (i.item_index ?? 0) === st.itemIndex) || null : null;
      const itemSrc = (it) => ({ kind: 'item', id: it.id, imagePath: it.image_path, thumbPath: it.thumbnail_path });
      const sources = () => {
        const colPhotos = ctx.photos.map(ph => ({ kind: 'photo', id: ph.id, imagePath: ph.image_path, thumbPath: ph.thumbnail_path }));
        const item = selItem();
        if (st.mode === 'collection' || st.itemIndex === null) return colPhotos.concat(ctx.items.filter(i => i._hasImg).map(itemSrc));
        if (!item) return [];
        return (item._hasImg ? [itemSrc(item)] : []).concat(colPhotos);
      };
      const effClay = () => { const it = selItem(); return it ? (it.clay_body || ctx.collection.clay_body || '') : (ctx.collection.clay_body || ''); };
      const effMethod = () => { const it = selItem(); return it ? (it.forming_method || ctx.collection.forming_method || '') : (ctx.collection.forming_method || ''); };
      const effApps = () => {
        const it = selItem();
        if (it) { const own = ctx.itemApps(it); return own.length ? own : ctx.colApps; }
        if (ctx.colApps.length) return ctx.colApps;
        const first = ctx.items.find(i => ctx.itemApps(i).length);
        return first ? ctx.itemApps(first) : [];
      };
      const missingClay = () => !effClay().trim();
      const missingGlaze = () => effApps().length === 0;
      const canShare = () => ctx && !missingClay() && !missingGlaze() && st.selected.length > 0 && !!st.color;

      const h = this._shareShell(() => {
        if (!canShare()) return false;
        const c = ctx.collection;
        const src = sources();
        const chosen = st.selected.slice().sort((a, b) => a - b).map(i => src[i]).filter(Boolean);
        const payload = {
          caption: st.caption, projectName: c.name || '', form: c.form || '', clayBody: effClay(),
          formingMethod: effMethod(), coneTemp: c.cone_temp || '',
          studioName: includesStudio(st.visibility) ? st.studioName : '', firingType: '',
          glazeInfo: this._glazeInfo(effApps(), ctx.glazeMap), visibility: st.visibility, finalColor: st.color || '',
        };
        this._startUpload(chosen, payload, st.displayName, null);
        return true;
      });
      const root = h.el.querySelector('#cms-root');

      const updPreview = () => {
        const c = ctx.collection;
        const prev = root.querySelector('#cms-preview-slot');
        if (prev) prev.innerHTML = this._preview({
          title: c.name || '', displayName: st.displayName, caption: st.caption, color: st.color,
          chips: [effClay(), c.form, c.cone_temp, effMethod()],
          glazes: effApps().map(a => ctx.glazeMap[a.glaze_id]).filter(g => g && g.name),
        });
      };
      const modeSection = () => this._sec('SHARE AS', `
        <div class="cms-opts" role="radiogroup" aria-label="Share as">
          ${[['collection', 'Whole Collection', 'stack'], ['individual', 'Individual Piece', 'cup']].map(([v, l, i]) => `
            <button type="button" class="cms-opt is-grow ${st.mode === v ? 'is-selected' : ''}" role="radio" aria-checked="${st.mode === v}" data-cms="mode" data-mode="${v}">${ic(i, 14)}<span>${l}</span></button>`).join('')}
        </div>
        <div class="cms-muted cms-small">${st.mode === 'collection' ? 'Share the entire collection as one post — all pieces use the same clay and glazes.' : 'Pick one piece from the collection to share.'}</div>`);
      const itemSection = () => this._sec('SELECT PIECE', `
        <div class="cm-chip-scroll cms-items">${ctx.items.map(it => {
          const idx = it.item_index ?? 0;
          const on = st.itemIndex === idx;
          return `<button type="button" class="cms-item ${on ? 'is-selected' : ''}" data-cms="item" data-idx="${idx}" aria-pressed="${on}" aria-label="Piece ${idx + 1}">
            <span class="cm-thumb cm-thumb-64"><span class="pp-img-fallback">${ic('cup', 18)}</span>${(it.thumbnail_path || it.image_path || it._hasImg) ? Images.tag('item', it.id, it.thumbnail_path || it.image_path, { cls: 'cm-thumb-img' }) : ''}</span>
            <span class="cms-item-num">#${idx + 1}</span>
          </button>`;
        }).join('')}</div>`);

      const render = () => {
        const req = [];
        if (missingClay()) req.push('Add a clay body to your collection before sharing');
        if (missingGlaze()) req.push('Add at least one glaze application to share');
        root.innerHTML = `
          ${this._privacy()}
          ${ctx.uniform && ctx.items.length > 1 ? modeSection() : ''}
          ${st.mode === 'individual' ? itemSection() : ''}
          ${this._required(req)}
          ${!Identity.displayName ? this._displayName(st.displayName) : ''}
          ${this._photos(sources(), st.selected, 'No photos available for this selection.')}
          ${this._caption(st.caption)}
          ${this._finalColor(st.color, st.showColor, 'What color is the finished piece after glazing and firing?')}
          ${this._visibility(st.visibility)}
          ${includesStudio(st.visibility) && Identity.joinedStudios.length > 1 ? this._studios(st.studioName) : ''}
          <div id="cms-preview-slot"></div>`;
        updPreview();
        Images.hydrate(root);
        h.setConfirmEnabled(canShare());
      };
      this._bindShareEvents(root, st, { render, updPreview, h, canShare });

      (async () => {
        const [collections, photos, colItems, apps, glazes] = await Promise.all([
          safeData('collections'), safeData('photos'), safeData('collection_items'), safeData('glaze_applications'), safeData('glazes'),
        ]);
        const collection = collections.find(c => c.id === collectionId);
        if (!collection) { root.innerHTML = CommunityUI.emptyState({ title: 'Collection not found' }); return; }
        const items = colItems.filter(i => i.collection_id === collectionId).sort((a, b) => (a.item_index ?? 0) - (b.item_index ?? 0));
        for (const it of items) {
          it._hasImg = !!(it.image_path || it.thumbnail_path);
          if (!it._hasImg) it._hasImg = !!((await DB.getBlob(`item:${it.id}:full`)) || (await DB.getBlob(`item:${it.id}:thumb`)));
        }
        const itemIds = new Set(items.map(i => i.id));
        const colApps = apps.filter(a => a.collection_id === collectionId && !a.collection_item_id).sort(bySeq);
        const appsByItem = {};
        for (const a of apps) if (a.collection_item_id && itemIds.has(a.collection_item_id)) (appsByItem[a.collection_item_id] = appsByItem[a.collection_item_id] || []).push(a);
        Object.values(appsByItem).forEach(l => l.sort(bySeq));
        const glazeMap = Object.fromEntries(glazes.map(g => [g.id, g]));
        const itemApps = (it) => appsByItem[it.id] || [];

        // isUniformCollection
        const names = (list) => new Set(list.map(a => (glazeMap[a.glaze_id] || {}).name).filter(Boolean));
        const same = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
        const baseClay = collection.clay_body || '';
        const baseNames = names(colApps);
        const uniform = items.every(it => {
          const clay = (it.clay_body === null || it.clay_body === undefined) ? baseClay : it.clay_body;
          if (clay !== baseClay) return false;
          const n = itemApps(it).length ? names(itemApps(it)) : baseNames;
          return same(n, baseNames);
        });

        ctx = {
          collection, items, colApps, itemApps, glazeMap, uniform,
          photos: photos.filter(ph => ph.collection_id === collectionId).sort(byCaptured),
        };
        render();
      })().catch((e) => { root.innerHTML = CommunityUI.emptyState({ title: 'Something went wrong', text: e.message }); });
    },

    // ---------- ManageAccountSheet ----------
    manageAccount() {
      const prefs = [
        ['notif_likes', 'Likes', 'heartFill', 'terracotta'],
        ['notif_comments', 'Comments', 'commentFill', 'cobalt'],
        ['notif_replies', 'Replies', 'replyFill', 'cobalt'],
        ['notif_studio_posts', 'Studio Posts', 'houseFill', 'sage'],
        ['notif_followers', 'New Followers', 'personPlus', 'cobalt'],
      ];
      const read = (k) => { try { const v = localStorage.getItem(k); return v === null ? true : v === 'true'; } catch { return true; } };
      const write = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ignore */ } };
      const h = UI.sheet({
        title: 'Manage Account',
        confirmLabel: 'Done',
        body: `<div class="cm-form cm-manage">
          ${formHeader('Push Notifications')}
          <div class="cm-form-group">${prefs.map(([k, label, icon, color]) => `
            <div class="cm-form-row">
              <label class="cm-row-label" for="cm-${k}"><span class="cm-row-icon" style="color:var(--${color})">${ic(icon, 16)}</span>${label}</label>
              ${UI.toggle('cm-' + k, read(k))}
            </div>`).join('')}
          </div>
          ${formFooter('Get notified when someone interacts with your posts or follows you.')}
          <div class="cm-form-footer cm-form-note">${ic('info', 13)}<span>Push notifications are delivered to the Pottery Pal iPhone app. These settings stay in sync with it.</span></div>
          ${formHeader('Account')}
          <div class="cm-form-group">
            <button type="button" class="cm-form-row cm-form-row-btn cm-destructive cm-row-start" id="cm-delete-account">${ic('trash', 16)}<span>Delete Community Account</span></button>
          </div>
          ${formFooter('This removes all your community posts, comments, likes, follows, and profile. Your local pottery data is not affected.')}
          <div class="cm-deleting" id="cm-deleting" hidden><div class="cm-deleting-box"><div class="spinner"></div><span>Deleting account...</span></div></div>
        </div>`,
        onMount: (el) => {
          const cancel = el.querySelector('.sheet-cancel');
          if (cancel) { cancel.style.visibility = 'hidden'; cancel.setAttribute('aria-hidden', 'true'); cancel.tabIndex = -1; }
          const sync = () => CommunityAPI.updateNotificationPreferences({
            likes: read('notif_likes'), comments: read('notif_comments'), studioPosts: read('notif_studio_posts'),
            followers: read('notif_followers'), replies: read('notif_replies'),
          });
          prefs.forEach(([k]) => {
            const input = el.querySelector('#cm-' + k);
            input.onchange = () => { write(k, input.checked); sync(); };
          });
          el.querySelector('#cm-delete-account').onclick = () => UI.alert({
            title: 'Delete Community Account?',
            message: 'This will permanently delete all your community data. This cannot be undone.',
            buttons: [
              {
                label: 'Delete Everything', role: 'destructive', onClick: async () => {
                  el.querySelector('#cm-deleting').hidden = false;
                  try { await CommunityAPI.deleteAccount(); } catch (e) { console.error('[Community] delete account failed', e); }
                  CommunityView.S.feed.key = null;
                  CommunityView.S.feed.posts = [];
                  CommunityView.S.explore.posts = [];
                  CommunityView.S.explore.lastLoad = 0;
                  CommunityUI.postCache.clear();
                  h.close();
                  if (location.hash === '#community') CommunityView.render();
                  else Router.navigate('#community');
                },
              },
              { label: 'Cancel', role: 'cancel' },
            ],
          });
        },
      });
    },
  };

  // Hook for project / collection detail pages.
  const CommunityShare = {
    openForProject(projectId) { CommunityUI.ensureOptIn(() => CommunitySheets.shareProject(projectId)); },
    openForCollection(collectionId) { CommunityUI.ensureOptIn(() => CommunitySheets.shareCollection(collectionId)); },
  };

  // =====================================================================
  // Free month of Pro for 3 photo posts (§17.2)
  // =====================================================================
  // iOS grants the month client-side; the web only keeps a per-account count so it can show
  // progress, and tells the user the month applies in the app. Text posts don't count.
  const CommunityFreeMonth = {
    THRESHOLD: 3,
    key: () => `pp_free_month_posts:${Auth.userId()}`,

    read() {
      try { return { count: 0, earned: false, ...JSON.parse(localStorage.getItem(this.key()) || '{}') }; } catch { return { count: 0, earned: false }; }
    },

    write(v) {
      try { localStorage.setItem(this.key(), JSON.stringify(v)); } catch { /* private mode */ }
    },

    afterPhotoPost() {
      if (!Auth.isLoggedIn() || App.premium) return;
      const v = this.read();
      if (v.earned) return;
      v.count += 1;
      if (v.count >= this.THRESHOLD) {
        v.earned = true;
        this.write(v);
        UI.alert({
          title: 'You earned a free month of Pro',
          message: `Thanks for sharing ${this.THRESHOLD} posts with the community! Your free month applies in the Pottery Pal app on your phone.`,
        });
        return;
      }
      this.write(v);
      this.progress(v.count);
    },

    progress(count) {
      const remaining = this.THRESHOLD - count;
      if (window.Track) Track.event('community_free_month_progress_shown', { post_count: count, remaining });
      const title = `Post ${remaining} more to unlock a free month of Pro`;
      const dots = Array.from({ length: this.THRESHOLD }, (_, i) => `<span class="cmf-dot ${i < count ? 'is-on' : ''}"></span>`).join('');
      const act = (action) => { if (window.Track) Track.event('community_free_month_progress_action', { action }); };
      UI.sheet({
        title: '',
        body: `<div class="cm-onb-step cmf">
          <div class="cm-hero-icon" style="color:var(--terracotta)">${ic('sparkle', 52)}</div>
          <h2 class="cm-onb-title">${esc(title)}</h2>
          <div class="cmf-dots" role="img" aria-label="${count} of ${this.THRESHOLD} posts">${dots}</div>
          <p class="cm-hero-text">Share ${this.THRESHOLD} photo posts with the community and get a month of Pottery Pal Pro free.</p>
          <div class="cmf-btns">
            <button type="button" class="cm-btn-primary" id="cmf-another">Create Another Post</button>
            <button type="button" class="cm-btn-text" id="cmf-later">Later</button>
          </div>
        </div>`,
        onMount: (el, h) => {
          el.setAttribute('aria-label', title);
          const cancel = el.querySelector('.sheet-cancel');
          if (cancel) { cancel.style.visibility = 'hidden'; cancel.setAttribute('aria-hidden', 'true'); cancel.tabIndex = -1; }
          el.querySelector('#cmf-another').onclick = () => { act('create_another'); h.close(); CommunitySheets.openCreatePost('free_month_prompt'); };
          el.querySelector('#cmf-later').onclick = () => { act('later'); h.close(); };
          setTimeout(() => el.querySelector('#cmf-another').focus(), 30);
        },
        onCancel: () => act('later'),
      });
    },
  };

  window.CommunityUI = CommunityUI;
  window.CommunityFreeMonth = CommunityFreeMonth;
  window.CommunityUpload = CommunityUpload;
  window.CommunitySheets = CommunitySheets;
  window.CommunityView = CommunityView;
  window.CommunityShare = CommunityShare;
})();
