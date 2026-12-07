import { cn } from '../../../utils/cn.js';

/**
 * "Nothing to show" message: a bold title, an optional explanation and an
 * optional action (e.g. a button) below it.
 * @param {{ title: string, text?: string, className?: string, children?: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export function EmptyState({ title, text, className, children }) {
  return (
    <div className={cn('py-10 text-center text-sm text-slate-500 dark:text-slate-400', className)}>
      <p className="font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {text && <p className="mt-1">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
