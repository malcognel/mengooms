// Route table: one entry per hash route. Views are loaded here so main.js stays small.
import { LoginView } from './views/login.js?v=bb8823e937';
import { ProjectsView } from './views/projects.js?v=bb8823e937';
import { ProjectDetailView } from './views/project-detail.js?v=bb8823e937';
import { CollectionDetailView } from './views/collection-detail.js?v=bb8823e937';
import { ProjectFormView, CollectionFormView } from './views/piece-form.js?v=bb8823e937';
import { ClaysView } from './views/clays.js?v=bb8823e937';
import { GlazesView } from './views/glazes.js?v=bb8823e937';
import { GlazeDetailView } from './views/glaze-detail.js?v=bb8823e937';
import { GlazeComponentsView, ClayCostsView, EditStagesView } from './views/library-pages.js?v=bb8823e937';
import { CommunityView } from './views/community.js?v=bb8823e937';
import { SettingsView, KilnsView } from './views/settings.js?v=bb8823e937';
import { AdminView } from './views/admin.js?v=bb8823e937';
import { BackupsView } from './views/backups.js?v=bb8823e937';
import { FormsView } from './views/forms-page.js?v=bb8823e937';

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
