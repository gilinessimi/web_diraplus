import { cn } from '../../../utils/cn.js';

/**
 * Surface container.
 * @param {{ className?: string, as?: keyof JSX.IntrinsicElements, children: React.ReactNode } & React.HTMLAttributes<HTMLElement>} props
 * @returns {JSX.Element}
 */
export function Card({ className, as: Tag = 'div', children, ...rest }) {
  return (
    <Tag
      className={cn(
        'rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/**
 * Page heading with optional subtitle and actions.
 * @param {{ title: string, subtitle?: string, actions?: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
