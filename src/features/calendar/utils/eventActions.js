/**
 * @file Calendar actions that first ask the user to confirm, then call the store.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';

/**
 * Asks for confirmation and deletes a calendar event.
 * @param {object} calendarEvent
 */
export async function confirmDeleteEvent(calendarEvent) {
  const ok = await confirmDialog({
    title: 'מחיקת אירוע',
    message: `למחוק את "${calendarEvent.title}" מהיומן?`,
    confirmLabel: 'מחיקה',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteEvent(calendarEvent.id);
}
