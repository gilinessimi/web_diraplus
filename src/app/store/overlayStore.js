/**
 * @file Global overlays: one active modal (by registry name) and a promise-based
 * confirmation dialog. Rendered by `AppOverlays.jsx`.
 */
import { createStore } from './createStore.js';
import { navigationStore } from './navigationStore.js';

/**
 * @typedef {{ title: string, message?: string, confirmLabel?: string, cancelLabel?: string, tone?: 'danger'|'primary' }} ConfirmOptions
 */

export const overlayStore = createStore({
  /** @type {{ name: string, props: object } | null} */
  modal: null,
  /** @type {(ConfirmOptions & { resolve: (ok: boolean) => void }) | null} */
  confirm: null,
});

/**
 * Opens a registered modal.
 * @param {string} name - Key in the AppOverlays modal registry.
 * @param {object} [props]
 */
export function openModal(name, props = {}) {
  overlayStore.setState({ modal: { name, props } });
}

/** Closes the active modal. */
export function closeModal() {
  overlayStore.setState({ modal: null });
}

// A modal belongs to the screen it was opened on: moving to another screen closes it.
let lastScreen = navigationStore.getState().screen;
navigationStore.subscribe(() => {
  const { screen } = navigationStore.getState();
  if (screen === lastScreen) return;
  lastScreen = screen;
  if (overlayStore.getState().modal) closeModal();
});

/**
 * Asks the user to confirm an action.
 * @param {ConfirmOptions} options
 * @returns {Promise<boolean>} Resolves true when confirmed.
 * @example if (await confirmDialog({ title: 'למחוק?', tone: 'danger' })) { ... }
 */
export function confirmDialog(options) {
  overlayStore.getState().confirm?.resolve(false);
  return new Promise((resolve) => {
    overlayStore.setState({ confirm: { ...options, resolve } });
  });
}

/**
 * Settles the pending confirmation.
 * @param {boolean} ok
 */
export function resolveConfirm(ok) {
  const pending = overlayStore.getState().confirm;
  overlayStore.setState({ confirm: null });
  pending?.resolve(ok);
}
