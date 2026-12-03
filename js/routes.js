// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=d8bbe9896d';
import { ProjectsView } from './views/projects.js?v=d8bbe9896d';
import { ProjectDetailView } from './views/project-detail.js?v=d8bbe9896d';
import { CollectionDetailView } from './views/collection-detail.js?v=d8bbe9896d';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=d8bbe9896d';
import { ClaysView } from './views/clays.js?v=d8bbe9896d';
import { GlazesView } from './views/glazes.js?v=d8bbe9896d';
import { GlazeDetailView } from './views/glaze-detail.js?v=d8bbe9896d';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=d8bbe9896d';
import { CommunityView } from './views/community.js?v=d8bbe9896d';
import { SettingsView, KilnsView } from './views/settings.js?v=d8bbe9896d';
import { AdminView } from './views/admin.js?v=d8bbe9896d';
import { BackupsView } from './views/backups.js?v=d8bbe9896d';
import { FormsView } from './views/forms-page.js?v=d8bbe9896d';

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
