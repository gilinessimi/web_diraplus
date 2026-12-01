/**
 * @file UI preferences (theme) persisted in localStorage under `diraplus.preferences`.
 * The same key is read by an inline script in index.html to avoid a theme flash.
 */
import { createStore } from './createStore.js';
import { readJson, STORAGE_KEYS, writeJson } from '../../services/storage.js';

/** @typedef {'light'|'dark'} Theme */

/** @returns {Theme} Saved theme, or the OS preference on first visit. */
function initialTheme() {
  const saved = readJson(STORAGE_KEYS.PREFERENCES, {}).theme;
  if (saved === 'light' || saved === 'dark') return saved;
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const preferencesStore = createStore({ theme: initialTheme() });

/**
 * Applies the theme class on <html> (Tailwind `darkMode: 'class'`).
 * @param {Theme} theme
 */
export function applyTheme(theme) {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

/**
 * Sets and persists the theme.
 * @param {Theme} theme
 */
export function setTheme(theme) {
  preferencesStore.setState({ theme });
  writeJson(STORAGE_KEYS.PREFERENCES, { ...readJson(STORAGE_KEYS.PREFERENCES, {}), theme });
  applyTheme(theme);
}

/** Toggles between light and dark. */
export function toggleTheme() {
  setTheme(preferencesStore.getState().theme === 'dark' ? 'light' : 'dark');
}
