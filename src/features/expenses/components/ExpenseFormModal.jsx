import { Button, Modal, SelectField, TextField } from '../../../shared/components/ui/index.js';
import { formatCurrency } from '../../../utils/format.js';
import { useExpenseForm } from '../hooks/useExpenseForm.js';

/**
 * Add / edit a shared expense. The lead may choose the payer; everyone
 * chooses who shares the expense (default: all members). Shows a live per-person preview.
 * All state and logic live in useExpenseForm - this component only renders.
 * @param {{ expense?: object, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ExpenseFormModal({ expense, onClose }) {
  const form = useExpenseForm({ expense, onClose });
  const { values, errors, members, handleChange } = form;

  return (
    <Modal
      open
      onClose={onClose}
      title={form.isEdit ? 'עריכת הוצאה' : 'הוצאה חדשה'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="expense-form" loading={form.isSaving}>
            {form.isEdit ? 'שמירה' : 'הוספת הוצאה'}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={form.handleSubmit} noValidate className="space-y-4">
        <TextField label="תיאור" value={values.title} onChange={handleChange('title')} error={errors.title} placeholder="לדוגמה: חשבון חשמל" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="סכום (₪)" type="number" min="0" step="0.01" inputMode="decimal" value={values.amount} onChange={handleChange('amount')} error={errors.amount} required />
          <TextField label="תאריך" type="date" value={values.date} onChange={handleChange('date')} error={errors.date} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="קטגוריה" options={form.categories.map((category) => ({ value: category, label: category }))} value={values.category} onChange={handleChange('category')} />
          <SelectField
            label="שולם על ידי"
            options={members.map((m) => ({ value: m.id, label: m.name }))}
            value={values.paidByUserId ?? ''}
            onChange={handleChange('paidByUserId')}
            disabled={!form.canChoosePayer}
            hint={form.canChoosePayer ? undefined : 'הוצאה נרשמת על שמך'}
          />
        </div>

        <fieldset>
          <div className="mb-2 flex items-center justify-between">
            <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">מתחלקים בהוצאה</legend>
            <button type="button" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={form.toggleAll}>
              {form.allSelected ? 'ניקוי' : 'בחירת כולם'}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((member) => (
              <label key={member.id} className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-slate-200 hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={values.splitBetweenUserIds.includes(member.id)}
                  onChange={() => form.toggleSplit(member.id)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-slate-700 dark:text-slate-200">{member.name}</span>
              </label>
            ))}
          </div>
          {errors.split && <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.split}</p>}
        </fieldset>

        {form.perPerson > 0 && (
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
            כל משתתף/ת יחויב/ת ב-<strong>{formatCurrency(form.perPerson)}</strong>
          </p>
        )}
      </form>
    </Modal>
  );
}
