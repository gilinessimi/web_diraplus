import { Button } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { confirmDeleteExpense } from '../utils/expenseActions.js';

/**
 * Edit / delete buttons of one expense - shown only when the server says the user may edit it.
 * @param {{ expense: object }} props
 * @returns {JSX.Element|null}
 */
export function ExpenseActions({ expense }) {
  if (!expense.canEdit) return null;
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="ghost" icon="edit" aria-label={`עריכת ${expense.title}`} onClick={() => openModal('expenseForm', { expense })} />
      <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${expense.title}`} onClick={() => confirmDeleteExpense(expense)} />
    </div>
  );
}
