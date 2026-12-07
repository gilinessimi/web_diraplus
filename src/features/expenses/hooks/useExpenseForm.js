/**
 * @file Add / edit expense form: state, validation and saving.
 * ExpenseFormModal only renders what this hook returns.
 */
import { useState } from 'react';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { useApartmentMembers } from '../../../app/hooks/useApartmentMembers.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { dateKeyToIso, toDateKey, todayKey } from '../../../utils/dates.js';
import { hasErrors, validateExpense } from '../../../utils/validators.js';

const selectCategories = (s) => s.meta.expenseCategories;

/**
 * @param {{ expense?: object, onClose: () => void }} options - `expense` is given when editing.
 * @returns {object} values, errors, lists for the selects and the event handlers.
 */
export function useExpenseForm({ expense, onClose }) {
  const { user, isLead } = useSession();
  const categories = useApiStore(selectCategories);
  const members = useApartmentMembers();
  const isSaving = usePending('saveExpense');
  const allMemberIds = members.map((m) => m.id);

  // The payer is the current user when they are a member, otherwise the first member.
  const defaultPayerId = members.some((m) => m.id === user?.id) ? user.id : members[0]?.id;

  const [values, setValues] = useState(() => ({
    title: expense?.title ?? '',
    amount: expense ? String(expense.amount) : '',
    category: expense?.category ?? categories[0],
    date: expense ? toDateKey(expense.date) : todayKey(),
    paidByUserId: expense?.paidByUserId ?? defaultPayerId,
    splitBetweenUserIds: expense?.splitBetweenUserIds ?? allMemberIds,
  }));
  const [errors, setErrors] = useState({});

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
  };

  /** Adds or removes one member from the people who share the expense. */
  const toggleSplit = (memberId) => {
    setValues((prev) => {
      const isSelected = prev.splitBetweenUserIds.includes(memberId);
      const splitBetweenUserIds = isSelected
        ? prev.splitBetweenUserIds.filter((id) => id !== memberId)
        : [...prev.splitBetweenUserIds, memberId];
      return { ...prev, splitBetweenUserIds };
    });
  };

  const allSelected = values.splitBetweenUserIds.length === members.length;

  /** "Select all" / "clear" button. */
  const toggleAll = () => {
    setValues((prev) => ({ ...prev, splitBetweenUserIds: allSelected ? [] : allMemberIds }));
  };

  // Live preview: how much each participant pays.
  const amount = Number(values.amount);
  const participants = values.splitBetweenUserIds.length;
  const perPerson = amount > 0 && participants > 0 ? amount / participants : 0;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateExpense(values);
    setErrors(validation);
    if (hasErrors(validation)) return;

    const payload = {
      title: values.title.trim(),
      amount: Number(values.amount),
      category: values.category,
      date: dateKeyToIso(values.date),
      paidByUserId: Number(values.paidByUserId),
      splitBetweenUserIds: values.splitBetweenUserIds,
    };
    const result = expense ? await apiActions.updateExpense(expense.id, payload) : await apiActions.createExpense(payload);
    if (result.ok) onClose();
  };

  return {
    isEdit: Boolean(expense),
    values,
    errors,
    categories,
    members,
    canChoosePayer: isLead,
    allSelected,
    perPerson,
    isSaving,
    handleChange,
    toggleSplit,
    toggleAll,
    handleSubmit,
  };
}
