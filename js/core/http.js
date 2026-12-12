// Request gateway. Every call to the backend goes through `rest`, so swapping the mock for a real
// PostgREST endpoint means replacing this one function.
import { server } from '../mock/server.js?v=03df5b6e7d';
import { Auth } from './auth.js?v=03df5b6e7d';

/** The caller's community identity (the account id), sent as the x-app-user-id header. */
let appUserId = '';
export const setAppUserId = (id) => { appUserId = id; };

/**
 * rest('table?col=eq.x&select=a,b', { method, body, headers }) → parsed JSON or null.
 * Throws Error('Request failed (status)') with `.status` set, like the hosted client.
 */
export async function rest(path, { method = 'GET', body, headers = {} } = {}) {
  try {
    return await server.handle(path, { method, body, headers, ctx: { userId: Auth.userId(), appUserId } });
  } catch (e) {
    const err = new Error(e.status ? `Request failed (${e.status})` : e.message);
    err.status = e.status;
    err.detail = e.message;
    err.code = e.code;
    if (!navigator.onLine || e instanceof TypeError) err.offline = true;
    throw err;
  }
}
