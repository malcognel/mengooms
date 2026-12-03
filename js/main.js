// Entry point: boot services, register routes, start the router.
import { server } from './mock/server.js?v=bb8823e937';
import { Auth } from './core/auth.js?v=bb8823e937';
import { Prefs } from './core/prefs.js?v=bb8823e937';
import { Identity } from './core/identity.js?v=bb8823e937';
import { Router, LANDING } from './core/router.js?v=bb8823e937';
import { Shell } from './ui/shell.js?v=bb8823e937';
import { enableSelectSearch } from './ui/overlay.js?v=bb8823e937';
import { FolderBackup } from './core/folder-backup.js?v=bb8823e937';
import { DriveSync } from './core/drive-sync.js?v=bb8823e937';
import { registerRoutes } from './routes.js?v=bb8823e937';

const PUBLIC_SHELL_HIDDEN = ['#login'];

async function loadAccountState() {
  await Identity.init();
  await Prefs.init();
}

async function boot() {
  await server.init();
  // A session can outlive its account (deleted or disabled by an administrator): sign out quietly.
  if (Auth.isLoggedIn() && !(await Auth.me())) Auth.signOut();
  await loadAccountState();
  Shell.init();
  enableSelectSearch();
  FolderBackup.install();
  DriveSync.install();
  registerRoutes(Router);

  Router.onShow = (route) => {
    if (PUBLIC_SHELL_HIDDEN.includes(route)) Shell.hide();
    else Shell.show();
  };
  Router.onRoute = (route) => Shell.setActive(route);

  // Signing in or out swaps the account state under the app, so reload it and go to the right screen.
  Auth.onChange(async () => {
    await loadAccountState();
    window.location.hash = Auth.isLoggedIn() ? LANDING : '#login';
    Router.resolve();
  });

  await Router.start();
}

boot();
