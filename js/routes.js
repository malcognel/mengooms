// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=aaaeba72ab';
import { ProjectsView } from './views/projects.js?v=aaaeba72ab';
import { ProjectDetailView } from './views/project-detail.js?v=aaaeba72ab';
import { CollectionDetailView } from './views/collection-detail.js?v=aaaeba72ab';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=aaaeba72ab';
import { ClaysView } from './views/clays.js?v=aaaeba72ab';
import { GlazesView } from './views/glazes.js?v=aaaeba72ab';
import { GlazeDetailView } from './views/glaze-detail.js?v=aaaeba72ab';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=aaaeba72ab';
import { CommunityView } from './views/community.js?v=aaaeba72ab';
import { SettingsView, KilnsView } from './views/settings.js?v=aaaeba72ab';
import { AdminView } from './views/admin.js?v=aaaeba72ab';
import { BackupsView } from './views/backups.js?v=aaaeba72ab';
import { FormsView } from './views/forms-page.js?v=aaaeba72ab';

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
