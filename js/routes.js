// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=e0044cc15e';
import { ProjectsView } from './views/projects.js?v=e0044cc15e';
import { ProjectDetailView } from './views/project-detail.js?v=e0044cc15e';
import { CollectionDetailView } from './views/collection-detail.js?v=e0044cc15e';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=e0044cc15e';
import { ClaysView } from './views/clays.js?v=e0044cc15e';
import { GlazesView } from './views/glazes.js?v=e0044cc15e';
import { GlazeDetailView } from './views/glaze-detail.js?v=e0044cc15e';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=e0044cc15e';
import { CommunityView } from './views/community.js?v=e0044cc15e';
import { SettingsView, KilnsView } from './views/settings.js?v=e0044cc15e';
import { AdminView } from './views/admin.js?v=e0044cc15e';
import { BackupsView } from './views/backups.js?v=e0044cc15e';
import { FormsView } from './views/forms-page.js?v=e0044cc15e';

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
