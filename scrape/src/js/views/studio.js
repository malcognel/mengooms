// Kilns (StudioSettingsView), Studio Connection (JoinStudioView) and Studio Updates (StudioNotificationsView).
(function () {
  const esc = (s) => UI.escape(s);
  const pageHeader = (title, right = '') => `
    <div class="detail-header cm-page-header">
      <button type="button" class="btn-back" data-back>&larr; Settings</button>
      <div class="cm-page-title">${esc(title)}</div>
      <div class="cm-page-actions">${right}</div>
    </div>`;
  const bindBack = (el) => { el.querySelector('[data-back]').onclick = () => Router.navigate('#settings'); };

  // ---------------------------------------------------------------------
  // My Kilns
  // ---------------------------------------------------------------------
  const KilnsView = {
    el: () => document.getElementById('view-kilns'),

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      const kilns = await Library.kilns().catch(() => []);
      el.innerHTML = `
        ${pageHeader('My Kilns', `<button type="button" class="cm-tb-btn" id="kl-add" aria-label="Add kiln">${UI.icon('plus', 20)}</button>`)}
        <div class="st-callout">${UI.icon('info', 18)}<span><strong>Your kiln data stays private</strong>
          <span class="st-sub">Add your kilns and cone temps to auto-fill projects. This data is private and never shared.</span></span></div>
        ${kilns.length ? `<div class="ios-card">${kilns.map(k => `
          <div class="ios-row st-kiln" data-id="${esc(k.id)}">
            <span class="st-kiln-icon ${k.is_selected ? 'is-on' : ''}">${UI.icon('flame', 18)}</span>
            <button type="button" class="st-kiln-main" data-edit="${esc(k.id)}">
              <span class="st-kiln-name">${esc(k.name)}${k.is_selected ? '<span class="st-active">Active</span>' : ''}</span>
              <span class="st-kiln-meta">Bisque ${esc(k.bisque_cone_temp)} · Firing ${esc(k.firing_cone_temp)} · ${esc(k.firing_type)}</span>
            </button>
            <button type="button" class="ios-icon-btn" data-more="${esc(k.id)}" aria-label="Options for ${esc(k.name)}">${UI.icon('chevrons', 16)}</button>
          </div>`).join('')}</div>`
        : `<div class="empty-state">${UI.icon('flame', 40)}<div class="empty-state-title">No Kilns</div><div class="empty-state-text">Add your first kiln to set default cone temps and firing type.</div></div>`}`;
      bindBack(el);

      el.querySelector('#kl-add').onclick = async () => {
        if (kilns.length >= 1 && !App.requirePro('Free accounts can save one kiln.', 'kilns')) return;
        if (await LibrarySheets.kiln()) this.render();
      };
      el.querySelectorAll('[data-edit]').forEach(b => {
        b.onclick = async () => {
          const k = kilns.find(x => x.id === b.dataset.edit);
          if (await LibrarySheets.kiln(k)) this.render();
        };
      });
      el.querySelectorAll('[data-more]').forEach(b => {
        b.onclick = () => {
          const k = kilns.find(x => x.id === b.dataset.more);
          UI.menu(b, [{ items: [
            ...(k.is_selected ? [] : [{ label: 'Select', onSelect: () => this.select(kilns, k) }]),
            { label: 'Delete', destructive: true, onSelect: async () => {
              if (!(await UI.confirm(`Delete "${k.name}"?`, '', 'Delete', true))) return;
              await App.deleteData('studios', k.id);
              this.render();
            } },
          ] }]);
        };
      });
    },

    async select(kilns, chosen) {
      for (const k of kilns) {
        const want = k.id === chosen.id;
        if (!!k.is_selected === want) continue;
        const rec = { ...k, is_selected: want };
        delete rec.user_id;
        await App.saveData('studios', rec);
      }
      this.render();
    },

    cleanup() { UI.closeMenu(); },
  };

  // ---------------------------------------------------------------------
  // Studio Connection
  // ---------------------------------------------------------------------
  const StudioConnectionView = {
    el: () => document.getElementById('view-studio'),
    st: null,

    freshState() {
      return { mode: 'name', query: '', code: '', results: [], searching: false, selected: null, error: '', name: '', nameError: false,
        adding: false, suggest: 0, suggestName: '', joining: false, lookingUp: false };
    },

    // Inline join flow (used by the Community tab's Studio segment). onJoined runs after a successful join.
    embed(container, onJoined) {
      const v = Object.create(this);
      v.el = () => container;
      v.embedded = true;
      v.onJoined = onJoined;
      v.st = this.freshState();
      v.draw();
      return v;
    },

    render() {
      const el = this.el();
      el.classList.remove('hidden');
      this.st = { mode: 'name', query: '', code: '', results: [], searching: false, selected: null, error: '', name: '', nameError: false,
        adding: false, suggest: 0, suggestName: '', joining: false, lookingUp: false };
      this.draw();
    },

    cleanup() { clearTimeout(this._t); UI.closeMenu(); },

    draw() {
      const el = this.el();
      const st = this.st;
      const joined = Identity.joinedStudios;
      const primary = Identity.primaryStudio;
      if (this.embedded) {
        el.innerHTML = `<div class="st-embed">${this.joinPanel('Join a Studio', false)}</div>`;
        this.bind();
        return;
      }
      let body;
      if (!joined.length) {
        body = this.joinPanel('Join a Studio', false);
      } else {
        body = `
          <div class="sheet-section">
            <div class="sheet-section-title">Your Studios</div>
            <div class="ios-card">${joined.map(s => `
              <div class="st-studio">
                <div class="st-studio-head">
                  <span class="st-studio-name">${esc(s.name)}</span>
                  ${primary && primary.id === s.id ? '<span class="st-primary">PRIMARY</span>' : ''}
                  <span class="cm-spacer"></span>
                  <button type="button" class="ios-icon-btn" data-opts="${esc(s.id)}" aria-label="Options for ${esc(s.name)}">${UI.icon('chevrons', 16)}</button>
                </div>
                <div class="st-code">Code: ${esc(s.code)}</div>
                <div class="st-member">${s.displayName ? `Your name: ${esc(s.displayName)}` : '<span class="muted">No display name set</span>'}</div>
                <div class="st-downloads">
                  <button type="button" class="ios-link-btn medium" data-dl-glazes="${esc(s.id)}">Download Glazes</button>
                  <button type="button" class="ios-link-btn medium st-terracotta" data-dl-clays="${esc(s.id)}">Download Clays</button>
                </div>
              </div>`).join('')}
            </div>
            <div class="sheet-section-footer">Use the options button on a studio for more. Your primary studio is used for notifications.</div>
          </div>
          ${st.adding ? this.joinPanel('Join Another Studio', true) : `
            <div class="sheet-section">
              <div class="sheet-section-title">Add a Studio</div>
              <div class="ios-card"><div class="ios-row"><button type="button" class="ios-link-btn" id="st-add">${UI.icon('plus', 16)}<span>Join Another Studio</span></button></div></div>
            </div>`}`;
      }
      el.innerHTML = pageHeader('Studio Connection') + `<div class="st-wrap">${body}</div>`;
      bindBack(el);
      this.bind();
    },

    joinPanel(title, isAdd) {
      const st = this.st;
      const resultsHtml = () => {
        if (st.mode !== 'name') return '';
        if (st.query.trim().length < 2) return '';
        if (st.results.length) {
          return st.results.map(r => {
            const loc = [r.city, r.state].filter(Boolean).join(', ');
            return `<button type="button" class="ios-row st-result" data-pick="${esc(r.id)}"><span class="st-result-text"><strong>${esc(r.name)}</strong>${loc ? `<span>${esc(loc)}</span>` : ''}</span>${UI.icon('chevronRight', 14)}</button>`;
          }).join('');
        }
        if (st.searching) return '';
        if (st.suggest === 0) return `<div class="ios-row st-suggest"><span class="ios-caption">Don't see your studio?</span><button type="button" class="ios-link-btn st-terracotta" id="st-suggest-open">Suggest it be added</button></div>`;
        if (st.suggest === 1) return `<div class="ios-row"><input class="ios-input left" id="st-suggest-name" placeholder="Studio name" value="${esc(st.suggestName)}"><button type="button" class="ios-link-btn medium" id="st-suggest-send" ${st.suggestName.trim() ? '' : 'disabled'}>Submit Suggestion</button></div>`;
        return `<div class="ios-row"><span class="st-thanks">${UI.icon('check', 14)} Thanks! We'll review your suggestion.</span></div>`;
      };
      const input = st.mode === 'name'
        ? `<div class="ios-row">${UI.icon('search', 16)}<input class="ios-input left" id="st-q" placeholder="Search studio name..." value="${esc(st.query)}" autocomplete="off">
            ${st.searching ? '<span class="spinner cm-spinner-sm"></span>' : (st.query ? `<button type="button" class="ios-icon-btn muted" id="st-q-clear" aria-label="Clear search">${UI.icon('xCircle', 18)}</button>` : '')}</div>`
        : `<div class="ios-row"><input class="ios-input left st-mono" id="st-code" placeholder="Enter studio code" value="${esc(st.code)}" autocapitalize="off" autocorrect="off" spellcheck="false">
            ${st.lookingUp ? '<span class="spinner cm-spinner-sm"></span>' : `<button type="button" class="ios-link-btn medium" id="st-lookup" ${st.code.trim() ? '' : 'disabled'}>Look Up</button>`}</div>`;
      return `
        <div class="sheet-section">
          <div class="st-mode">${UI.segmented('st-mode', [{ value: 'name', label: 'Search by Name' }, { value: 'code', label: 'Enter Code' }], st.mode, 'full')}</div>
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title st-title-row"><span>${esc(title)}</span>${isAdd ? '<button type="button" class="ios-link-btn" id="st-add-cancel">Cancel</button>' : ''}</div>
          <div class="ios-card">${input}<div id="st-results">${resultsHtml()}</div></div>
        </div>
        ${st.error ? `<div class="st-error" role="alert">${esc(st.error)}</div>` : ''}
        ${st.selected ? `
          <div class="sheet-section" id="st-found">
            <div class="sheet-section-title">Studio Found</div>
            <div class="ios-card ios-card-pad">
              <div class="st-found-head"><span><strong class="st-found-name">${esc(st.selected.name)}</strong><span class="st-code">Code: ${esc(st.selected.code)}</span></span><span class="st-check">${UI.icon('check', 18)}</span></div>
              <input class="field-input" id="st-name" placeholder="Your Name" value="${esc(st.name)}" autocomplete="name">
              ${st.nameError ? '<div class="st-error">Please enter your name to join</div>' : ''}
              <button type="button" class="btn btn-primary btn-full" id="st-join" ${st.joining ? 'disabled' : ''}>${st.joining ? 'Joining…' : `Join ${esc(st.selected.name)}`}</button>
            </div>
          </div>` : ''}`;
    },

    bind() {
      const el = this.el();
      const st = this.st;
      const $ = (id) => el.querySelector('#' + id);
      UI.bindSegmented(el, 'st-mode', (m) => { st.mode = m; st.error = ''; this.draw(); });
      const add = $('st-add');
      if (add) add.onclick = () => { st.adding = true; this.draw(); };
      const cancel = $('st-add-cancel');
      if (cancel) cancel.onclick = () => { st.adding = false; st.selected = null; st.error = ''; this.draw(); };

      const q = $('st-q');
      if (q) {
        q.oninput = () => {
          st.query = q.value;
          st.suggest = 0;
          clearTimeout(this._t);
          if (q.value.trim().length < 2) { st.results = []; this.redrawResults(); return; }
          this._t = setTimeout(() => this.search(), 300);
        };
      }
      const qc = $('st-q-clear');
      if (qc) qc.onclick = () => { st.query = ''; st.results = []; this.draw(); el.querySelector('#st-q').focus(); };
      const code = $('st-code');
      if (code) {
        code.oninput = () => { st.code = code.value; const b = $('st-lookup'); if (b) b.disabled = !code.value.trim(); };
        code.onkeydown = (e) => { if (e.key === 'Enter') this.lookup(); };
      }
      const look = $('st-lookup');
      if (look) look.onclick = () => this.lookup();
      this.bindResults();

      const name = $('st-name');
      if (name) {
        name.oninput = () => { st.name = name.value; if (st.nameError) { st.nameError = false; this.draw(); el.querySelector('#st-name').focus(); } };
        name.onkeydown = (e) => { if (e.key === 'Enter') this.join(); };
      }
      const join = $('st-join');
      if (join) join.onclick = () => this.join();

      el.querySelectorAll('[data-opts]').forEach(b => {
        b.onclick = () => {
          const s = Identity.joinedStudios.find(x => x.id === b.dataset.opts);
          const isPrimary = Identity.primaryStudio && Identity.primaryStudio.id === s.id;
          UI.menu(b, [{ items: [
            ...(isPrimary ? [] : [{ label: 'Set as Primary', onSelect: async () => { await StudioAPI.switchPrimary(s.id); this.draw(); } }]),
            { label: 'Edit Display Name', onSelect: () => this.editName(s) },
            { label: 'Download Glaze Library', onSelect: () => StudioLibrary.download('glazes', s) },
            { label: 'Download Clay Library', onSelect: () => StudioLibrary.download('clays', s) },
            { label: 'Leave Studio', destructive: true, onSelect: async () => { await StudioAPI.leaveStudio(s.id); this.draw(); } },
          ] }]);
        };
      });
      el.querySelectorAll('[data-dl-glazes]').forEach(b => { b.onclick = () => StudioLibrary.download('glazes', Identity.joinedStudios.find(x => x.id === b.dataset.dlGlazes)); });
      el.querySelectorAll('[data-dl-clays]').forEach(b => { b.onclick = () => StudioLibrary.download('clays', Identity.joinedStudios.find(x => x.id === b.dataset.dlClays)); });
    },

    redrawResults() {
      const host = this.el().querySelector('#st-results');
      if (!host) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = this.joinPanel('', this.st.adding);
      host.innerHTML = tmp.querySelector('#st-results').innerHTML;
      this.bindResults();
    },

    bindResults() {
      const el = this.el();
      const st = this.st;
      el.querySelectorAll('[data-pick]').forEach(b => {
        b.onclick = () => {
          const r = st.results.find(x => x.id === b.dataset.pick);
          st.selected = { id: r.id, name: r.name, code: r.code };
          st.query = '';
          st.results = [];
          st.error = '';
          this.draw();
          const found = el.querySelector('#st-found');
          if (found) { found.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.querySelector('#st-name').focus(); }
        };
      });
      const open = el.querySelector('#st-suggest-open');
      if (open) open.onclick = () => { st.suggest = 1; st.suggestName = st.query; this.redrawResults(); };
      const sn = el.querySelector('#st-suggest-name');
      if (sn) sn.oninput = () => { st.suggestName = sn.value; el.querySelector('#st-suggest-send').disabled = !sn.value.trim(); };
      const send = el.querySelector('#st-suggest-send');
      if (send) send.onclick = async () => {
        try { await StudioAPI.suggestStudio(st.suggestName.trim()); } catch { /* iOS ignores errors */ }
        st.suggest = 2;
        this.redrawResults();
      };
    },

    async search() {
      const st = this.st;
      const q = st.query.trim();
      st.searching = true;
      this.redrawResults();
      try {
        const rows = await StudioAPI.searchStudios({ query: q });
        if (!this.st || this.st.query.trim() !== q) return;
        const joinedIds = new Set(Identity.joinedStudios.map(s => s.id));
        st.results = (rows || []).filter(r => !joinedIds.has(r.id));
      } catch { st.results = []; }
      st.searching = false;
      const input = this.el().querySelector('#st-q');
      const pos = input ? input.selectionStart : null;
      this.draw();
      const again = this.el().querySelector('#st-q');
      if (again) { again.focus(); if (pos !== null) again.setSelectionRange(pos, pos); }
    },

    async lookup() {
      const st = this.st;
      const code = st.code.trim();
      if (!code) return;
      st.error = '';
      if (Identity.joinedStudios.some(s => s.code.toLowerCase() === code.toLowerCase())) {
        st.error = "You've already joined this studio.";
        this.draw();
        return;
      }
      st.lookingUp = true;
      this.draw();
      try {
        const found = await StudioAPI.lookupStudio(code);
        if (found) st.selected = found; else st.error = 'No studio found with that code.';
      } catch {
        st.error = 'Could not connect. Check your internet and try again.';
      }
      st.lookingUp = false;
      this.draw();
      const n = this.el().querySelector('#st-name');
      if (n) n.focus();
    },

    async join() {
      const st = this.st;
      const name = st.name.trim();
      if (!name) { st.nameError = true; this.draw(); return; }
      st.joining = true;
      this.draw();
      try {
        await StudioAPI.joinStudio(st.selected, name);
        App.showToast(`Joined ${st.selected.name}`);
        if (this.embedded) { if (this.onJoined) this.onJoined(); } else this.render();
      } catch {
        st.joining = false;
        st.error = 'Failed to join. Try again.';
        this.draw();
      }
    },

    editName(s) {
      UI.sheet({
        title: 'Edit Display Name', confirmLabel: 'Save',
        body: `<p class="ios-caption" style="margin-bottom:10px">You can rename your display name if you'd like.</p><input class="field-input" id="st-rename" placeholder="Your Name" value="${esc(s.displayName || '')}">`,
        onConfirm: async (h) => {
          const v = h.el.querySelector('#st-rename').value.trim();
          if (!v) return false;
          try { await StudioAPI.updateMemberDisplayName(v, s.id); this.draw(); return true; }
          catch { App.showToast('Could not update your name.'); return false; }
        },
      });
    },
  };

  // Download a studio's glaze or clay library into the user's own library (JoinStudioView).
  const StudioLibrary = {
    async download(kind, studio) {
      if (!studio) return;
      const isGlaze = kind === 'glazes';
      const label = isGlaze ? 'glaze' : 'clay';
      const title = isGlaze ? 'Glaze Library' : 'Clay Library';
      try {
        const rows = isGlaze ? await StudioAPI.fetchStudioGlazes(studio.id) : await StudioAPI.fetchStudioClays(studio.id);
        if (!rows || !rows.length) {
          UI.alert({ title, message: `${studio.name} hasn't added any ${label}s to their library yet.` });
          return;
        }
        const existing = new Set((await App.getData(kind)).map(r => (r.name || '').toLowerCase()));
        const fresh = rows.filter(r => !existing.has((r.name || '').toLowerCase()));
        if (!fresh.length) {
          UI.alert({ title, message: `All ${label}s from ${studio.name} are already in your library.` });
          return;
        }
        for (const r of fresh) {
          const cone = PP.CONES.includes(r.cone_temp) ? r.cone_temp : 'Cone 6';
          const rec = isGlaze
            ? Records.glaze({ name: r.name, brand: r.brand, code: r.code, firing_range: r.firing_range, cone_temp: cone, is_food_safe: r.is_food_safe, notes: r.notes, tags_raw: r.tags || null })
            : Records.clay({ name: r.name, brand: r.brand, clay_type: PP.CLAY_TYPES.includes(r.clay_type) ? r.clay_type : 'Stoneware', cone_temp: cone,
              firing_range: r.firing_range, color_wet: r.color_wet, color_fired: r.color_fired, shrinkage: r.shrinkage, is_food_safe: r.is_food_safe, notes: r.notes });
          await App.saveData(kind, rec);
        }
        UI.alert({ title, message: `Added ${fresh.length} ${label}${fresh.length === 1 ? '' : 's'} from ${studio.name} to your library.` });
      } catch {
        UI.alert({ title, message: `Failed to download ${label}s. Check your connection and try again.` });
      }
    },
  };

  // ---------------------------------------------------------------------
  // Studio Updates
  // ---------------------------------------------------------------------
  const HIDDEN_KEY = 'pp_hidden_check_ins';
  const hidden = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]')); } catch { return new Set(); } };
  const saveHidden = (set) => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set])); } catch { /* ignore */ } };

  const StudioUpdatesView = {
    el: () => document.getElementById('view-studio-updates'),
    rows: [],
    open: new Set(),

    async render() {
      const el = this.el();
      el.classList.remove('hidden');
      el.innerHTML = pageHeader('Studio Updates') + '<div class="loading-container"><div class="spinner"></div></div>';
      bindBack(el);
      try { this.rows = Identity.isJoined ? (await StudioAPI.fetchCheckInStatuses()) || [] : []; }
      catch { this.rows = []; }
      this.draw();
    },

    status(r) {
      return r.load_status === 'firing' ? 'firing' : r.load_status === 'complete' ? 'complete' : 'waiting';
    },

    draw() {
      const el = this.el();
      const hid = hidden();
      const rows = this.rows.filter(r => !hid.has(r.check_in_id))
        .sort((a, b) => new Date(b.checked_in_at) - new Date(a.checked_in_at));
      const right = `${rows.length ? '<button type="button" class="ios-link-btn st-danger" id="su-clear">Clear All</button>' : ''}
        <button type="button" class="cm-tb-btn" id="su-refresh" aria-label="Refresh">${UI.icon('chevrons', 16)}</button>`;
      const color = { waiting: 'var(--cobalt)', firing: 'var(--terracotta)', complete: 'var(--sage)' };
      const label = { waiting: 'Waiting', firing: 'Firing', complete: 'Complete' };
      const body = rows.length ? `<div class="su-list">${rows.map(r => {
        const s = this.status(r);
        const open = this.open.has(r.check_in_id);
        const when = new Date(r.checked_in_at);
        return `<div class="su-card">
          <button type="button" class="su-head" data-toggle="${esc(r.check_in_id)}" aria-expanded="${open}">
            <span class="su-dot" style="background:${color[s]}"></span>
            <span class="su-title"><strong>${esc(r.project_name || 'Piece')}</strong><span>${r.firing_type === 'bisque' ? 'Bisque' : 'Glaze'} firing</span></span>
            <span class="su-pill" style="color:${color[s]};background:color-mix(in srgb, ${color[s]} 15%, transparent)">${label[s]}</span>
            <span class="cm-chev ${open ? 'is-open' : ''}">${UI.icon('chevronDown', 12)}</span>
          </button>
          ${open ? `<div class="su-timeline">
            <div><span>Checked in</span><span>${esc(when.toLocaleDateString(undefined, { dateStyle: 'medium' }))} ${esc(when.toLocaleTimeString(undefined, { timeStyle: 'short' }))}</span></div>
            <div><span>Firing</span><span>${s === 'waiting' ? 'Waiting for kiln load' : s === 'firing' ? 'In progress' : 'Complete'}</span></div>
            <div><span>Unloaded</span><span>${s === 'complete' ? (r.output_shelf_name ? `Moved to ${esc(r.output_shelf_name)}` : 'Ready for pickup') : 'Pending'}</span></div>
            <button type="button" class="ios-link-btn st-danger" data-del="${esc(r.check_in_id)}">Delete</button>
          </div>` : ''}
        </div>`;
      }).join('')}</div>`
        : `<div class="empty-state">${UI.icon('bell', 40)}<div class="empty-state-title">No studio updates</div><div class="empty-state-text">When you check pieces into a studio kiln, their status will appear here.</div></div>`;
      el.innerHTML = pageHeader('Studio Updates', right) + body;
      bindBack(el);
      const clear = el.querySelector('#su-clear');
      if (clear) clear.onclick = () => { const h = hidden(); rows.forEach(r => h.add(r.check_in_id)); saveHidden(h); this.draw(); };
      el.querySelector('#su-refresh').onclick = () => this.render();
      el.querySelectorAll('[data-toggle]').forEach(b => {
        b.onclick = () => { const id = b.dataset.toggle; if (this.open.has(id)) this.open.delete(id); else this.open.add(id); this.draw(); };
      });
      el.querySelectorAll('[data-del]').forEach(b => {
        b.onclick = () => { const h = hidden(); h.add(b.dataset.del); saveHidden(h); this.draw(); };
      });
    },

    cleanup() {},
  };

  window.KilnsView = KilnsView;
  window.StudioConnectionView = StudioConnectionView;
  window.StudioUpdatesView = StudioUpdatesView;
  window.StudioLibrary = StudioLibrary;
})();
