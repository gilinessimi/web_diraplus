import { TextField } from '../../../shared/components/ui/index.js';

/**
 * The "apartment details" part of the register-an-apartment form.
 * @param {{ values: object, errors: Record<string, string>, onChange: (field: string) => (event: React.ChangeEvent) => void }} props
 * @returns {JSX.Element}
 */
export function ApartmentFields({ values, errors, onChange }) {
  return (
    <fieldset className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
      <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-200">פרטי הדירה</legend>
      <TextField label="שם הדירה" name="aptName" placeholder="דירת הגפן" value={values.aptName} onChange={onChange('aptName')} error={errors.aptName} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="עיר" name="city" autoComplete="address-level2" value={values.city} onChange={onChange('city')} error={errors.city} required />
        <TextField label="כתובת" name="address" autoComplete="street-address" value={values.address} onChange={onChange('address')} error={errors.address} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="שכר דירה כולל (₪)"
          name="totalRent"
          type="number"
          min="0"
          inputMode="numeric"
          value={values.totalRent}
          onChange={onChange('totalRent')}
          error={errors.totalRent}
          required
        />
        <TextField
          label="מספר שותפים מקסימלי"
          name="maxRoommates"
          type="number"
          min="1"
          max="12"
          inputMode="numeric"
          value={values.maxRoommates}
          onChange={onChange('maxRoommates')}
          error={errors.maxRoommates}
          hint="כולל אותך"
          required
        />
      </div>
    </fieldset>
  );
}
