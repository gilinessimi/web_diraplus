import { memo } from 'react';
import { EVENT_TYPE_STYLES } from '../../../utils/domainStyles.js';
import { cn } from '../../../utils/cn.js';
import { WEEKDAYS, WEEKDAY_NAMES } from '../utils/calendarUtils.js';

const MAX_DOTS = 3;

/**
 * Monthly grid with a colored dot per event (chores / bills / hosting / viewings).
 * Each cell is a button with a descriptive aria-label (count + types), so color is not the only cue.
 * @param {{ grid: object[], eventsByDay: Map<string, object[]>, selectedKey: string, todayKey: string, onSelect: (cell: object) => void }} props
 * @returns {JSX.Element}
 */
function CalendarGridComponent({ grid, eventsByDay, selectedKey, todayKey, onSelect }) {
  return (
    <div role="grid" aria-label="לוח שנה חודשי">
      <div role="row" className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800">
        {WEEKDAYS.map((day, i) => (
          <div key={day} role="columnheader" aria-label={WEEKDAY_NAMES[i]} className="py-2 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((cell) => {
          const events = eventsByDay.get(cell.key) ?? [];
          const isSelected = cell.key === selectedKey;
          const isToday = cell.key === todayKey;
          const types = [...new Set(events.map((e) => e.type))];
          return (
            <button
              key={cell.key}
              type="button"
              role="gridcell"
              aria-selected={isSelected}
              aria-label={`${cell.day} ${events.length ? `- ${events.length} אירועים: ${types.join(', ')}` : '- אין אירועים'}`}
              onClick={() => onSelect(cell)}
              className={cn(
                'flex min-h-[3.5rem] flex-col items-center gap-1 border-b border-e border-slate-100 p-1.5 transition-colors sm:min-h-[5.5rem] sm:items-start sm:p-2 dark:border-slate-800',
                !cell.inMonth && 'bg-slate-50/70 text-slate-400 dark:bg-slate-900/40 dark:text-slate-600',
                cell.inMonth && 'text-slate-700 dark:text-slate-200',
                isSelected ? 'bg-brand-50 ring-2 ring-inset ring-brand-500 dark:bg-brand-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-sm',
                  isToday && 'bg-brand-600 font-bold text-white',
                )}
              >
                {cell.day}
              </span>
              {events.length > 0 && (
                <span className="flex flex-wrap items-center gap-1" aria-hidden="true">
                  {events.slice(0, MAX_DOTS).map((event) => (
                    <span key={event.id} className={cn('h-2 w-2 rounded-full', EVENT_TYPE_STYLES[event.type]?.dot ?? 'bg-slate-400')} />
                  ))}
                  {events.length > MAX_DOTS && <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">+{events.length - MAX_DOTS}</span>}
                </span>
              )}
              <span className="hidden w-full space-y-0.5 lg:block" aria-hidden="true">
                {events.slice(0, 2).map((event) => (
                  <span key={event.id} className="block truncate text-start text-[11px] text-slate-500 dark:text-slate-400">
                    {event.title}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const CalendarGrid = memo(CalendarGridComponent);
