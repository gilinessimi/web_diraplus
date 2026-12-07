/**
 * @file "My Area" apartment actions that first ask the user to confirm.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';

/**
 * A roommate leaves the apartment (a lead must hand over the role first).
 * @param {object|null} apartment
 */
export async function confirmLeaveApartment(apartment) {
  const ok = await confirmDialog({
    title: 'עזיבת הדירה',
    message: `לעזוב את "${apartment?.name}"? ההוצאות שרשמת יישארו בחישוב החובות של הדירה.`,
    confirmLabel: 'עזיבה',
    tone: 'danger',
  });
  if (ok) await apiActions.leaveApartment();
}
