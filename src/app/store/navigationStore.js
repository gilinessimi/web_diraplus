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
  const hash = `#/${screen}${param !== null && param !== undefined ? `/${encodeURIComponent(param)}` : ''}`;
  if (globalThis.location && globalThis.location.hash !== hash) {
    globalThis.location.hash = hash;
  } else {
    navigationStore.setState({ screen, param: param === null || param === undefined ? null : String(param) });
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
  navigate(target?.screen && !['login', 'register'].includes(target.screen) ? target.screen : 'home', target?.param ?? null);
}
