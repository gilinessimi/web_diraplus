/**
 * @file One-time application initialisation (called from main.jsx before render):
 * wires the API layer to the session store, applies the theme and loads data.
 */
import { configureApi } from '../services/api.js';
import { getToken } from './store/sessionStore.js';
import { handleUnauthorized } from './store/authActions.js';
import { applyTheme, preferencesStore } from './store/preferencesStore.js';
import { apiActions } from './store/useApiStore.js';

let initialised = false;

/**
 * Idempotent bootstrapping of the client.
 * @returns {Promise<boolean>} Resolves when the initial data load settles.
 */
export function initApp() {
  if (initialised) return Promise.resolve(true);
  initialised = true;
  configureApi({ getToken, onUnauthorized: handleUnauthorized });
  applyTheme(preferencesStore.getState().theme);
  return apiActions.loadBootstrap();
}
