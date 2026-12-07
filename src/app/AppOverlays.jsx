import { lazy, Suspense } from 'react';
import { ConfirmDialog } from '../shared/components/ConfirmDialog.jsx';
import { Toaster } from '../shared/components/Toaster.jsx';
import { useOverlays } from './hooks/useOverlays.js';

/**
 * Modal registry: name -> lazily loaded component, opened with `openModal(name, props)`.
 * Each modal receives its props plus `onClose`.
 * @type {Record<string, React.ComponentType<any>>}
 */
export const MODAL_REGISTRY = {
  listingDetail: lazy(() => import('../features/listings/components/ListingDetailModal.jsx')),
  expenseForm: lazy(() => import('../features/expenses/components/ExpenseFormModal.jsx')),
  eventForm: lazy(() => import('../features/calendar/components/EventFormModal.jsx')),
  listingForm: lazy(() => import('../features/lead/components/ListingFormModal.jsx')),
};

/**
 * Renders all global overlays: the active modal, the confirm dialog and toasts.
 * @returns {JSX.Element}
 */
export function AppOverlays() {
  const { modal, confirm, closeModal, resolveConfirm } = useOverlays();
  const ActiveModal = modal ? MODAL_REGISTRY[modal.name] : null;

  return (
    <>
      {ActiveModal && (
        <Suspense fallback={null}>
          {/* A new key = a new component. Opening the same modal with other props
              (e.g. another expense) starts it again with a fresh, empty form state. */}
          <ActiveModal key={`${modal.name}:${JSON.stringify(modal.props)}`} {...modal.props} onClose={closeModal} />
        </Suspense>
      )}
      <ConfirmDialog options={confirm} onResolve={resolveConfirm} />
      <Toaster />
    </>
  );
}
