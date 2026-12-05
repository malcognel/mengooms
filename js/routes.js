// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=2c846fbbac';
import { ProjectsView } from './views/projects.js?v=2c846fbbac';
import { ProjectDetailView } from './views/project-detail.js?v=2c846fbbac';
import { CollectionDetailView } from './views/collection-detail.js?v=2c846fbbac';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=2c846fbbac';
import { ClaysView } from './views/clays.js?v=2c846fbbac';
import { GlazesView } from './views/glazes.js?v=2c846fbbac';
import { GlazeDetailView } from './views/glaze-detail.js?v=2c846fbbac';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=2c846fbbac';
import { CommunityView } from './views/community.js?v=2c846fbbac';
import { SettingsView, KilnsView } from './views/settings.js?v=2c846fbbac';
import { AdminView } from './views/admin.js?v=2c846fbbac';
import { BackupsView } from './views/backups.js?v=2c846fbbac';
import { FormsView } from './views/forms-page.js?v=2c846fbbac';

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
