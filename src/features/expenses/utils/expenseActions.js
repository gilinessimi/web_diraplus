/**
 * @file Expense actions that first ask the user to confirm, then call the store.
 * Components only call these functions - they do not talk to the store themselves.
 */
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { formatCurrency } from '../../../utils/format.js';

/**
 * Asks for confirmation and deletes an expense.
 * @param {object} expense
 */
export async function confirmDeleteExpense(expense) {
  const ok = await confirmDialog({
    title: 'מחיקת הוצאה',
    message: `למחוק את "${expense.title}" (${formatCurrency(expense.amount)})? היתרות יחושבו מחדש.`,
    confirmLabel: 'מחיקה',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteExpense(expense.id);
}

/**
 * Asks for confirmation and records that a debt transfer was paid.
 * @param {{ fromUser: string, toUser: string, fromUserId: number, toUserId: number, amount: number }} transfer
 */
export async function confirmSettleDebt(transfer) {
  const ok = await confirmDialog({
    title: 'סימון החוב כשולם',
    message: `לרשום ש${transfer.fromUser} העביר/ה ${formatCurrency(transfer.amount)} ל${transfer.toUser}? הפעולה תירשם כהוצאת "החזר חוב" ותאפס את החוב.`,
    confirmLabel: 'כן, שולם',
  });
  if (ok) await apiActions.settleDebt({ toUserId: transfer.toUserId, amount: transfer.amount, fromUserId: transfer.fromUserId });
}
