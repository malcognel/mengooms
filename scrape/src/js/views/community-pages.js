// Community detail pages — web port of CommunityPostDetailView, CommunityProfileView, EditProfileSheet,
// FollowListView, ActivityView and FullScreenImageViewer.
(function () {
  const esc = (s) => UI.escape(s);
  const ic = (n, s) => CommunityUI.ic(n, s);
  const toNum = (v) => Number(v) || 0;

  const header = (title, right = '') => `
    <div class="detail-header cm-page-header">
      <button type="button" class="btn-back" data-back>${ic('chevronLeft', 18)}<span>Back</span></button>
      <div class="cm-page-title">${esc(title)}</div>
      <div class="cm-page-actions">${right}</div>
    </div>`;

  const bindBack = (el, fallback = '#community') => {
    const b = el.querySelector('[data-back]');
    if (b) b.onclick = () => CommunityUI.back(fallback);
  };

  // ---------------------------------------------------------------------
  // Full-screen image viewer
  // ---------------------------------------------------------------------
  const Viewer = {
    open(urls, start = 0) {
      let idx = start;
      let zoom = false;
      const wrap = document.createElement('div');
      wrap.className = 'cm-viewer';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', 'Photo viewer');
      const render = () => {
        wrap.innerHTML = `
          <button type="button" class="cm-viewer-close" aria-label="Close">${ic('close', 18)}</button>
          ${urls.length > 1 ? `<div class="cm-viewer-count">${idx + 1} / ${urls.length}</div>` : ''}
          ${urls.length > 1 ? `<button type="button" class="cm-viewer-nav prev" aria-label="Previous photo" ${idx === 0 ? 'disabled' : ''}>${ic('chevronLeft', 22)}</button>` : ''}
          <div class="cm-viewer-stage ${zoom ? 'is-zoomed' : ''}"><img src="${esc(urls[idx])}" alt="Photo ${idx + 1} of ${urls.length}"></div>
          ${urls.length > 1 ? `<button type="button" class="cm-viewer-nav next" aria-label="Next photo" ${idx === urls.length - 1 ? 'disabled' : ''}>${ic('chevronRight', 22)}</button>` : ''}`;
        wrap.querySelector('.cm-viewer-close').onclick = close;
        const prev = wrap.querySelector('.prev');
        const next = wrap.querySelector('.next');
        if (prev) prev.onclick = () => go(-1);
        if (next) next.onclick = () => go(1);
        const stage = wrap.querySelector('.cm-viewer-stage');
        stage.onclick = (e) => {
          if (e.target.tagName !== 'IMG') { close(); return; }
          zoom = !zoom;
          stage.classList.toggle('is-zoomed', zoom);
        };
        wrap.querySelector('.cm-viewer-close').focus();
      };
      const go = (d) => {
        const n = idx + d;
        if (n < 0 || n >= urls.length) return;
        idx = n;
        zoom = false;
        render();
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); close(); }
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      };
      let touchX = null;
      wrap.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
      wrap.addEventListener('touchend', (e) => {
        if (touchX === null || zoom) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX = null;
      });
      function close() {
        document.removeEventListener('keydown', onKey, true);
        wrap.remove();
        document.body.classList.remove('sheet-open');
      }
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(wrap);
      document.body.classList.add('sheet-open');
      render();
    },
  };

  // ---------------------------------------------------------------------
  // Post detail
  // ---------------------------------------------------------------------
  const CommunityPostView = {
    el: () => document.getElementById('view-community-post'),
    post: null,
    comments: [],
    expanded: new Set(),
    replyTo: null,
    modified: false,
    page: 0,

    async render(postId) {
      const el = this.el();
      el.classList.remove('hidden');
      this.modified = false;
      this.replyTo = null;
      this.expanded = new Set();
      this.page = 0;
      el.innerHTML = header('Post') + CommunityUI.spinner();
      bindBack(el);
      let post = CommunityUI.postCache.get(postId);
      if (!post) {
        try { post = await CommunityAPI.fetchPost(postId); } catch { post = null; }
        if (post) post = CommunityUI.norm(post);
      }
      if (!post) {
        el.innerHTML = header('Post') + CommunityUI.emptyState({ icon: 'wifiSlash', title: "Couldn't load post", text: 'The post may have been deleted or there was a connection issue.' });
        bindBack(el);
        return;
      }
      this.post = post;
      this.renderPost();
      this.loadComments();
    },

    cleanup() {
      if (this.modified) CommunityAPI.feedNeedsRefresh = true;
      this.post = null;
      document.body.classList.remove('cm-has-composer');
    },

    renderPost() {
      const p = this.post;
      const el = this.el();
      const st = CommunityUI.likeState(p);
      const own = CommunityUI.isOwn(p);
      const isText = CommunityUI.isText(p);
      const publicAuthor = CommunityAPI.isPublicName(p.author_display_name);
      const right = `
        <button type="button" class="cm-tb-btn ${st.isLiked ? 'is-liked' : ''}" id="cmd-like" aria-pressed="${st.isLiked}" aria-label="${st.isLiked ? 'Unlike' : 'Like'}">${ic(st.isLiked ? 'heartFill' : 'heart', 18)}</button>
        <button type="button" class="cm-tb-btn ${p.is_saved ? 'is-active' : ''}" id="cmd-save" aria-pressed="${p.is_saved}" aria-label="${p.is_saved ? 'Remove bookmark' : 'Bookmark'}">${ic(p.is_saved ? 'bookmarkFill' : 'bookmark', 18)}</button>
        ${own ? `<button type="button" class="cm-tb-btn cm-danger" id="cmd-delete" aria-label="Delete post">${ic('trash', 18)}</button>` : ''}`;

      const meta = [['Form', p.form], ['Clay Body', p.clay_body], ['Cone', p.cone_temp], ['Method', p.forming_method], ['Firing', p.firing_type]]
        .filter(([, v]) => v);
      const glazes = p.glaze_info.slice().sort((a, b) => a.sequence - b.sequence);
      const photos = p.photo_urls;

      el.innerHTML = `
        ${header(isText ? 'Post' : (p.project_name || 'Post'), right)}
        <div class="cmd">
          ${publicAuthor
            ? `<button type="button" class="cm-author cmd-author is-link" id="cmd-author">${UI.avatar(p.author_profile_photo_url, 32)}<span class="cm-author-text"><span class="cm-author-name">${esc(p.author_display_name)}</span><span class="cm-author-time">${esc(UI.timeAgo(p.created_at))}</span></span><span class="cm-spacer"></span>${ic('chevronRight', 14)}</button>`
            : `<div class="cm-author cmd-author">${UI.avatar(p.author_profile_photo_url, 32)}<span class="cm-author-text"><span class="cm-author-name">${esc(p.author_display_name)}</span><span class="cm-author-time">${esc(UI.timeAgo(p.created_at))}</span></span></div>`}

          ${photos.length ? `
            <div class="cmd-gallery">
              <div class="cmd-track" id="cmd-track">${photos.map((u, i) => `<button type="button" class="cmd-slide" data-i="${i}" aria-label="Open photo ${i + 1}"><img src="${esc(u)}" alt="" loading="${i ? 'lazy' : 'eager'}"></button>`).join('')}</div>
              ${photos.length > 1 ? `
                <button type="button" class="cmd-arrow prev" aria-label="Previous photo">${ic('chevronLeft', 18)}</button>
                <button type="button" class="cmd-arrow next" aria-label="Next photo">${ic('chevronRight', 18)}</button>
                <div class="cmd-dots">${photos.map((_, i) => `<span class="cmd-dot ${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
            </div>` : ''}

          ${!isText && meta.length ? `<div class="cmd-meta">${meta.map(([k, v]) => `<div class="cmd-meta-row"><span class="cmd-meta-k">${esc(k)}</span><span class="cmd-meta-v">${esc(v)}</span></div>`).join('')}</div>` : ''}

          ${!isText && glazes.length ? `
            <div class="cmd-section-label">GLAZES</div>
            <div class="cmd-glazes">${glazes.map(g => {
              const bits = [g.brand, g.location, g.method, g.coats > 0 ? `${g.coats} coat${g.coats === 1 ? '' : 's'}` : '', g.dipTimeSeconds > 0 ? `${g.dipTimeSeconds} sec dip` : ''].filter(Boolean);
              return `<div class="cmd-glaze">
                <div class="cmd-glaze-head"><span class="cm-seq">${g.sequence}</span><strong>${esc(g.name)}</strong></div>
                ${bits.length ? `<div class="cmd-glaze-bits">${bits.map(esc).join(' &middot; ')}</div>` : ''}
                ${g.notes ? `<div class="cmd-glaze-notes">${esc(g.notes)}</div>` : ''}
                ${g.result ? `<div class="cmd-glaze-result">Result: ${esc(g.result)}</div>` : ''}
              </div>`;
            }).join('')}</div>` : ''}

          ${p.caption ? `<div class="cmd-caption">${esc(p.caption)}</div>` : ''}

          <div class="cmd-stats">
            <span>${ic('heartFill', 14)}<span id="cmd-like-count">${st.likeCount}</span></span>
            <span>${ic('comment', 14)}<span id="cmd-comment-count">${this.countComments()}</span></span>
          </div>

          <div class="cmd-divider"></div>
          <div class="cmd-section-label">COMMENTS</div>
          <div id="cmd-comments">${CommunityUI.spinner()}</div>
        </div>
        <div class="cmd-composer" id="cmd-composer"></div>`;

      document.body.classList.add('cm-has-composer');
      bindBack(el);
      this.bindHeader();
      this.bindGallery();
      this.renderComposer();
      const author = el.querySelector('#cmd-author');
      if (author) author.onclick = () => CommunityUI.openProfile(p.app_user_id, p.author_display_name);
    },

    countComments() {
      return this.comments.reduce((n, c) => n + 1 + c.replies.length, 0);
    },

    bindHeader() {
      const p = this.post;
      const el = this.el();
      el.querySelector('#cmd-like').onclick = async (e) => {
        if (!CommunityUI.canInteract('like posts')) return;
        const btn = e.currentTarget;
        btn.disabled = true;
        const st = CommunityUI.likeState(p);
        try {
          if (st.isLiked) await CommunityAPI.unlikePost(p.id); else await CommunityAPI.likePost(p.id);
          const liked = !st.isLiked;
          const count = Math.max(0, st.likeCount + (liked ? 1 : -1));
          CommunityAPI.recordLike(p.id, liked, count);
          p.is_liked = liked;
          p.like_count = count;
          this.modified = true;
          btn.classList.toggle('is-liked', liked);
          btn.setAttribute('aria-pressed', String(liked));
          btn.innerHTML = ic(liked ? 'heartFill' : 'heart', 18);
          el.querySelector('#cmd-like-count').textContent = count;
        } catch { App.showToast('Could not update like.'); }
        btn.disabled = false;
      };
      el.querySelector('#cmd-save').onclick = async (e) => {
        if (!CommunityUI.canInteract('save posts')) return;
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          if (p.is_saved) await CommunityAPI.unsavePost(p.id); else await CommunityAPI.savePost(p.id);
          p.is_saved = !p.is_saved;
          this.modified = true;
          btn.classList.toggle('is-active', p.is_saved);
          btn.setAttribute('aria-pressed', String(p.is_saved));
          btn.innerHTML = ic(p.is_saved ? 'bookmarkFill' : 'bookmark', 18);
        } catch { App.showToast('Could not update bookmark.'); }
        btn.disabled = false;
      };
      const del = el.querySelector('#cmd-delete');
      if (del) del.onclick = () => UI.alert({
        title: 'Delete Post',
        message: 'This will permanently remove your post from the community feed.',
        buttons: [
          { label: 'Cancel', role: 'cancel' },
          { label: 'Delete', role: 'destructive', onClick: async () => {
            try {
              await CommunityAPI.deletePost(p.id);
              CommunityAPI.feedNeedsRefresh = true;
              CommunityUI.postCache.delete(p.id);
              if (CommunityView.forgetPost) CommunityView.forgetPost(p.id);
              CommunityUI.back();
            } catch { App.showToast('Could not delete post.'); }
          } },
        ],
      });
    },

    bindGallery() {
      const el = this.el();
      const track = el.querySelector('#cmd-track');
      if (!track) return;
      const urls = this.post.photo_urls;
      const dots = el.querySelectorAll('.cmd-dot');
      const show = (i) => {
        this.page = Math.max(0, Math.min(urls.length - 1, i));
        track.scrollTo({ left: this.page * track.clientWidth, behavior: 'smooth' });
      };
      track.addEventListener('scroll', () => {
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        this.page = i;
        dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
      }, { passive: true });
      track.onclick = (e) => {
        const s = e.target.closest('.cmd-slide');
        if (s) Viewer.open(urls, +s.dataset.i);
      };
      const prev = el.querySelector('.cmd-arrow.prev');
      const next = el.querySelector('.cmd-arrow.next');
      if (prev) prev.onclick = () => show(this.page - 1);
      if (next) next.onclick = () => show(this.page + 1);
    },

    async loadComments() {
      const host = this.el().querySelector('#cmd-comments');
      try {
        this.comments = await CommunityAPI.fetchComments(this.post.id);
      } catch {
        this.comments = this.comments || [];
      }
      if (!this.post) return;
      this.renderComments();
    },

    commentHtml(c, isReply) {
      const publicName = CommunityAPI.isPublicName(c.authorDisplayName);
      const own = c.appUserId === Identity.appUserId;
      return `<div class="cmd-comment ${isReply ? 'is-reply' : ''}">
        ${UI.avatar(c.authorProfilePhotoURL, isReply ? 20 : 24)}
        <div class="cmd-comment-main">
          <div class="cmd-comment-head">
            ${publicName
              ? `<button type="button" class="cmd-comment-name is-link" data-profile="${esc(c.appUserId)}" data-name="${esc(c.authorDisplayName)}">${esc(c.authorDisplayName)}</button>`
              : `<span class="cmd-comment-name">${esc(c.authorDisplayName || 'A potter')}</span>`}
            <span class="cmd-comment-time">${esc(UI.timeAgo(c.createdAt))}</span>
            <span class="cm-spacer"></span>
            ${own ? `<button type="button" class="cmd-comment-del" data-delete="${esc(c.id)}" aria-label="Delete comment">${ic('trash', 13)}</button>` : ''}
          </div>
          ${c.replyToDisplayName ? `<div class="cmd-replyto">${ic('reply', 11)}<span>${esc(c.replyToDisplayName)}</span></div>` : ''}
          <div class="cmd-comment-body">${esc(c.body)}</div>
          ${!isReply ? `<button type="button" class="cmd-reply-btn" data-reply="${esc(c.id)}">Reply</button>` : ''}
        </div>
      </div>`;
    },

    renderComments() {
      const host = this.el().querySelector('#cmd-comments');
      if (!host) return;
      const countEl = this.el().querySelector('#cmd-comment-count');
      if (countEl) countEl.textContent = this.countComments();
      if (!this.comments.length) {
        host.innerHTML = '<div class="cmd-no-comments">No comments yet. Be the first!</div>';
        return;
      }
      host.innerHTML = this.comments.map(c => {
        const n = c.replies.length;
        const open = this.expanded.has(c.id);
        return `<div class="cmd-thread">
          ${this.commentHtml(c, false)}
          ${n ? `<button type="button" class="cmd-toggle-replies" data-toggle="${esc(c.id)}" aria-expanded="${open}">${n} ${n === 1 ? 'reply' : 'replies'} <span class="cm-chev ${open ? 'is-open' : ''}">${ic('chevronDown', 11)}</span></button>` : ''}
          ${n && open ? `<div class="cmd-replies">${c.replies.map(r => this.commentHtml(r, true)).join('')}</div>` : ''}
        </div>`;
      }).join('');
      host.onclick = async (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.toggle) {
          const id = t.dataset.toggle;
          if (this.expanded.has(id)) this.expanded.delete(id); else this.expanded.add(id);
          this.renderComments();
          return;
        }
        if (t.dataset.reply) {
          const c = this.comments.find(x => x.id === t.dataset.reply);
          if (!c) return;
          this.replyTo = c;
          this.expanded.add(c.id);
          this.renderComments();
          this.renderComposer();
          this.el().querySelector('#cmd-input').focus();
          return;
        }
        if (t.dataset.delete) {
          t.disabled = true;
          try {
            await CommunityAPI.deleteComment(t.dataset.delete);
            this.modified = true;
            await this.loadComments();
          } catch { App.showToast('Could not delete comment.'); t.disabled = false; }
          return;
        }
        if (t.dataset.profile) CommunityUI.openProfile(t.dataset.profile, t.dataset.name);
      };
    },

    renderComposer() {
      const host = this.el().querySelector('#cmd-composer');
      if (!host) return;
      if (!Auth.isLoggedIn() || !Identity.optedIn) {
        host.innerHTML = `<button type="button" class="cmd-signin" id="cmd-signin">${Auth.isLoggedIn() ? 'Join the Community to comment' : 'Sign in to comment'}</button>`;
        host.querySelector('#cmd-signin').onclick = () => CommunityUI.canInteract('comment');
        return;
      }
      const prev = host.querySelector('#cmd-input');
      const text = prev ? prev.value : '';
      host.innerHTML = `
        ${this.replyTo ? `<div class="cmd-replying"><span>Replying to <strong>${esc(this.replyTo.authorDisplayName || 'A potter')}</strong></span><button type="button" id="cmd-cancel-reply" aria-label="Cancel reply">${ic('close', 12)}</button></div>` : ''}
        <div class="cmd-compose-row">
          <input type="text" id="cmd-input" class="cmd-input" placeholder="${this.replyTo ? 'Write a reply...' : 'Add a comment...'}" aria-label="${this.replyTo ? 'Write a reply' : 'Add a comment'}" value="${esc(text)}" maxlength="2000" autocomplete="off">
          <button type="button" id="cmd-send" class="cmd-send" aria-label="Send" ${text.trim() ? '' : 'disabled'}>${ic('send', 28)}</button>
        </div>`;
      const input = host.querySelector('#cmd-input');
      const send = host.querySelector('#cmd-send');
      input.oninput = () => { send.disabled = !input.value.trim(); };
      input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send.click(); } };
      const cancel = host.querySelector('#cmd-cancel-reply');
      if (cancel) cancel.onclick = () => { this.replyTo = null; this.renderComposer(); };
      send.onclick = async () => {
        const body = input.value.trim();
        if (!body || send.disabled) return;
        send.disabled = true;
        input.disabled = true;
        try {
          await CommunityAPI.addComment(this.post.id, body, this.replyTo ? this.replyTo.id : null);
          CommunityAPI.recordCommentAdded(this.post.id);
          this.modified = true;
          this.replyTo = null;
          input.value = '';
          await this.loadComments();
          this.renderComposer();
        } catch {
          App.showToast('Could not post comment.');
          input.disabled = false;
          send.disabled = false;
        }
      };
    },
  };

  // ---------------------------------------------------------------------
  // Edit profile sheet
  // ---------------------------------------------------------------------
  function editProfileSheet(profile, onSaved) {
    const startName = profile.display_name === 'A potter' ? '' : (profile.display_name || '');
    let photoFile = null;
    let previewUrl = profile.profile_photo_url || null;
    UI.sheet({
      title: 'Edit Profile',
      confirmLabel: 'Save',
      size: 'large',
      body: `<div class="cm-form">
        <div class="cmp-edit-avatar">
          <span id="cmp-edit-av">${UI.avatar(previewUrl, 80)}</span>
          <button type="button" class="cm-btn-text" id="cmp-edit-photo">${previewUrl ? 'Change Photo' : 'Add Photo'}</button>
        </div>
        <div class="cm-form-header">Display Name</div>
        <div class="cm-form-group"><input type="text" class="form-input" id="cmp-edit-name" placeholder="Display Name" value="${esc(startName)}" maxlength="60"></div>
        <div class="cm-form-footer">Leave blank to stay anonymous as "A potter". Setting a name makes your profile public.</div>
        <div class="cm-form-header">Bio</div>
        <div class="cm-form-group"><textarea class="cm-textarea" id="cmp-edit-bio" rows="4">${esc(profile.bio || '')}</textarea></div>
        <div class="cm-form-footer">A short description about you or your pottery.</div>
        <div class="cm-form-error" id="cmp-edit-err" hidden></div>
      </div>`,
      onMount: (el) => {
        el.querySelector('#cmp-edit-photo').onclick = async () => {
          const f = await Images.pick();
          if (!f) return;
          photoFile = f;
          previewUrl = URL.createObjectURL(f);
          el.querySelector('#cmp-edit-av').innerHTML = UI.avatar(previewUrl, 80);
          el.querySelector('#cmp-edit-photo').textContent = 'Change Photo';
        };
      },
      onConfirm: async (h) => {
        const err = h.el.querySelector('#cmp-edit-err');
        err.hidden = true;
        h.setBusy(true);
        try {
          let url = null;
          if (photoFile) url = await CommunityAPI.uploadProfilePhoto(photoFile);
          await CommunityAPI.updateProfile({
            displayName: h.el.querySelector('#cmp-edit-name').value.trim(),
            bio: h.el.querySelector('#cmp-edit-bio').value.trim(),
            profilePhotoURL: url,
          });
          onSaved && onSaved();
          return true;
        } catch (e) {
          err.textContent = (e && e.message) || 'Something went wrong.';
          err.hidden = false;
          h.setBusy(false);
          return false;
        }
      },
    });
  }

  // ---------------------------------------------------------------------
  // Profile
  // ---------------------------------------------------------------------
  const CommunityProfileView = {
    el: () => document.getElementById('view-community-profile'),
    S: null,

    async render(appUserId) {
      const el = this.el();
      el.classList.remove('hidden');
      const hint = CommunityUI.nameHints[appUserId] || '';
      this.S = { id: appUserId, profile: null, posts: [], grid: true, hasMore: true, fetching: false };
      el.innerHTML = header(hint) + CommunityUI.spinner();
      bindBack(el);
      try {
        this.S.profile = await CommunityAPI.fetchUserProfile(appUserId);
      } catch { this.S.profile = null; }
      if (!this.S || this.S.id !== appUserId) return;
      if (!this.S.profile) {
        el.innerHTML = header(hint) + CommunityUI.emptyState({ icon: 'personSlash', title: 'Profile Not Found', text: "This potter hasn't set up a public profile yet." });
        bindBack(el);
        return;
      }
      this.renderPage();
      this.loadPosts(true);
    },

    cleanup() {
      if (this._observer) this._observer.disconnect();
      this._observer = null;
      this.S = null;
    },

    renderPage() {
      const S = this.S;
      const pr = S.profile;
      const own = pr.is_own_profile === true || pr.is_own_profile === 'true' || pr.app_user_id === Identity.appUserId;
      const following = pr.is_following === true || pr.is_following === 'true';
      const joined = pr.created_at ? new Date(pr.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
      const stat = (n, label, link) => link
        ? `<button type="button" class="cmp-stat is-link" data-follows="${link}"><strong>${toNum(n)}</strong><span>${label}</span></button>`
        : `<div class="cmp-stat"><strong>${toNum(n)}</strong><span>${label}</span></div>`;
      const el = this.el();
      el.innerHTML = `
        ${header(pr.display_name || CommunityUI.nameHints[S.id] || '', own ? `<button type="button" class="cm-tb-btn" id="cmp-manage" aria-label="Manage account">${ic('gear', 18)}</button>` : '')}
        <div class="cmp-head">
          ${UI.avatar(pr.profile_photo_url, 80)}
          <h2 class="cmp-name">${esc(pr.display_name || 'A potter')}</h2>
          ${pr.studio_name ? `<div class="cmp-studio">${ic('house', 13)}<span>${esc(pr.studio_name)}</span></div>` : ''}
          ${pr.bio ? `<p class="cmp-bio">${esc(pr.bio)}</p>` : ''}
          <div class="cmp-stats">
            ${stat(pr.post_count, 'Posts')}
            ${stat(pr.follower_count, 'Followers', own ? 'followers' : '')}
            ${stat(pr.following_count, 'Following', own ? 'following' : '')}
          </div>
          ${own
            ? '<button type="button" class="cmp-btn" id="cmp-edit">Edit Profile</button>'
            : `<button type="button" class="cmp-btn ${following ? '' : 'is-primary'}" id="cmp-follow" aria-pressed="${following}">${following ? 'Following' : 'Follow'}</button>`}
          ${joined ? `<div class="cmp-joined">Joined ${esc(joined)}</div>` : ''}
        </div>
        <div class="cmp-tabs" role="tablist">
          <button type="button" role="tab" class="cmp-tab ${S.grid ? 'is-active' : ''}" data-grid="1" aria-selected="${S.grid}" aria-label="Grid">${ic('grid', 18)}</button>
          <button type="button" role="tab" class="cmp-tab ${S.grid ? '' : 'is-active'}" data-grid="0" aria-selected="${!S.grid}" aria-label="List">${ic('list', 18)}</button>
        </div>
        <div id="cmp-posts"></div>
        <div id="cmp-more" class="cm-more" hidden><div class="spinner"></div></div>
        <div id="cmp-sentinel" class="cm-sentinel" aria-hidden="true"></div>`;
      bindBack(el);

      const manage = el.querySelector('#cmp-manage');
      if (manage) manage.onclick = () => CommunitySheets.manageAccount();
      const edit = el.querySelector('#cmp-edit');
      if (edit) edit.onclick = () => editProfileSheet(pr, async () => {
        this.S.profile = await CommunityAPI.fetchUserProfile(S.id).catch(() => pr) || pr;
        this.renderPage();
        this.renderPosts();
      });
      const follow = el.querySelector('#cmp-follow');
      if (follow) follow.onclick = async () => {
        if (!CommunityUI.canInteract('follow potters')) return;
        const was = following;
        pr.is_following = !was;
        pr.follower_count = Math.max(0, toNum(pr.follower_count) + (was ? -1 : 1));
        this.renderPage();
        this.renderPosts();
        try {
          if (was) await CommunityAPI.unfollowUser(S.id); else await CommunityAPI.followUser(S.id);
        } catch {
          pr.is_following = was;
          pr.follower_count = Math.max(0, toNum(pr.follower_count) + (was ? 1 : -1));
          this.renderPage();
          this.renderPosts();
        }
      };
      el.querySelectorAll('[data-follows]').forEach(b => {
        b.onclick = () => {
          CommunityUI.nameHints[S.id] = pr.display_name;
          CommunityUI.go(`#community-follows/${S.id}~${b.dataset.follows}`);
        };
      });
      el.querySelectorAll('.cmp-tab').forEach(t => {
        t.onclick = () => { S.grid = t.dataset.grid === '1'; this.renderPage(); this.renderPosts(); };
      });
      this.observe();
    },

    renderPosts() {
      const host = this.el().querySelector('#cmp-posts');
      if (!host || !this.S) return;
      const S = this.S;
      if (!S.posts.length) {
        host.className = '';
        host.innerHTML = S.fetching ? CommunityUI.spinner() : '<div class="cmd-no-comments">No posts yet</div>';
        return;
      }
      host.className = S.grid ? 'cm-grid cm-bleed' : 'cm-list';
      host.innerHTML = CommunityUI.postsHtml(S.posts, S.grid, { authorTap: false });
      CommunityUI.bindPostList(host);
    },

    async loadPosts(reset) {
      const S = this.S;
      if (!S || S.fetching || (!reset && !S.hasMore)) return;
      S.fetching = true;
      const more = this.el().querySelector('#cmp-more');
      if (reset) this.renderPosts(); else if (more) more.hidden = false;
      try {
        const rows = (await CommunityAPI.fetchUserPosts(S.id, 20, reset ? 0 : S.posts.length) || []).map(r => CommunityUI.norm(r));
        if (this.S !== S) return;
        S.posts = reset ? rows : S.posts.concat(rows.filter(r => !S.posts.some(p => p.id === r.id)));
        S.hasMore = rows.length === 20;
      } catch { /* keep what we have */ }
      S.fetching = false;
      if (more) more.hidden = true;
      this.renderPosts();
    },

    observe() {
      if (this._observer) this._observer.disconnect();
      const sentinel = this.el().querySelector('#cmp-sentinel');
      if (!sentinel || !('IntersectionObserver' in window)) return;
      this._observer = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting) && this.S && this.S.posts.length) this.loadPosts(false);
      }, { rootMargin: '400px' });
      this._observer.observe(sentinel);
    },
  };

  // ---------------------------------------------------------------------
  // Follow lists
  // ---------------------------------------------------------------------
  const CommunityFollowsView = {
    el: () => document.getElementById('view-community-follows'),

    async render(param) {
      const [appUserId, which] = String(param || '').split('~');
      const followers = which !== 'following';
      const name = CommunityUI.nameHints[appUserId] || 'this potter';
      const title = followers ? 'Followers' : 'Following';
      const el = this.el();
      el.classList.remove('hidden');
      el.innerHTML = header(title) + CommunityUI.spinner();
      bindBack(el, '#community-profile/' + appUserId);
      let users = [];
      try {
        users = followers ? await CommunityAPI.fetchFollowers(appUserId) : await CommunityAPI.fetchFollowing(appUserId);
      } catch { users = []; }
      const body = users.length
        ? `<div class="cmf-list">${users.map(u => `<button type="button" class="cmf-row" data-id="${esc(u.appUserId)}" data-name="${esc(u.displayName)}">${UI.avatar(u.profilePhotoURL, 40)}<span class="cmf-name">${esc(u.displayName)}</span>${ic('chevronRight', 14)}</button>`).join('')}</div>`
        : CommunityUI.emptyState({
          icon: 'people',
          title: followers ? 'No Followers' : 'Not Following Anyone',
          text: followers ? `When people follow ${name}, they'll appear here.` : `People ${name} follows will appear here.`,
        });
      el.innerHTML = header(title) + body;
      bindBack(el, '#community-profile/' + appUserId);
      el.querySelectorAll('.cmf-row').forEach(r => {
        r.onclick = () => CommunityUI.openProfile(r.dataset.id, r.dataset.name);
      });
    },

    cleanup() {},
  };

  // ---------------------------------------------------------------------
  // Activity
  // ---------------------------------------------------------------------
  const ACT = {
    like: { icon: 'heartFill', color: 'terracotta' },
    comment: { icon: 'commentFill', color: 'cobalt' },
    reply: { icon: 'replyFill', color: 'cobalt' },
    follow: { icon: 'personPlus', color: 'sage' },
  };

  const activityTime = (d) => {
    const s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'Just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    if (s < 2419200) return Math.floor(s / 604800) + 'w ago';
    return new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' });
  };

  const actionText = (it) => {
    if (it.type === 'like') return it.postName ? `liked "${it.postName}"` : 'liked your post';
    if (it.type === 'comment') return it.postName ? `commented on "${it.postName}"` : 'commented on your post';
    if (it.type === 'reply') return 'replied to your comment';
    return 'started following you';
  };

  const CommunityActivityView = {
    el: () => document.getElementById('view-community-activity'),
    items: [],

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      el.innerHTML = header('Activity', `<button type="button" class="cm-tb-btn" id="cma-refresh" aria-label="Refresh">${ic('refresh', 18)}</button>`) + CommunityUI.spinner();
      bindBack(el);
      CommunityAPI.markActivitySeen();
      await this.load();
    },

    async load() {
      try { this.items = await CommunityAPI.fetchActivity(); }
      catch { this.items = CommunityAPI.cachedActivity || []; }
      CommunityAPI.markActivitySeen();
      this.renderList();
    },

    renderList() {
      const el = this.el();
      const list = this.items.length
        ? `<div class="cma-list">${this.items.map((it, i) => {
          const a = ACT[it.type];
          return `<div class="cma-row" role="button" tabindex="0" data-i="${i}">
            <span class="cma-icon" style="background:color-mix(in srgb, var(--${a.color}) 16%, transparent);color:var(--${a.color})">${ic(a.icon, 16)}</span>
            <span class="cma-text">
              <span><button type="button" class="cma-actor" data-actor="${i}">${esc(it.actorName)}</button> ${esc(actionText(it))}</span>
              ${it.body ? `<span class="cma-body">${esc(it.body)}</span>` : ''}
              <span class="cma-time">${esc(activityTime(it.createdAt))}</span>
            </span>
            <span class="cma-chev" id="cma-chev-${i}">${ic('chevronRight', 14)}</span>
          </div>`;
        }).join('')}</div>`
        : CommunityUI.emptyState({ icon: 'bellSlash', title: 'No activity yet', text: 'When someone likes, comments, replies, or follows you, it will show up here.' });
      el.innerHTML = header('Activity', `<button type="button" class="cm-tb-btn" id="cma-refresh" aria-label="Refresh">${ic('refresh', 18)}</button>`) + list;
      bindBack(el);
      el.querySelector('#cma-refresh').onclick = () => this.load();

      const open = async (i) => {
        const it = this.items[i];
        if (!it) return;
        if (it.type === 'follow') { CommunityUI.openProfile(it.actorUserId, it.actorName); return; }
        const chev = el.querySelector('#cma-chev-' + i);
        if (chev) chev.innerHTML = '<span class="spinner cm-spinner-sm"></span>';
        let post = null;
        try { post = await CommunityAPI.fetchPost(it.postId); } catch { post = null; }
        if (chev) chev.innerHTML = ic('chevronRight', 14);
        if (!post) {
          UI.alert({ title: "Couldn't load post", message: 'The post may have been deleted or there was a connection issue. Pull to refresh and try again.' });
          return;
        }
        CommunityUI.openPost(CommunityUI.norm(post));
      };
      el.querySelectorAll('.cma-row').forEach(row => {
        row.onclick = (e) => {
          const actor = e.target.closest('[data-actor]');
          const it = this.items[+row.dataset.i];
          if (actor) { e.stopPropagation(); CommunityUI.openProfile(it.actorUserId, it.actorName); return; }
          open(+row.dataset.i);
        };
        row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(+row.dataset.i); } };
      });
    },

    cleanup() {},
  };

  window.CommunityViewer = Viewer;
  window.CommunityPostView = CommunityPostView;
  window.CommunityProfileView = CommunityProfileView;
  window.CommunityFollowsView = CommunityFollowsView;
  window.CommunityActivityView = CommunityActivityView;
  window.CommunityEditProfile = editProfileSheet;
})();
