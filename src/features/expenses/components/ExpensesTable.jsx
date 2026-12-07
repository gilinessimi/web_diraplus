import { Badge } from '../../../shared/components/ui/index.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { EXPENSE_CATEGORY_TONES } from '../../../utils/domainStyles.js';
import { ExpenseActions } from './ExpenseActions.jsx';

const COLUMNS = ['תיאור', 'קטגוריה', 'שולם ע״י', 'תאריך', 'מתחלקים', 'סכום', ''];

/**
 * Expense table for desktop screens (md and up), with a total row.
 * @param {{ expenses: object[], total: number }} props
 * @returns {JSX.Element}
 */
export function ExpensesTable({ expenses, total }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className="px-4 py-2.5 text-start font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {expenses.map((expense) => (
            <tr key={expense.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
              <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{expense.title}</td>
              <td className="px-4 py-3">
                <Badge tone={EXPENSE_CATEGORY_TONES[expense.category]}>{expense.category}</Badge>
              </td>
              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{expense.paidByName}</td>
              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(expense.date)}</td>
              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                {expense.splitBetweenUserIds.length} · {formatCurrency(expense.sharePerPerson)} לאחד
              </td>
              <td className="px-4 py-3 font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(expense.amount)}</td>
              <td className="px-4 py-3">
                <ExpenseActions expense={expense} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-slate-50 dark:bg-slate-800/60">
            <td colSpan={5} className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
              סה״כ ({expenses.length} הוצאות)
            </td>
            <td className="px-4 py-2.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(total)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
