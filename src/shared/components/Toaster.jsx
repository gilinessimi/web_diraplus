import { Icon } from './ui/Icon.jsx';
import { useToast } from '../../app/hooks/useToast.js';
import { cn } from '../../utils/cn.js';

const STYLES = {
  success: { icon: 'check', className: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
  error: { icon: 'alert', className: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200' },
  warning: { icon: 'alert', className: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  info: { icon: 'info', className: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200' },
};

/**
 * Renders the toast stack (bottom of the screen, above everything).
 * Uses an ARIA live region so screen readers announce messages.
 * @returns {JSX.Element}
 */
export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-start sm:ps-6">
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.type === 'error' ? 'alert' : 'status'}
          className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg', STYLES[item.type].className)}
        >
          <Icon name={STYLES[item.type].icon} className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="flex-1 font-medium">{item.message}</p>
          <button type="button" onClick={() => dismiss(item.id)} className="opacity-60 hover:opacity-100" aria-label="סגירת הודעה">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
