import { Badge } from '../../../shared/components/ui/index.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { EXPENSE_CATEGORY_TONES } from '../../../utils/domainStyles.js';
import { ExpenseActions } from './ExpenseActions.jsx';

/**
 * Expense cards for mobile screens (hidden from md and up, where the table is shown).
 * @param {{ expenses: object[] }} props
 * @returns {JSX.Element}
 */
export function ExpenseList({ expenses }) {
  return (
    <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
      {expenses.map((expense) => (
        <li key={expense.id} className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-medium text-slate-900 dark:text-white">{expense.title}</p>
              <Badge tone={EXPENSE_CATEGORY_TONES[expense.category]}>{expense.category}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {expense.paidByName} · {formatDate(expense.date)} · {expense.splitBetweenUserIds.length} מתחלקים
            </p>
          </div>
          <div className="text-end">
            <p className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(expense.amount)}</p>
            <ExpenseActions expense={expense} />
          </div>
        </li>
      ))}
    </ul>
  );
}
