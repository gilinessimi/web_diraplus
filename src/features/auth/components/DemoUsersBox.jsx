import { useId, useState } from 'react';
import { Badge, Button, Icon } from '../../../shared/components/ui/index.js';
import { ROLE_TONES } from '../../../utils/domainStyles.js';
import { cn } from '../../../utils/cn.js';
import { DEMO_USERS } from '../data/demoUsers.js';

/**
 * Expandable demo users box with quick-fill / quick-login buttons.
 * @param {{
 *   onFill?: (demo: { username: string, password: string }) => void,
 *   onQuickLogin?: (demo: { username: string, password: string }) => void,
 *   disabled?: boolean, defaultOpen?: boolean
 * }} props
 * @returns {JSX.Element}
 */
export function DemoUsersBox({ onFill, onQuickLogin, disabled = false, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className="overflow-hidden rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 dark:border-brand-800 dark:bg-brand-950/30">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-brand-800 dark:text-brand-200"
      >
        <span className="flex items-center gap-2">
          <Icon name="sparkles" className="h-4 w-4" />
          משתמשי הדגמה (לחצו לפתיחה)
        </span>
        <Icon name="chevronDown" className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div id={panelId} className="space-y-2 px-3 pb-3">
          {DEMO_USERS.map((demo) => (
            <div key={demo.username} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={ROLE_TONES[demo.role]}>{demo.title}</Badge>
                  <code dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {demo.username} / {demo.password}
                  </code>
                </div>
                <div className="flex gap-1.5">
                  {onFill && (
                    <Button size="sm" variant="secondary" onClick={() => onFill(demo)} disabled={disabled} aria-label={`מילוי פרטי ${demo.title}`}>
                      מילוי
                    </Button>
                  )}
                  {onQuickLogin && (
                    <Button size="sm" onClick={() => onQuickLogin(demo)} disabled={disabled} aria-label={`כניסה מהירה בתור ${demo.title}`}>
                      כניסה
                    </Button>
                  )}
                </div>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{demo.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
