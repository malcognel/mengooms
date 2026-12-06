// Entry point: boot services, register routes, start the router.
import { server } from './mock/server.js?v=3530a3391a';
import { Auth } from './core/auth.js?v=3530a3391a';
import { Prefs } from './core/prefs.js?v=3530a3391a';
import { Identity } from './core/identity.js?v=3530a3391a';
import { Router, LANDING } from './core/router.js?v=3530a3391a';
import { Shell } from './ui/shell.js?v=3530a3391a';
import { enableSelectSearch } from './ui/overlay.js?v=3530a3391a';
import { initContextMenu } from './ui/context-menu.js?v=3530a3391a';
import { FolderBackup } from './core/folder-backup.js?v=3530a3391a';
import { DriveSync } from './core/drive-sync.js?v=3530a3391a';
import { registerRoutes } from './routes.js?v=3530a3391a';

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
  initContextMenu();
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
