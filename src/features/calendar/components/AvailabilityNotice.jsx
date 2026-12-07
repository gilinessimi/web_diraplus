import { Badge, Icon } from '../../../shared/components/ui/index.js';
import { formatTime } from '../../../utils/format.js';

/**
 * The line under the event form that says if the chosen time slot is free.
 * @param {{ isBill: boolean, checking: boolean, conflicts: object[], slotIsValid: boolean }} props
 * @returns {JSX.Element|null}
 */
export function AvailabilityNotice({ isBill, checking, conflicts, slotIsValid }) {
  if (isBill) {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Icon name="info" className="h-4 w-4" /> תזכורת תשלום אינה תופסת את החלל המשותף ולכן אינה מתנגשת באירועים אחרים.
      </p>
    );
  }

  if (checking) {
    return (
      <p role="status" className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Icon name="refresh" className="h-4 w-4 animate-spin" /> בודק זמינות...
      </p>
    );
  }

  if (conflicts.length > 0) {
    return (
      <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <p className="flex items-center gap-2 font-semibold">
          <Icon name="alert" className="h-4 w-4" /> המשבצת תפוסה - יש התנגשות עם:
        </p>
        <ul className="mt-2 space-y-1">
          {conflicts.map((conflict) => (
            <li key={conflict.id} className="flex items-center gap-2">
              <Badge tone="amber">{conflict.type}</Badge>
              {conflict.title} ({formatTime(conflict.startsAt)}–{formatTime(conflict.endTime)})
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (slotIsValid) {
    return (
      <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <Icon name="check" className="h-4 w-4" /> המשבצת פנויה
      </p>
    );
  }

  return null;
}
