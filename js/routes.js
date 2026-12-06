// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=fd6302d638';
import { ProjectsView } from './views/projects.js?v=fd6302d638';
import { ProjectDetailView } from './views/project-detail.js?v=fd6302d638';
import { CollectionDetailView } from './views/collection-detail.js?v=fd6302d638';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=fd6302d638';
import { ClaysView } from './views/clays.js?v=fd6302d638';
import { GlazesView } from './views/glazes.js?v=fd6302d638';
import { GlazeDetailView } from './views/glaze-detail.js?v=fd6302d638';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=fd6302d638';
import { CommunityView } from './views/community.js?v=fd6302d638';
import { SettingsView, KilnsView } from './views/settings.js?v=fd6302d638';
import { AdminView } from './views/admin.js?v=fd6302d638';
import { BackupsView } from './views/backups.js?v=fd6302d638';
import { FormsView } from './views/forms-page.js?v=fd6302d638';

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
