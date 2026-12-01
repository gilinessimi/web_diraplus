import { cn } from '../../../utils/cn.js';
import { Card } from './Card.jsx';
import { Icon } from './Icon.jsx';

const ICON_TONES = {
  brand: 'bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300',
  green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300',
  violet: 'bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-300',
  sky: 'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300',
};

/**
 * KPI / summary tile: label, headline value, optional hint and icon.
 * @param {{ label: string, value: React.ReactNode, hint?: React.ReactNode, icon?: string, tone?: keyof typeof ICON_TONES, className?: string }} props
 * @returns {JSX.Element}
 */
export function StatCard({ label, value, hint, icon, tone = 'brand', className }) {
  return (
    <Card className={cn('flex items-start gap-3 p-4', className)}>
      {icon && (
        <span className={cn('rounded-xl p-2.5', ICON_TONES[tone])}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
}
