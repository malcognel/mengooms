// Community placeholder. The real feed is multi-user and is built later (internal-only build).
import { emptyHtml, mount } from './support.js?v=d5a6eaf55c';

export const CommunityView = {
  render() {
    const host = mount('community', { narrow: true });
    host.innerHTML = `<div class="page-header"><h1 class="page-title">Community</h1></div>${emptyHtml({
      icon: 'people',
      title: 'Coming later',
      text: 'Community needs more than one user. This build is internal, so it stays off until multi-user is added.',
      action: '<a class="btn btn-primary btn-sm" href="#projects">Go to Projects</a>',
    })}`;
  },
};
