import { Badge, Button, Card, PageHeader, SelectField, StatCard, TextField } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog, openModal } from '../../../app/store/overlayStore.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { EXPENSE_CATEGORY_TONES } from '../../../utils/domainStyles.js';
import { DebtSettlementPanel } from '../components/DebtSettlementPanel.jsx';
import { useExpensesView } from '../hooks/useExpensesView.js';

/**
 * Asks for confirmation and deletes an expense.
 * @param {object} expense
 */
async function removeExpense(expense) {
  const ok = await confirmDialog({
    title: 'מחיקת הוצאה',
    message: `למחוק את "${expense.title}" (${formatCurrency(expense.amount)})? היתרות יחושבו מחדש.`,
    confirmLabel: 'מחיקה',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteExpense(expense.id);
}

/**
 * Row actions (edit / delete) shown only when the server says the user may edit.
 * @param {{ expense: object }} props
 * @returns {JSX.Element|null}
 */
function ExpenseActions({ expense }) {
  if (!expense.canEdit) return null;
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="ghost" icon="edit" aria-label={`עריכת ${expense.title}`} onClick={() => openModal('expenseForm', { expense })} />
      <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${expense.title}`} onClick={() => removeExpense(expense)} />
    </div>
  );
}

/**
 * Apartment expenses: summary, "who owes whom", filters and the expense list
 * (table on desktop, cards on mobile).
 * @returns {JSX.Element}
 */
export default function ExpensesPage() {
  const view = useExpensesView();
  const { navigate } = useNavigation();
  const { role, user, categories, filtered, months, summary, filters, debtBalances } = view;

  if (!view.hasApartment) {
    return (
      <div>
        <PageHeader title="הוצאות הדירה" />
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          <p className="font-semibold text-slate-700 dark:text-slate-200">אינך משויך/ת לדירה</p>
          <p className="mt-1">כדי לנהל הוצאות משותפות יש להצטרף לדירה באמצעות קוד הזמנה.</p>
          <div className="mt-4"><Button onClick={() => navigate('activity')}>הצטרפות לדירה</Button></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="הוצאות הדירה"
        subtitle="חלוקה חכמה של הוצאות משותפות וסגירת חובות במינימום העברות"
        actions={
          <Button icon="plus" onClick={() => openModal('expenseForm', {})}>
            הוצאה חדשה
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="הוצאות החודש" value={formatCurrency(summary.thisMonth)} icon="calendar" />
        <StatCard label="סה״כ הוצאות" value={formatCurrency(summary.total)} hint={`${debtBalances?.expenseCount ?? 0} הוצאות`} icon="wallet" tone="violet" />
        <StatCard
          label="היתרה שלי"
          value={summary.myBalance === null ? '—' : formatCurrency(Math.abs(summary.myBalance))}
          hint={summary.myBalance === null ? 'לא משתתף/ת' : summary.myBalance > 0 ? 'מגיע לך' : summary.myBalance < 0 ? 'את/ה חייב/ת' : 'מאוזן'}
          icon="user"
          tone={summary.myBalance > 0 ? 'green' : summary.myBalance < 0 ? 'rose' : 'sky'}
        />
        <StatCard label="העברות לסגירה" value={debtBalances?.settlements.length ?? 0} hint="מינימום העברות" icon="refresh" tone="amber" />
      </div>

      <DebtSettlementPanel debtBalances={debtBalances} currentUserId={user?.id} canSettleForOthers={role === 'lead'} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white">כל ההוצאות</h2>
          <div className="flex flex-1 flex-wrap gap-2 sm:justify-end">
            <TextField aria-label="חיפוש הוצאה" placeholder="חיפוש..." value={filters.search} onChange={(e) => view.setSearch(e.target.value)} className="w-full sm:w-48" />
            <SelectField aria-label="קטגוריה" placeholder="כל הקטגוריות" options={categories.map((c) => ({ value: c, label: c }))} value={filters.category} onChange={(e) => view.setCategory(e.target.value)} />
            <SelectField aria-label="חודש" placeholder="כל החודשים" options={months} value={filters.month} onChange={(e) => view.setMonth(e.target.value)} />
          </div>
        </div>

        {filtered.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    {['תיאור', 'קטגוריה', 'שולם ע״י', 'תאריך', 'מתחלקים', 'סכום', ''].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2.5 text-start font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{e.title}</td>
                      <td className="px-4 py-3">
                        <Badge tone={EXPENSE_CATEGORY_TONES[e.category]}>{e.category}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{e.paidByName}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(e.date)}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {e.splitBetweenUserIds.length} · {formatCurrency(e.sharePerPerson)} לאחד
                      </td>
                      <td className="px-4 py-3 font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(e.amount)}</td>
                      <td className="px-4 py-3">
                        <ExpenseActions expense={e} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-slate-800/60">
                    <td colSpan={5} className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                      סה״כ ({filtered.length} הוצאות)
                    </td>
                    <td className="px-4 py-2.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(summary.filteredTotal)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {filtered.map((e) => (
                <li key={e.id} className="flex items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-slate-900 dark:text-white">{e.title}</p>
                      <Badge tone={EXPENSE_CATEGORY_TONES[e.category]}>{e.category}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {e.paidByName} · {formatDate(e.date)} · {e.splitBetweenUserIds.length} מתחלקים
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(e.amount)}</p>
                    <ExpenseActions expense={e} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="p-4">
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">אין הוצאות להצגה</p>
              <p className="mt-1">נסו לשנות את המסננים או להוסיף הוצאה חדשה.</p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
