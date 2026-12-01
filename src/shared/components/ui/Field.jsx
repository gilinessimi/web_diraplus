import { useId } from 'react';
import { cn } from '../../../utils/cn.js';

const CONTROL =
  'block w-full rounded-xl border-0 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 ' +
  'placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-500 disabled:opacity-60 ' +
  'dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600 dark:placeholder:text-slate-500';

/**
 * Wrapper rendering label, hint and error around a form control.
 * @param {{ label?: string, error?: string, hint?: string, required?: boolean, id: string, children: React.ReactNode, className?: string }} props
 * @returns {JSX.Element}
 */
function FieldShell({ label, error, hint, required, id, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
          {required && <span className="ms-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-slate-500 dark:text-slate-400">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/**
 * Labelled text input.
 * @param {{ label?: string, error?: string, hint?: string, className?: string } & React.InputHTMLAttributes<HTMLInputElement>} props
 * @returns {JSX.Element}
 */
export function TextField({ label, error, hint, className, id, required, ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId} className={className}>
      <input
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(CONTROL, error && 'ring-rose-400 focus:ring-rose-500 dark:ring-rose-500')}
        {...inputProps}
      />
    </FieldShell>
  );
}

/**
 * Labelled select.
 * @param {{ label?: string, error?: string, hint?: string, options: { value: string|number, label: string }[], placeholder?: string, className?: string } & React.SelectHTMLAttributes<HTMLSelectElement>} props
 * @returns {JSX.Element}
 */
export function SelectField({ label, error, hint, options, placeholder, className, id, required, ...selectProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId} className={className}>
      <select id={fieldId} required={required} aria-invalid={Boolean(error) || undefined} className={CONTROL} {...selectProps}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

/**
 * Labelled textarea.
 * @param {{ label?: string, error?: string, hint?: string, className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>} props
 * @returns {JSX.Element}
 */
export function TextareaField({ label, error, hint, className, id, required, rows = 3, ...textareaProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId} className={className}>
      <textarea id={fieldId} rows={rows} required={required} aria-invalid={Boolean(error) || undefined} className={CONTROL} {...textareaProps} />
    </FieldShell>
  );
}
