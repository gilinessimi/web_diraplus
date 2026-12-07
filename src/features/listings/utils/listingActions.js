/**
 * @file Listing actions for the detail modal: what may the viewer do, and applying.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';

/**
 * Decides which main button the listing details show (pure function - no React, no store).
 *  - 'login':  a guest must log in first;
 *  - 'edit':   the lead who manages this listing;
 *  - 'cancel': the viewer registered and was not approved yet;
 *  - 'apply':  a roommate from another apartment, and the room is still open;
 *  - null:     no button.
 * @param {{ listing: object, isAuthenticated: boolean, role: string, ownApartment: boolean }} options
 * @returns {'login'|'edit'|'cancel'|'apply'|null}
 */
export function getListingAction({ listing, isAuthenticated, role, ownApartment }) {
  if (!isAuthenticated) return 'login';
  if (listing.canManage) return 'edit';

  const myApplication = listing.myApplication;
  if (myApplication) {
    return myApplication.status === 'approved' ? null : 'cancel';
  }

  if (role === 'roommate' && listing.status === 'open' && !ownApartment) return 'apply';
  return null;
}

/**
 * Asks for confirmation and registers the user for a room.
 * @param {object} listing
 */
export async function confirmApplyToListing(listing) {
  const ok = await confirmDialog({
    title: 'הרשמה לחדר',
    message: `להירשם ל"${listing.title}"? ההרשמה תישלח לאחראי/ת הדירה.`,
    confirmLabel: 'הרשמה',
  });
  if (ok) await apiActions.applyToListing(listing.id);
}
