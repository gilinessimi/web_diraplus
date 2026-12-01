/**
 * @file Cancelling a room registration after a confirmation dialog.
 * Used by My Area, the listing details and the lead's applicants panel.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';

/**
 * Asks for confirmation, then cancels the registration - by application id
 * (My Area, lead panel) or by listing id (listing details).
 * @param {{ applicationId?: number, listingId?: number, title: string, byManager?: boolean }} options
 * @returns {Promise<boolean>} True when the registration was cancelled.
 */
export async function confirmCancelApplication({ applicationId, listingId, title, byManager = false }) {
  const ok = await confirmDialog({
    title: 'ביטול הרשמה',
    message: byManager ? `לבטל את ההרשמה של המועמד/ת ל"${title}"?` : `לבטל את ההרשמה ל"${title}"?`,
    confirmLabel: 'ביטול ההרשמה',
    cancelLabel: 'חזרה',
    tone: 'danger',
  });
  if (!ok) return false;
  const result = applicationId ? await apiActions.cancelApplication(applicationId) : await apiActions.cancelApplicationForListing(listingId);
  return result.ok;
}
