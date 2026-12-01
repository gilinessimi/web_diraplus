import { useMemo, useState } from 'react';
import { Button, Modal, SelectField, TextField } from '../../../shared/components/ui/index.js';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { useApartmentMembers } from '../../../app/hooks/useApartmentMembers.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { dateKeyToIso, toDateKey, todayKey } from '../../../utils/dates.js';
import { formatCurrency } from '../../../utils/format.js';

const selectCategories = (s) => s.meta.expenseCategories;

/**
 * Add / edit a shared expense. The lead may choose the payer; everyone
 * chooses who shares the expense (default: all members). Shows a live per-person preview.
 * @param {{ expense?: object, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ExpenseFormModal({ expense, onClose }) {
  const { user, isLead } = useSession();
  const categories = useApiStore(selectCategories);
  const members = useApartmentMembers(expense?.apartmentId);
  const pending = usePending('saveExpense');
  const canChoosePayer = isLead;

  const [values, setValues] = useState(() => ({
    title: expense?.title ?? '',
    amount: expense ? String(expense.amount) : '',
    category: expense?.category ?? categories[0],
    date: expense ? toDateKey(expense.date) : todayKey(),
    paidByUserId: expense?.paidByUserId ?? (members.some((m) => m.id === user?.id) ? user.id : members[0]?.id),
    splitBetweenUserIds: expense?.splitBetweenUserIds ?? members.map((m) => m.id),
  }));
  const [errors, setErrors] = useState({});

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));
  const toggleSplit = (id) =>
    setValues((v) => ({
      ...v,
      splitBetweenUserIds: v.splitBetweenUserIds.includes(id) ? v.splitBetweenUserIds.filter((x) => x !== id) : [...v.splitBetweenUserIds, id],
    }));

  const perPerson = useMemo(() => {
    const amount = Number(values.amount);
    return amount > 0 && values.splitBetweenUserIds.length ? amount / values.splitBetweenUserIds.length : 0;
  }, [values.amount, values.splitBetweenUserIds]);

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (values.title.trim().length < 2) nextErrors.title = 'יש להזין תיאור (לפחות 2 תווים)';
    if (!(Number(values.amount) > 0)) nextErrors.amount = 'הסכום חייב להיות גדול מ-0';
    if (!values.splitBetweenUserIds.length) nextErrors.split = 'יש לבחור לפחות שותף/ה אחד/ת';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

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

  return (
    <Modal
      open
      onClose={onClose}
      title={expense ? 'עריכת הוצאה' : 'הוצאה חדשה'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="expense-form" loading={pending}>
            {expense ? 'שמירה' : 'הוספת הוצאה'}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="תיאור" value={values.title} onChange={set('title')} error={errors.title} placeholder="לדוגמה: חשבון חשמל" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="סכום (₪)" type="number" min="0" step="0.01" inputMode="decimal" value={values.amount} onChange={set('amount')} error={errors.amount} required />
          <TextField label="תאריך" type="date" value={values.date} onChange={set('date')} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="קטגוריה" options={categories.map((c) => ({ value: c, label: c }))} value={values.category} onChange={set('category')} />
          <SelectField
            label="שולם על ידי"
            options={members.map((m) => ({ value: m.id, label: m.name }))}
            value={values.paidByUserId ?? ''}
            onChange={set('paidByUserId')}
            disabled={!canChoosePayer}
            hint={canChoosePayer ? undefined : 'הוצאה נרשמת על שמך'}
          />
        </div>

        <fieldset>
          <div className="mb-2 flex items-center justify-between">
            <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">מתחלקים בהוצאה</legend>
            <button
              type="button"
              className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
              onClick={() => setValues((v) => ({ ...v, splitBetweenUserIds: v.splitBetweenUserIds.length === members.length ? [] : members.map((m) => m.id) }))}
            >
              {values.splitBetweenUserIds.length === members.length ? 'ניקוי' : 'בחירת כולם'}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((member) => (
              <label key={member.id} className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-slate-200 hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={values.splitBetweenUserIds.includes(member.id)}
                  onChange={() => toggleSplit(member.id)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-slate-700 dark:text-slate-200">{member.name}</span>
              </label>
            ))}
          </div>
          {errors.split && <p className="mt-1 text-xs font-medium text-rose-600">{errors.split}</p>}
        </fieldset>

        {perPerson > 0 && (
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
            כל משתתף/ת יחויב/ת ב-<strong>{formatCurrency(perPerson)}</strong>
          </p>
        )}
      </form>
    </Modal>
  );
}
