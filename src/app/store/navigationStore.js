/**
 * @file Hash-based navigation (`#/screen/param`). Works on static hosting
 * (Vercel) without rewrite rules and supports the browser back button.
 */
import { createStore } from './createStore.js';

/**
 * @typedef {{ screen: string, param: string|null }} Route
 */

/**
 * Parses `location.hash` into a route.
 * @param {string} hash - e.g. "#/listings/5"
 * @returns {Route}
 */
export function parseHash(hash) {
  const [screen, param] = String(hash || '').replace(/^#\/?/, '').split('/');
  return { screen: screen || 'home', param: param ? decodeURIComponent(param) : null };
}

const currentHash = () => globalThis.location?.hash ?? '';
const AUTH_SCREENS = ['login', 'register'];

export const navigationStore = createStore({ ...parseHash(currentHash()), redirectAfterLogin: null });

if (typeof globalThis.addEventListener === 'function') {
  globalThis.addEventListener('hashchange', () => {
    navigationStore.setState(parseHash(currentHash()));
    globalThis.scrollTo?.({ top: 0, behavior: 'smooth' });
  });
}

/**
 * Navigates to a screen.
 * @param {string} screen
 * @param {string|number|null} [param]
 */
export function navigate(screen, param = null) {
  const hasParam = param !== null && param !== undefined;
  let hash = `#/${screen}`;
  if (hasParam) hash += `/${encodeURIComponent(param)}`;

  if (globalThis.location && globalThis.location.hash !== hash) {
    // Changing the hash fires 'hashchange', and the listener above updates the store.
    globalThis.location.hash = hash;
  } else {
    // Same hash (or no browser, e.g. in tests): update the store ourselves.
    navigationStore.setState({ screen, param: hasParam ? String(param) : null });
  }
}

/**
 * Remembers a protected route so we can return to it after login.
 * @param {Route|null} route
 */
export function setRedirectAfterLogin(route) {
  navigationStore.setState({ redirectAfterLogin: route });
}

/**
 * Navigates to the remembered route (or home) and clears it.
 */
export function navigateAfterLogin() {
  const target = navigationStore.getState().redirectAfterLogin;
  navigationStore.setState({ redirectAfterLogin: null });

  // Going back to the login / register screen makes no sense after logging in.
  const canReturn = target?.screen && !AUTH_SCREENS.includes(target.screen);
  if (canReturn) navigate(target.screen, target.param ?? null);
  else navigate('home');
}
