/**
 * @file Toast notifications store. Usable from React (via `useToast`) and from
 * plain modules (store actions) through the exported {@link toast} helpers.
 */
import { createStore } from './createStore.js';

/** @typedef {'success'|'error'|'info'|'warning'} ToastType */
/** @typedef {{ id: number, type: ToastType, message: string, duration: number }} Toast */

const MAX_TOASTS = 4;
const DEFAULT_DURATION = { success: 3500, info: 4000, warning: 5000, error: 6000 };

/** @type {import('./createStore.js').Store<{ toasts: Toast[] }>} */
export const toastStore = createStore({ toasts: [] });

let nextId = 1;
const timers = new Map();

/**
 * Removes a toast.
 * @param {number} id
 */
export function dismissToast(id) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  toastStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}

/**
 * Shows a toast. Identical messages already on screen are not duplicated.
 * @param {{ type?: ToastType, message: string, duration?: number }} options
 * @returns {number} Toast id.
 */
export function showToast({ type = 'info', message, duration }) {
  const existing = toastStore.getState().toasts.find((t) => t.message === message && t.type === type);
  if (existing) return existing.id;

  const id = nextId++;
  const toastItem = { id, type, message, duration: duration ?? DEFAULT_DURATION[type] };
  toastStore.setState((s) => {
    const toasts = [...s.toasts, toastItem];
    // Only the newest MAX_TOASTS stay on screen. Stop the timers of the old ones we drop.
    const droppedCount = toasts.length - MAX_TOASTS;
    for (let i = 0; i < droppedCount; i += 1) {
      clearTimeout(timers.get(toasts[i].id));
      timers.delete(toasts[i].id);
    }
    return { toasts: toasts.slice(-MAX_TOASTS) };
  });
  if (toastItem.duration > 0) timers.set(id, setTimeout(() => dismissToast(id), toastItem.duration));
  return id;
}

/** Shorthand helpers for non-React code. */
export const toast = {
  /** @param {string} message */
  success: (message) => showToast({ type: 'success', message }),
  /** @param {string} message */
  error: (message) => showToast({ type: 'error', message }),
  /** @param {string} message */
  info: (message) => showToast({ type: 'info', message }),
  /** @param {string} message */
  warning: (message) => showToast({ type: 'warning', message }),
};
