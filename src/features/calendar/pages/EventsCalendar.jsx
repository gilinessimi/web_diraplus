import { Badge, Button, Card, Icon, PageHeader } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog, openModal } from '../../../app/store/overlayStore.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { formatTime } from '../../../utils/format.js';
import { EVENT_TYPE_STYLES } from '../../../utils/domainStyles.js';
import { cn } from '../../../utils/cn.js';
import { CalendarGrid } from '../components/CalendarGrid.jsx';
import { useCalendar } from '../hooks/useCalendar.js';
import { formatDayTitle } from '../utils/calendarUtils.js';

/**
 * Deletes an event after confirmation.
 * @param {object} event
 */
async function removeEvent(event) {
  const ok = await confirmDialog({ title: 'מחיקת אירוע', message: `למחוק את "${event.title}" מהיומן?`, confirmLabel: 'מחיקה', tone: 'danger' });
  if (ok) await apiActions.deleteEvent(event.id);
}

/**
 * Interactive personal & apartment calendar: month navigation (קודם / הבא),
 * type legend that doubles as a filter, "only mine", and the selected day's
 * activities (add / edit / delete) in the side panel.
 * @returns {JSX.Element}
 */
export default function EventsCalendar() {
  const cal = useCalendar();
  const { hasApartment } = useSession();
  const canAdd = hasApartment;

  return (
    <div>
      <PageHeader
        title="יומן הדירה"
        subtitle="תורנויות, תשלומים, אירוחים וביקורי שוכרים - הכל במקום אחד"
        actions={
          canAdd && (
            <Button icon="plus" onClick={() => openModal('eventForm', { defaultDate: cal.selectedKey })}>
              אירוע חדש
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {cal.eventTypes.map((type) => {
          const hidden = cal.hiddenTypes.includes(type);
          return (
            <button
              key={type}
              type="button"
              aria-pressed={!hidden}
              onClick={() => cal.toggleType(type)}
              className={cn(
                'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition-opacity',
                'bg-white ring-slate-200 dark:bg-slate-900 dark:ring-slate-700',
                hidden && 'opacity-40 line-through',
              )}
            >
              <span className={cn('h-2.5 w-2.5 rounded-full', EVENT_TYPE_STYLES[type]?.dot)} aria-hidden="true" />
              <span className="text-slate-700 dark:text-slate-200">{type}</span>
            </button>
          );
        })}
        <label className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200 dark:text-slate-200 dark:ring-slate-700">
          <input type="checkbox" checked={cal.onlyMine} onChange={(e) => cal.setOnlyMine(e.target.checked)} className="h-3.5 w-3.5 rounded text-brand-600" />
          רק שלי
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <Button variant="secondary" size="sm" onClick={cal.goPrev} aria-label="החודש הקודם">
              <Icon name="chevronRight" className="h-4 w-4" />
              קודם
            </Button>
            <div className="text-center">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white" aria-live="polite">
                {cal.monthTitle}
              </h2>
              <button type="button" onClick={cal.goToday} className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
                היום · {cal.monthEventCount} אירועים בחודש
              </button>
            </div>
            <Button variant="secondary" size="sm" onClick={cal.goNext} aria-label="החודש הבא">
              הבא
              <Icon name="chevronLeft" className="h-4 w-4" />
            </Button>
          </div>
          <CalendarGrid grid={cal.grid} eventsByDay={cal.eventsByDay} selectedKey={cal.selectedKey} todayKey={cal.todayKey} onSelect={cal.selectDay} />
        </Card>

        <Card className="flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">{formatDayTitle(cal.selectedKey)}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{cal.selectedEvents.length ? `${cal.selectedEvents.length} פעילויות` : 'אין פעילויות'}</p>
            </div>
            {canAdd && (
              <Button size="sm" icon="plus" onClick={() => openModal('eventForm', { defaultDate: cal.selectedKey })}>
                הוספה
              </Button>
            )}
          </div>

          {cal.selectedEvents.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {cal.selectedEvents.map((event) => {
                const style = EVENT_TYPE_STYLES[event.type] ?? { tone: 'slate' };
                return (
                  <li key={event.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {formatTime(event.startsAt)}–{formatTime(event.endTime)}
                        </p>
                        <p className="font-medium text-slate-900 dark:text-white">{event.title}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <Badge tone={style.tone}>{event.type}</Badge>
                          {event.assignedUserName && <Badge>אחראי/ת: {event.assignedUserName}</Badge>}
                          {event.scope === 'viewing' && <Badge tone="violet">ביקור בחדר שנרשמת אליו</Badge>}
                        </div>
                        {event.listingTitle && <p className="mt-1 text-xs text-slate-500">מודעה: {event.listingTitle}</p>}
                      </div>
                      {event.canEdit && (
                        <div className="flex shrink-0 gap-1">
                          <Button size="sm" variant="ghost" icon="edit" aria-label={`עריכת ${event.title}`} onClick={() => openModal('eventForm', { event })} />
                          <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${event.title}`} onClick={() => removeEvent(event)} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">יום פנוי{canAdd && ' - אפשר להוסיף תורנות, תשלום או אירוח.'}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
