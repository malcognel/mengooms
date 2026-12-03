// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=dd58a99715';
import { ProjectsView } from './views/projects.js?v=dd58a99715';
import { ProjectDetailView } from './views/project-detail.js?v=dd58a99715';
import { CollectionDetailView } from './views/collection-detail.js?v=dd58a99715';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=dd58a99715';
import { ClaysView } from './views/clays.js?v=dd58a99715';
import { GlazesView } from './views/glazes.js?v=dd58a99715';
import { GlazeDetailView } from './views/glaze-detail.js?v=dd58a99715';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=dd58a99715';
import { CommunityView } from './views/community.js?v=dd58a99715';
import { SettingsView, KilnsView } from './views/settings.js?v=dd58a99715';
import { AdminView } from './views/admin.js?v=dd58a99715';
import { BackupsView } from './views/backups.js?v=dd58a99715';
import { FormsView } from './views/forms-page.js?v=dd58a99715';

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
