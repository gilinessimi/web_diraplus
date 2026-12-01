/**
 * @file Expenses screen logic: filtering (search / category / month) and summary figures.
 */
import { useMemo, useState } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';
import { useDebouncedValue } from '../../../app/hooks/useDebouncedValue.js';
import { formatMonthKey, toMonthKey } from '../../../utils/dates.js';

const selectSource = (s) => ({
  expenses: s.expenses,
  debtBalances: s.debtBalances,
  role: s.role,
  user: s.user,
  categories: s.meta.expenseCategories,
});

/**
 * @returns {object} Filters state, setters, filtered list and summary numbers.
 */
export function useExpensesView() {
  const source = useApiStore(selectSource);
  const { expenses, debtBalances, user } = source;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [month, setMonth] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);

  const months = useMemo(
    () => [...new Set(expenses.map((e) => toMonthKey(e.date)))].sort().reverse().map((value) => ({ value, label: formatMonthKey(value) })),
    [expenses],
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return expenses.filter(
      (e) =>
        (!category || e.category === category) &&
        (!month || toMonthKey(e.date) === month) &&
        (!q || e.title.toLowerCase().includes(q) || e.paidByName.toLowerCase().includes(q)),
    );
  }, [expenses, category, month, debouncedSearch]);

  const summary = useMemo(() => {
    const currentMonth = toMonthKey(new Date().toISOString());
    const thisMonth = expenses.filter((e) => toMonthKey(e.date) === currentMonth).reduce((sum, e) => sum + e.amount, 0);
    const filteredTotal = filtered.reduce((sum, e) => sum + e.amount, 0);
    const myBalance = debtBalances?.balances.find((b) => b.userId === user?.id)?.net ?? null;
    return { thisMonth, filteredTotal, myBalance, total: debtBalances?.totalExpenses ?? 0 };
  }, [expenses, filtered, debtBalances, user]);

  return {
    ...source,
    filtered,
    months,
    summary,
    filters: { search, category, month },
    setSearch,
    setCategory,
    setMonth,
    hasApartment: Boolean(user?.apartmentId),
  };
}
