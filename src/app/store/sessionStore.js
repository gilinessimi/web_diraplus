/**
 * @file Authentication session state (token + current user), persisted in localStorage.
 * Pure state & persistence only - the login/logout flows live in `authActions.js`.
 */
import { createStore } from './createStore.js';
import { readJson, removeItem, STORAGE_KEYS, writeJson } from '../../services/storage.js';

/**
 * @typedef {object} SessionState
 * @property {string|null} token
 * @property {string|null} expiresAt
 * @property {object|null} user - Public user (no password).
 */

/** @returns {SessionState} Restored session, discarding expired tokens. */
function restoreSession() {
  const saved = readJson(STORAGE_KEYS.SESSION, null);
  if (saved?.token && saved.expiresAt && Date.parse(saved.expiresAt) > Date.now()) {
    return { token: saved.token, expiresAt: saved.expiresAt, user: saved.user ?? null };
  }
  if (saved) removeItem(STORAGE_KEYS.SESSION);
  return { token: null, expiresAt: null, user: null };
}

export const sessionStore = createStore(restoreSession());

/**
 * Stores a new session (after login / register).
 * @param {{ token: string, expiresAt: string, user: object }} session
 */
export function setSession({ token, expiresAt, user }) {
  sessionStore.setState({ token, expiresAt, user });
  writeJson(STORAGE_KEYS.SESSION, { token, expiresAt, user });
}

/**
 * Refreshes the cached user (e.g. after bootstrap returned fresh role/apartment).
 * @param {object} user
 */
export function updateSessionUser(user) {
  const { token, expiresAt } = sessionStore.getState();
  if (!token) return;
  sessionStore.setState({ user });
  writeJson(STORAGE_KEYS.SESSION, { token, expiresAt, user });
}

/** Clears the session (logout / expiry). */
export function clearSession() {
  sessionStore.setState({ token: null, expiresAt: null, user: null });
  removeItem(STORAGE_KEYS.SESSION);
}

/** @returns {string|null} Current bearer token (used by api.js). */
export const getToken = () => sessionStore.getState().token;
