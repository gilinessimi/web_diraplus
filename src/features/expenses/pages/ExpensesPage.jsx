import { Button, Card, EmptyState, PageHeader, StatCard } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { formatCurrency } from '../../../utils/format.js';
import { balanceHint, balanceTone } from '../../../utils/balance.js';
import { DebtSettlementPanel } from '../components/DebtSettlementPanel.jsx';
import { ExpenseFilters } from '../components/ExpenseFilters.jsx';
import { ExpenseList } from '../components/ExpenseList.jsx';
import { ExpensesTable } from '../components/ExpensesTable.jsx';
import { useExpensesView } from '../hooks/useExpensesView.js';

/**
 * Apartment expenses: summary, "who owes whom", filters and the expense list
 * (table on desktop, cards on mobile). Data and filters come from useExpensesView.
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
        <EmptyState title="אינך משויך/ת לדירה" text="כדי לנהל הוצאות משותפות יש להצטרף לדירה באמצעות קוד הזמנה.">
          <Button onClick={() => navigate('activity')}>הצטרפות לדירה</Button>
        </EmptyState>
      </div>
    );
  }

  const hasMyBalance = summary.myBalance !== null;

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
          value={hasMyBalance ? formatCurrency(Math.abs(summary.myBalance)) : '—'}
          hint={hasMyBalance ? balanceHint(summary.myBalance) : 'לא משתתף/ת'}
          icon="user"
          tone={balanceTone(summary.myBalance, 'sky')}
        />
        <StatCard label="העברות לסגירה" value={debtBalances?.settlements.length ?? 0} hint="מינימום העברות" icon="refresh" tone="amber" />
      </div>

      <DebtSettlementPanel debtBalances={debtBalances} currentUserId={user?.id} canSettleForOthers={role === 'lead'} />

      <Card>
        <ExpenseFilters
          filters={filters}
          categories={categories}
          months={months}
          onSearchChange={view.setSearch}
          onCategoryChange={view.setCategory}
          onMonthChange={view.setMonth}
        />

        {filtered.length ? (
          <>
            <ExpensesTable expenses={filtered} total={summary.filteredTotal} />
            <ExpenseList expenses={filtered} />
          </>
        ) : (
          <div className="p-4">
            <EmptyState title="אין הוצאות להצגה" text="נסו לשנות את המסננים או להוסיף הוצאה חדשה." />
          </div>
        )}
      </Card>
    </div>
  );
}
