import { Button } from './ui/Button.jsx';
import { Modal } from './ui/Modal.jsx';

/**
 * Generic confirmation dialog driven by `confirmDialog()` from the overlay store.
 * It is built on Modal, so when it opens above a form modal, Escape closes only this dialog.
 * @param {{ options: import('../../app/store/overlayStore.js').ConfirmOptions | null, onResolve: (ok: boolean) => void }} props
 * @returns {JSX.Element}
 */
export function ConfirmDialog({ options, onResolve }) {
  return (
    <Modal
      open={Boolean(options)}
      onClose={() => onResolve(false)}
      title={options?.title ?? ''}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onResolve(false)}>
            {options?.cancelLabel ?? 'ביטול'}
          </Button>
          <Button variant={options?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => onResolve(true)}>
            {options?.confirmLabel ?? 'אישור'}
          </Button>
        </>
      }
    >
      {options?.message && <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{options.message}</p>}
    </Modal>
  );
}
