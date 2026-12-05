// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=e5b3e1baca';
import { ProjectsView } from './views/projects.js?v=e5b3e1baca';
import { ProjectDetailView } from './views/project-detail.js?v=e5b3e1baca';
import { CollectionDetailView } from './views/collection-detail.js?v=e5b3e1baca';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=e5b3e1baca';
import { ClaysView } from './views/clays.js?v=e5b3e1baca';
import { GlazesView } from './views/glazes.js?v=e5b3e1baca';
import { GlazeDetailView } from './views/glaze-detail.js?v=e5b3e1baca';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=e5b3e1baca';
import { CommunityView } from './views/community.js?v=e5b3e1baca';
import { SettingsView, KilnsView } from './views/settings.js?v=e5b3e1baca';
import { AdminView } from './views/admin.js?v=e5b3e1baca';
import { BackupsView } from './views/backups.js?v=e5b3e1baca';
import { FormsView } from './views/forms-page.js?v=e5b3e1baca';

export function registerRoutes(router) {
  router.register('#login', LoginView);
  router.register('#community', CommunityView);
  router.register('#projects', ProjectsView);
  router.register('#project', ProjectDetailView);
  router.register('#collection', CollectionDetailView);
  router.register('#new-project', ProjectFormView);
  router.register('#edit-project', ProjectFormView);
  router.register('#new-collection', CollectionFormView);
  router.register('#edit-collection', CollectionFormView);
  router.register('#clays', ClaysView);
  router.register('#glazes', GlazesView);
  router.register('#glaze', GlazeDetailView);
  router.register('#glaze-components', GlazeComponentsView);
  router.register('#clay-costs', ClayCostsView);
  router.register('#edit-stages', EditStagesView);
  router.register('#forms', FormsView);
  router.register('#settings', SettingsView);
  router.register('#kilns', KilnsView);
  router.register('#admin', AdminView);
  router.register('#backups', BackupsView);
}
