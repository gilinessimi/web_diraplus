/**
 * @file Safe `localStorage` wrapper (works in private mode, SSR and Node tests).
 */
export const STORAGE_KEYS = Object.freeze({
  SESSION: 'diraplus.session',
  PREFERENCES: 'diraplus.preferences',
});

/** @returns {Storage|null} */
function getStorage() {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Reads and JSON-parses a value.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function readJson(key, fallback) {
  try {
    const raw = getStorage()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * JSON-serialises and stores a value (silently ignores quota/private-mode errors).
 * @param {string} key
 * @param {unknown} value
 */
export function writeJson(key, value) {
  try {
    getStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

/** @param {string} key */
export function removeItem(key) {
  try {
    getStorage()?.removeItem(key);
  } catch {
    /* ignore */
  }
}
