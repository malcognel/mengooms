// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=ef73846cbc';
import { ProjectsView } from './views/projects.js?v=ef73846cbc';
import { ProjectDetailView } from './views/project-detail.js?v=ef73846cbc';
import { CollectionDetailView } from './views/collection-detail.js?v=ef73846cbc';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=ef73846cbc';
import { ClaysView } from './views/clays.js?v=ef73846cbc';
import { GlazesView } from './views/glazes.js?v=ef73846cbc';
import { GlazeDetailView } from './views/glaze-detail.js?v=ef73846cbc';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=ef73846cbc';
import { CommunityView } from './views/community.js?v=ef73846cbc';
import { SettingsView, KilnsView } from './views/settings.js?v=ef73846cbc';
import { AdminView } from './views/admin.js?v=ef73846cbc';
import { BackupsView } from './views/backups.js?v=ef73846cbc';
import { FormsView } from './views/forms-page.js?v=ef73846cbc';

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
