/**
 * @file Hook for global overlays (modal registry + confirm dialog).
 */
import { useStore } from '../store/createStore.js';
import { closeModal, overlayStore, resolveConfirm } from '../store/overlayStore.js';

const selectOverlays = (s) => s;

/**
 * Used by AppOverlays. Other code opens overlays by calling `openModal` /
 * `confirmDialog` from the overlay store directly.
 * @returns {{ modal: { name: string, props: object }|null, confirm: object|null,
 *   closeModal: typeof closeModal, resolveConfirm: typeof resolveConfirm }}
 */
export function useOverlays() {
  const { modal, confirm } = useStore(overlayStore, selectOverlays);
  return { modal, confirm, closeModal, resolveConfirm };
}
