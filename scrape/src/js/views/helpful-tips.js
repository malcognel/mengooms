// Helpful Tips — web port of HelpfulTipsView.swift. Same 11 pages and order; wording adapted where the
// web works differently (click instead of swipe, Add menu instead of the + button, no share links).
const HelpfulTips = {
  // Icons the shared UI.icon set doesn't have.
  extra: {
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.6 0-1.2-1-1.5-1-2.6 0-.9.7-1.3 1.6-1.3H16a5 5 0 0 0 5-5C21 6.2 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>',
    split: '<path d="M6 4v6a4 4 0 0 0 4 4h8"/><path d="M15 11l3 3-3 3"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    arrowRight: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M13 9l3 3-3 3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-3 3.5M6.5 7.6C4.4 9 3 12 3 12s4 6 9 6a8.8 8.8 0 0 0 3.6-.8"/>',
    eye: '<path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
    grip: '<path d="M5 8h14M5 12h14M5 16h14"/>',
    brush: '<path d="M14 4l6 6-8 8H6v-6l8-8z"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
    compare: '<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>',
    share: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    tray: '<path d="M4 13l2.5-7h11L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5z"/><path d="M4 13h4l1.5 2.5h5L16 13h4"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  },

  ic(name, size = 18) {
    const p = this.extra[name];
    if (!p) return UI.icon(name, size);
    return `<svg class="pp-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  },

  tip(icon, color, text) {
    return `<div class="ht-tip"><span class="ht-tip-icon" style="color: var(--${color})">${this.ic(icon, 20)}</span><span>${text}</span></div>`;
  },

  step(n, icon, color, text) {
    return `<div class="ht-tip ht-step"><span class="ht-step-num" style="background: var(--${color})">${n}</span><span class="ht-tip-icon" style="color: var(--${color})">${this.ic(icon, 18)}</span><span>${text}</span></div>`;
  },

  // A small window-like mockup: header + rows.
  mock(header, rows, { headerRight = '' } = {}) {
    return `<div class="ht-mock" aria-hidden="true">
      <div class="ht-mock-head">${header}<span class="ht-spacer"></span>${headerRight}</div>
      <div class="ht-mock-rows">${rows.join('')}</div>
    </div>`;
  },

  row(icon, color, label, value = '', { chevron = true, cls = '', lead = '' } = {}) {
    return `<div class="ht-mock-row ${cls}">
      ${lead}
      ${icon ? `<span class="ht-mock-badge" style="color: var(--${color}); background: color-mix(in srgb, var(--${color}) 14%, transparent)">${this.ic(icon, 14)}</span>` : ''}
      <span class="ht-mock-label">${label}</span><span class="ht-spacer"></span>
      ${value ? `<span class="ht-mock-value">${value}</span>` : ''}
      ${chevron ? `<span class="ht-mock-chev">${UI.icon('chevronRight', 12)}</span>` : ''}
    </div>`;
  },

  page(mock, title, body, sub = '') {
    return `<section class="ht-page">
      ${mock}
      <h2 class="ht-title">${title}</h2>
      ${sub ? `<p class="ht-sub">${sub}</p>` : ''}
      <div class="ht-card">${body}</div>
    </section>`;
  },

  pages() {
    const gearHead = (t) => `<span class="ht-mock-gear">${UI.icon('gear', 15)}</span><span class="ht-mock-title">${t}</span>`;
    return [
      // 1. Defaults
      this.page(
        this.mock(gearHead('Settings'), [
          this.row('circle', 'terracotta', 'Default Clay', 'Speckled Buff'),
          this.row('cup', 'cobalt', 'Default Forming Method', 'Wheel Thrown'),
          this.row('flame', 'orange', 'My Kilns'),
        ]),
        'Set Your Defaults',
        this.tip('sliders', 'cobalt', 'Set your default clay body and forming method in Settings so they’re pre-filled when creating new pieces')
        + this.tip('flame', 'orange', 'Add your kilns with cone temps and firing type in Settings › My Kilns. Select one when creating a piece to auto-fill those details')
        + this.tip('clock', 'sage', 'You can always change these per piece. Defaults just save you time')
      ),
      // 2. Studio
      this.page(
        this.mock(gearHead('Settings'), [this.row('globe', 'cobalt', 'Studio Connection')]),
        'Join Your Studio',
        this.tip('search', 'cobalt', 'Search for your studio or enter a code in Settings › Studio Connection')
        + this.tip('people', 'terracotta', 'If your studio participates, you’ll get a private feed in the Community tab, like a digital glaze wall to share work')
        + this.tip('palette', 'sage', 'Your studio may also provide glazes for you to download directly into your glaze library')
        + this.tip('bell', 'orange', 'Stay in the loop with announcements from your studio in Settings › Studio Updates')
      ),
      // 3. Navigate projects
      this.page(
        `<div class="ht-mock ht-mock-tile" aria-hidden="true">
          <span class="ht-tile-photo">${UI.icon('photo', 18)}</span>
          <span class="ht-tile-text"><span class="ht-mock-label">Morning Bowl</span><span class="ht-tile-stage">Bisque Fire</span></span>
          <span class="ht-spacer"></span>
          <span class="ht-tile-next">Next ${UI.icon('chevronRight', 11)}</span>
          <span class="ht-mock-chev">${UI.icon('chevrons', 14)}</span>
        </div>`,
        'Navigate Your Projects',
        this.tip('arrowRight', 'cobalt', 'Click <b>Next</b> on a project tile to move it to its next stage')
        + this.tip('list', 'terracotta', 'Use the menu button on a tile for more actions, like Next Step')
        + this.tip('trash', 'danger', 'To delete a project, open it, click <b>Edit</b>, then <b>Delete Project</b> at the bottom')
        + this.tip('info', 'sage', 'Click anywhere else on the tile to open the project detail and info pane')
      ),
      // 4. Collections
      this.page(
        this.mock(`<span class="ht-mock-title">Mug Set</span><span class="ht-mock-value">· 4 pieces</span>`, [
          this.row('cup', 'cobalt', 'Blue mug', 'Glazing'),
          this.row('cup', 'cobalt', 'Speckled mug', 'Glazing'),
          this.row('split', 'terracotta', 'Remove & Create Project', '', { chevron: false, cls: 'is-highlight' }),
        ]),
        'Collections & Batches',
        this.tip('stack', 'cobalt', 'Create a collection to batch multiple pieces sharing the same clay body')
        + this.tip('split', 'terracotta', 'Need to separate one? Open the collection, click <b>Edit</b>, then <b>Remove & Create Project</b> to split it out')
        + this.tip('pencil', 'sage', 'Each item keeps all the shared details (clay, studio, and glazes) when separated')
        + this.tip('arrowRight', 'terracotta', 'Move pieces to the next stage individually or advance the entire collection at once')
      ),
      // 5. Combine
      this.page(
        this.mock(`<span class="ht-mock-add">${UI.icon('plus', 13)} Add</span>`, [
          this.row('', '', 'New Piece', '', { chevron: false }),
          this.row('', '', 'New Collection', '', { chevron: false }),
          this.row('stack', 'cobalt', 'Combine into Collection', '', { chevron: false, cls: 'is-highlight' }),
        ]),
        'Combine into Collections',
        this.tip('check', 'cobalt', 'Choose <b>Combine into Collection</b> from the Add menu on Projects, then select the projects to combine')
        + this.tip('sliders', 'sage', 'Shared properties like clay body stay at the collection level, differences are tracked per item')
        + this.tip('photo', 'cobalt', 'All photos, glazes, and stage history are preserved when combining')
      ),
      // 6. Custom stages
      this.page(
        this.mock(gearHead('Edit Stages'), [
          this.row('grip', 'text-tertiary', 'Greenware', this.ic('eye', 14), { chevron: false }),
          this.row('grip', 'text-tertiary', 'Bisque Fire', this.ic('eye', 14), { chevron: false }),
          this.row('grip', 'text-tertiary', 'Trimming', this.ic('eye', 14), { chevron: false }),
          this.row('grip', 'text-tertiary', 'Drying', this.ic('eyeOff', 14), { chevron: false, cls: 'is-muted' }),
        ]),
        'Custom Stages',
        this.tip('plus', 'cobalt', 'Add custom stages like Trimming, Drying, or Sanding to match your workflow')
        + this.tip('eyeOff', 'terracotta', 'Hide stages you don’t use, hidden stages are skipped when advancing')
        + this.tip('pencil', 'sage', 'Rename any stage, your data stays safe since the original name is preserved')
        + this.tip('grip', 'cobalt', 'Use the arrows to reorder stages. Find it in Settings › Edit Stages')
      ),
      // 7. Glazes
      this.page(
        this.mock(`<span class="ht-mock-title">Glazes</span>`, [
          this.row('palette', 'sage', 'Celadon<small>Amaco</small>'),
          this.row('palette', 'terracotta', 'Shino<small>Laguna</small>'),
          this.row('palette', 'cobalt', 'Tenmoku<small>Coyote</small>'),
        ], { headerRight: `<span class="ht-mock-add">${UI.icon('plus', 13)} Glaze</span>` }),
        'Creating Glazes',
        this.tip('plus', 'cobalt', 'Click <b>+ Glaze</b> on the Glazes page to add a glaze to your library')
        + this.tip('brush', 'terracotta', 'Log the brand, firing range, cone temp, and whether it’s food safe')
        + this.tip('list', 'sage', 'Add recipe components to keep track of custom glaze formulas')
        + this.tip('photo', 'cobalt', 'Set a display photo so you can quickly identify each glaze')
      ),
      // 8. Combinations
      this.page(
        this.mock(`<span class="ht-seg"><span>Glazes</span><span class="is-on">Combinations</span></span>`, [
          this.row('', '', 'Celadon + Shino<small>3 pieces</small>', '', { lead: '<span class="ht-dots"><i></i><i></i></span>' }),
          this.row('', '', 'Tenmoku + Oribe<small>2 pieces</small>', '', { lead: '<span class="ht-dots"><i></i><i></i></span>' }),
        ]),
        'Glaze Combinations',
        this.tip('sparkles', 'cobalt', 'When a project uses multiple glazes, a glaze combination is automatically created')
        + this.tip('stack', 'terracotta', 'View all your attempts with the same glaze pairing in one place')
        + this.tip('compare', 'sage', 'Compare results across different clay bodies, methods, and firing temps')
        + this.tip('palette', 'cobalt', 'Find combinations on the Glazes page under the <b>Combinations</b> tab')
      ),
      // 9. Sharing
      this.page(
        this.mock(`<span class="ht-mock-title">Project Detail</span>`, [
          this.row('', '', 'Morning Bowl<small>Speckled Buff · Wheel Thrown</small>', '<span class="ht-pill">Glazing</span>', { chevron: false }),
        ], { headerRight: `<span class="ht-mock-share">${this.ic('share', 13)} Share</span>` }),
        'Sharing',
        this.tip('share', 'terracotta', 'Click <b>Share</b> on a project to post it to the Community')
        + this.tip('phone', 'cobalt', 'In the iPhone app you can also send any project, collection, or glaze as a link with a rich preview')
        + this.tip('people', 'sage', 'Pieces friends send you appear under the <b>Shared</b> filter on Projects')
        + this.tip('tray', 'terracotta', 'Use the menu on a shared piece to start tracking it in your own workflow')
      ),
      // 10. Action Button (iPhone)
      this.page(
        this.mock(gearHead('Action Button'), [
          this.row('bolt', 'orange', 'Shortcut'),
          this.row('camera', 'terracotta', 'Quick Capture Pottery', `<span style="color: var(--terracotta)">${UI.icon('check', 13)}</span>`, { chevron: false }),
        ]),
        'Action Button Shortcut',
        this.step(1, 'gear', 'text-tertiary', 'Open the <b>Settings</b> app on your iPhone')
        + this.step(2, 'phone', 'cobalt', 'Tap <b>Action Button</b>')
        + this.step(3, 'grid', 'purple', 'Select <b>Shortcut</b> from the list')
        + this.step(4, 'search', 'sage', 'Search for and select <b>Quick Capture Pottery</b>')
        + this.step(5, 'bolt', 'orange', 'Press and hold your Action Button anytime to snap a photo instantly!')
        + `<div class="ht-divider"></div>`
        + this.tip('mic', 'sage', 'You can also say “Quick Capture Pottery” to Siri'),
        'On iPhone, set up your Action Button to instantly capture pottery'
      ),
      // 11. Get started
      `<section class="ht-page ht-start">
        <img class="ht-start-icon" src="/app/icon.png" alt="" width="88" height="88">
        <h2 class="ht-title">Ready to Get Started?</h2>
        <p class="ht-sub">Click <b>Add</b> on Projects to add your first piece!</p>
        <button type="button" class="ht-start-btn" data-ht="start">
          <span style="color: var(--terracotta)">${UI.icon('plusCircle', 40)}</span>
          <span>Track every piece from start to finish</span>
        </button>
      </section>`,
    ];
  },

  open() {
    const pages = this.pages();
    let i = 0;
    const body = `<div class="ht">
      <div class="ht-dots-nav" role="tablist" aria-label="Tip pages">${pages.map((_, n) => `<button type="button" class="ht-dot" data-dot="${n}" aria-label="Tip ${n + 1} of ${pages.length}"></button>`).join('')}</div>
      <div class="ht-viewport">${pages.map((p, n) => `<div class="ht-slide" data-slide="${n}">${p}</div>`).join('')}</div>
      <div class="ht-footer">
        <button type="button" class="btn ht-back" data-ht="back">Back</button>
        <button type="button" class="btn btn-primary ht-next" data-ht="next">Next</button>
      </div>
    </div>`;
    if (window.Track) Track.event('web_helpful_tips_viewed');
    UI.sheet({
      title: 'Helpful Tips', body, cancelLabel: 'Close', size: 'large',
      onMount: (root, h) => {
        const show = (n) => {
          i = Math.max(0, Math.min(pages.length - 1, n));
          root.querySelectorAll('.ht-slide').forEach(s => { s.hidden = Number(s.dataset.slide) !== i; });
          root.querySelectorAll('.ht-dot').forEach(d => d.classList.toggle('is-on', Number(d.dataset.dot) === i));
          root.querySelector('.ht-back').hidden = i === 0;
          root.querySelector('.ht-next').textContent = i === pages.length - 1 ? 'Got It!' : 'Next';
          const v = root.querySelector('.ht-viewport'); if (v) v.scrollTop = 0;
        };
        root.onclick = (e) => {
          const dot = e.target.closest('[data-dot]');
          if (dot) return show(Number(dot.dataset.dot));
          const b = e.target.closest('[data-ht]');
          if (!b) return;
          if (b.dataset.ht === 'back') show(i - 1);
          else if (b.dataset.ht === 'next') { if (i === pages.length - 1) h.close(); else show(i + 1); }
          else if (b.dataset.ht === 'start') { h.close(); Router.navigate('#new-project'); }
        };
        root.addEventListener('keydown', (e) => {
          if (e.target.closest('input, textarea')) return;
          if (e.key === 'ArrowRight') show(i + 1);
          if (e.key === 'ArrowLeft') show(i - 1);
        });
        show(0);
      },
    });
  },
};

window.HelpfulTips = HelpfulTips;
