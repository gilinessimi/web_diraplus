/**
 * @file Hook for global overlays (modal registry + confirm dialog).
 */
import { useStore } from '../store/createStore.js';
import { closeModal, confirmDialog, openModal, overlayStore, resolveConfirm } from '../store/overlayStore.js';

const selectOverlays = (s) => s;

/**
 * @returns {{ modal: { name: string, props: object }|null, confirm: object|null,
 *   openModal: typeof openModal, closeModal: typeof closeModal,
 *   confirmDialog: typeof confirmDialog, resolveConfirm: typeof resolveConfirm }}
 */
export function useOverlays() {
  const { modal, confirm } = useStore(overlayStore, selectOverlays);
  return { modal, confirm, openModal, closeModal, confirmDialog, resolveConfirm };
}
