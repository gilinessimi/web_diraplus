import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Icon, Modal, SelectField, TextField } from '../../../shared/components/ui/index.js';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { useApartmentMembers } from '../../../app/hooks/useApartmentMembers.js';
import { useDebouncedValue } from '../../../app/hooks/useDebouncedValue.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { combineDateTime, toDateKey, todayKey, toTimeValue } from '../../../utils/dates.js';
import { formatTime } from '../../../utils/format.js';

const VIEWING = 'ביקור שוכר';
const NON_BLOCKING = 'תשלום חשבון';
const selectSource = (s) => ({ eventTypes: s.meta.eventTypes, managedListings: s.managedListings });

/**
 * Create / edit a calendar event. Checks the slot against the server's
 * conflict detection while the user types (debounced) and shows any clash.
 * @param {{ event?: object, defaultDate?: string, defaultType?: string, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function EventFormModal({ event, defaultDate, defaultType, onClose }) {
  const { user, isLead } = useSession();
  const { eventTypes, managedListings } = useApiStore(selectSource);
  const pending = usePending('saveEvent');
  const isManager = isLead;

  const [values, setValues] = useState(() => ({
    title: event?.title ?? '',
    type: event?.type ?? defaultType ?? eventTypes[0],
    date: event ? toDateKey(event.startsAt) : defaultDate ?? todayKey(),
    start: event ? toTimeValue(event.startsAt) : '10:00',
    end: event ? toTimeValue(event.endTime) : '11:00',
    assignedUserId: event ? event.assignedUserId ?? '' : user?.id ?? '',
    listingId: event?.listingId ?? '',
    apartmentId: event?.apartmentId ?? user?.apartmentId,
  }));
  const [errors, setErrors] = useState({});
  const [conflicts, setConflicts] = useState([]);
  const [checking, setChecking] = useState(false);

  const members = useApartmentMembers();
  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  const startsAt = combineDateTime(values.date, values.start);
  const endTime = combineDateTime(values.date, values.end);
  const slotKey = useDebouncedValue(`${startsAt}|${endTime}|${values.type}`, 400);

  const typeOptions = useMemo(() => eventTypes.filter((t) => t !== VIEWING || isManager).map((t) => ({ value: t, label: t })), [eventTypes, isManager]);
  const listingOptions = useMemo(
    () => managedListings.filter((l) => l.status === 'open' && l.apartmentId === Number(values.apartmentId)).map((l) => ({ value: l.id, label: l.title })),
    [managedListings, values.apartmentId],
  );

  useEffect(() => {
    const [s, e, type] = slotKey.split('|');
    if (s === 'null' || e === 'null' || e <= s || type === NON_BLOCKING) {
      setConflicts([]);
      return undefined;
    }
    let cancelled = false;
    setChecking(true);
    apiActions
      .checkAvailability({ startsAt: s, endTime: e, type, excludeId: event?.id })
      .then((result) => !cancelled && setConflicts(result.ok ? result.data.conflicts : []))
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
    };
  }, [slotKey, event?.id]);

  const submit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (values.title.trim().length < 2) nextErrors.title = 'יש להזין כותרת';
    if (!startsAt || !endTime || endTime <= startsAt) nextErrors.end = 'שעת הסיום חייבת להיות אחרי שעת ההתחלה';
    if (values.type === VIEWING && !values.listingId) nextErrors.listingId = 'יש לבחור מודעה לביקור';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const payload = {
      title: values.title.trim(),
      type: values.type,
      startsAt,
      endTime,
      assignedUserId: values.assignedUserId ? Number(values.assignedUserId) : null,
      listingId: values.type === VIEWING && values.listingId ? Number(values.listingId) : null,
    };
    const result = event ? await apiActions.updateEvent(event.id, payload) : await apiActions.createEvent(payload);
    if (result.ok) onClose();
    else if (result.error.details?.conflicts) setConflicts(result.error.details.conflicts);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={event ? 'עריכת אירוע' : 'אירוע חדש ביומן'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="event-form" loading={pending} disabled={conflicts.length > 0}>
            {event ? 'שמירה' : 'הוספה ליומן'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="כותרת" value={values.title} onChange={set('title')} error={errors.title} placeholder="לדוגמה: ניקיון מטבח" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="סוג" options={typeOptions} value={values.type} onChange={set('type')} />
          <SelectField
            label="אחראי/ת"
            placeholder="ללא"
            options={members.map((m) => ({ value: m.id, label: m.name }))}
            value={values.assignedUserId}
            onChange={set('assignedUserId')}
          />
        </div>
        {values.type === VIEWING && (
          <SelectField label="מודעה" placeholder="בחרו מודעה פתוחה" options={listingOptions} value={values.listingId} onChange={set('listingId')} error={errors.listingId} />
        )}
        <div className="grid grid-cols-3 gap-3">
          <TextField label="תאריך" type="date" value={values.date} onChange={set('date')} required />
          <TextField label="התחלה" type="time" value={values.start} onChange={set('start')} required />
          <TextField label="סיום" type="time" value={values.end} onChange={set('end')} error={errors.end} required />
        </div>

        <div aria-live="polite">
          {values.type === NON_BLOCKING ? (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Icon name="info" className="h-4 w-4" /> תזכורת תשלום אינה תופסת את החלל המשותף ולכן אינה מתנגשת באירועים אחרים.
            </p>
          ) : checking ? (
            <p role="status" className="flex items-center gap-2 text-xs text-slate-500">
              <Icon name="refresh" className="h-4 w-4 animate-spin" /> בודק זמינות...
            </p>
          ) : conflicts.length ? (
            <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="flex items-center gap-2 font-semibold">
                <Icon name="alert" className="h-4 w-4" /> המשבצת תפוסה - יש התנגשות עם:
              </p>
              <ul className="mt-2 space-y-1">
                {conflicts.map((c) => (
                  <li key={c.id} className="flex items-center gap-2">
                    <Badge tone="amber">{c.type}</Badge>
                    {c.title} ({formatTime(c.startsAt)}–{formatTime(c.endTime)})
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            startsAt && endTime > startsAt && (
              <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Icon name="check" className="h-4 w-4" /> המשבצת פנויה
              </p>
            )
          )}
        </div>
      </form>
    </Modal>
  );
}
