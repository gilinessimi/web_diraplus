/**
 * @file The lead's actions. Most first ask the user to confirm, then call the store.
 * Components only call these functions - they do not talk to the store themselves.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { toast } from '../../../app/store/toastStore.js';
import { confirmCancelApplication } from '../../applications/utils/confirmCancel.js';

/* ------------------------------------------------------------ applicants */

/**
 * Approves an applicant: they join the apartment and the listing is marked as filled.
 * @param {object} application
 */
export async function confirmApproveApplicant(application) {
  const ok = await confirmDialog({
    title: 'אישור מועמד/ת',
    message: `לאשר את ${application.applicant?.name} לחדר "${application.listing?.title}"? המועמד/ת יצורף/תצורף לדירה, המודעה תסומן כמאוישת וההרשמות של שאר המועמדים יבוטלו.`,
    confirmLabel: 'אישור',
  });
  if (ok) await apiActions.updateApplicationStatus(application.id, 'approved');
}

/**
 * Cancels an applicant's registration (asks first).
 * @param {object} application
 */
export function confirmCancelApplicant(application) {
  return confirmCancelApplication({ applicationId: application.id, title: application.listing?.title ?? '', byLead: true });
}

/* -------------------------------------------------------------- listings */

/**
 * Deletes a listing together with its applications, viewings and view data (asks first).
 * @param {object} listing
 */
export async function confirmDeleteListing(listing) {
  const ok = await confirmDialog({
    title: 'מחיקת מודעה',
    message: `למחוק את "${listing.title}"? יימחקו גם ${listing.applicationCount} הרשמות, ביקורי השוכרים ביומן ונתוני הצפיות של המודעה.`,
    confirmLabel: 'מחיקה לצמיתות',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteListing(listing.id);
}

/**
 * Switches a listing between "open" and "filled" (no confirmation - easy to undo).
 * @param {object} listing
 */
export function toggleListingStatus(listing) {
  const nextStatus = listing.status === 'open' ? 'filled' : 'open';
  return apiActions.updateListing(listing.id, { status: nextStatus });
}

/* --------------------------------------------------------------- members */

/**
 * Hands the lead role over to another roommate (asks first).
 * @param {number} apartmentId
 * @param {object} member
 */
export async function confirmTransferLead(apartmentId, member) {
  const ok = await confirmDialog({
    title: 'העברת תפקיד האחראי',
    message: `להעביר את תפקיד אחראי/ת הדירה ל${member.name}? את/ה תהפוך/י לשותף/ה רגיל/ה.`,
    confirmLabel: 'העברה',
  });
  if (ok) await apiActions.transferLead(apartmentId, member.id);
}

/**
 * Removes a roommate from the apartment (asks first).
 * @param {number} apartmentId
 * @param {object} member
 */
export async function confirmRemoveMember(apartmentId, member) {
  const ok = await confirmDialog({
    title: 'הסרת שותף/ה',
    message: `להסיר את ${member.name} מהדירה? החשבון שלו/ה יישאר, בלי דירה. ההוצאות שרשם/ה נשארות בחישוב החובות.`,
    confirmLabel: 'הסרה',
    tone: 'danger',
  });
  if (ok) await apiActions.removeMember(apartmentId, member.id);
}

/* ------------------------------------------------------------- apartment */

/**
 * Deletes the whole apartment and all its data (asks first).
 * @param {object} apartment
 */
export async function confirmDeleteApartment(apartment) {
  const ok = await confirmDialog({
    title: 'מחיקת הדירה',
    message: `למחוק את "${apartment.name}"? יימחקו כל המודעות, ההוצאות והאירועים של הדירה, וכל השותפים ינותקו ממנה. אי אפשר לבטל את הפעולה.`,
    confirmLabel: 'מחיקה לצמיתות',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteApartment(apartment.id);
}

/**
 * The registration link that pre-fills the invite code.
 * @param {string} inviteCode
 * @returns {string}
 */
export function buildInviteLink(inviteCode) {
  return `${window.location.origin}/#/register/${inviteCode}`;
}

/**
 * Copies text to the clipboard and shows a toast.
 * @param {string} text
 * @param {string} successMessage
 */
export async function copyToClipboard(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
  } catch {
    toast.error('ההעתקה נכשלה');
  }
}
