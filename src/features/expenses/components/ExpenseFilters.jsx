import { SelectField, TextField } from '../../../shared/components/ui/index.js';

/**
 * Search box + category and month filters above the expense list.
 * @param {{
 *   filters: { search: string, category: string, month: string },
 *   categories: string[], months: { value: string, label: string }[],
 *   onSearchChange: (value: string) => void, onCategoryChange: (value: string) => void, onMonthChange: (value: string) => void
 * }} props
 * @returns {JSX.Element}
 */
export function ExpenseFilters({ filters, categories, months, onSearchChange, onCategoryChange, onMonthChange }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800">
      <h2 className="font-bold text-slate-900 dark:text-white">כל ההוצאות</h2>
      <div className="flex flex-1 flex-wrap gap-2 sm:justify-end">
        <TextField aria-label="חיפוש הוצאה" placeholder="חיפוש..." value={filters.search} onChange={(e) => onSearchChange(e.target.value)} className="w-full sm:w-48" />
        <SelectField
          aria-label="קטגוריה"
          placeholder="כל הקטגוריות"
          options={categories.map((category) => ({ value: category, label: category }))}
          value={filters.category}
          onChange={(e) => onCategoryChange(e.target.value)}
        />
        <SelectField aria-label="חודש" placeholder="כל החודשים" options={months} value={filters.month} onChange={(e) => onMonthChange(e.target.value)} />
      </div>
    </div>
  );
}
