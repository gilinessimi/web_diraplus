/**
 * @file Add / edit calendar event form: state, validation, saving, and a live
 * "is this time slot free?" check against the server while the user types.
 * EventFormModal only renders what this hook returns.
 */
import { useEffect, useMemo, useState } from 'react';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { useApartmentMembers } from '../../../app/hooks/useApartmentMembers.js';
import { useDebouncedValue } from '../../../app/hooks/useDebouncedValue.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { combineDateTime, toDateKey, todayKey, toTimeValue } from '../../../utils/dates.js';
import { EVENT_TYPES } from '../../../utils/domainStyles.js';
import { hasErrors, validateEvent } from '../../../utils/validators.js';

const DEFAULT_START_TIME = '10:00';
const DEFAULT_END_TIME = '11:00';
/** Wait this long after the user stops typing before asking the server. */
const AVAILABILITY_DEBOUNCE_MS = 400;

const selectSource = (s) => ({ eventTypes: s.meta.eventTypes, managedListings: s.managedListings });

/**
 * @param {{ calendarEvent?: object, defaultDate?: string, defaultType?: string, onClose: () => void }} options
 *   `calendarEvent` is given when editing an existing event.
 * @returns {object} values, errors, availability state, select options and handlers.
 */
export function useEventForm({ calendarEvent, defaultDate, defaultType, onClose }) {
  const { user, isLead } = useSession();
  const { eventTypes, managedListings } = useApiStore(selectSource);
  const members = useApartmentMembers();
  const isSaving = usePending('saveEvent');
  const eventId = calendarEvent?.id;

  const [values, setValues] = useState(() => ({
    title: calendarEvent?.title ?? '',
    type: calendarEvent?.type ?? defaultType ?? eventTypes[0],
    date: calendarEvent ? toDateKey(calendarEvent.startsAt) : defaultDate ?? todayKey(),
    start: calendarEvent ? toTimeValue(calendarEvent.startsAt) : DEFAULT_START_TIME,
    end: calendarEvent ? toTimeValue(calendarEvent.endTime) : DEFAULT_END_TIME,
    assignedUserId: calendarEvent ? calendarEvent.assignedUserId ?? '' : user?.id ?? '',
    listingId: calendarEvent?.listingId ?? '',
  }));
  const [errors, setErrors] = useState({});
  const [conflicts, setConflicts] = useState([]);
  const [checking, setChecking] = useState(false);

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
  };

  // Full timestamps (null while the date or a time is empty).
  const startsAt = combineDateTime(values.date, values.start);
  const endTime = combineDateTime(values.date, values.end);
  const slotIsValid = Boolean(startsAt && endTime && endTime > startsAt);
  const isViewing = values.type === EVENT_TYPES.VIEWING;
  const isBill = values.type === EVENT_TYPES.BILL;

  // Only the lead may add room viewings.
  const typeOptions = useMemo(
    () => eventTypes.filter((type) => type !== EVENT_TYPES.VIEWING || isLead).map((type) => ({ value: type, label: type })),
    [eventTypes, isLead],
  );
  // A viewing is linked to one of the lead's open listings.
  const listingOptions = useMemo(
    () => managedListings.filter((l) => l.status === 'open' && l.apartmentId === user?.apartmentId).map((l) => ({ value: l.id, label: l.title })),
    [managedListings, user?.apartmentId],
  );

  // Ask the server only after the values stopped changing for a moment.
  const debouncedStart = useDebouncedValue(startsAt, AVAILABILITY_DEBOUNCE_MS);
  const debouncedEnd = useDebouncedValue(endTime, AVAILABILITY_DEBOUNCE_MS);
  const debouncedType = useDebouncedValue(values.type, AVAILABILITY_DEBOUNCE_MS);

  useEffect(() => {
    const slotIsComplete = debouncedStart && debouncedEnd && debouncedEnd > debouncedStart;
    if (!slotIsComplete || debouncedType === EVENT_TYPES.BILL) {
      setConflicts([]);
      setChecking(false);
      return undefined;
    }

    // `cancelled` ignores an old answer that arrives after the user changed the slot again.
    let cancelled = false;
    setChecking(true);
    apiActions.checkAvailability({ startsAt: debouncedStart, endTime: debouncedEnd, type: debouncedType, excludeId: eventId }).then((result) => {
      if (cancelled) return;
      setConflicts(result.ok ? result.data.conflicts : []);
      setChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, [debouncedStart, debouncedEnd, debouncedType, eventId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateEvent({ ...values, startsAt, endTime });
    setErrors(validation);
    if (hasErrors(validation)) return;

    const payload = {
      title: values.title.trim(),
      type: values.type,
      startsAt,
      endTime,
      assignedUserId: values.assignedUserId ? Number(values.assignedUserId) : null,
      listingId: isViewing && values.listingId ? Number(values.listingId) : null,
    };
    const result = calendarEvent ? await apiActions.updateEvent(eventId, payload) : await apiActions.createEvent(payload);
    if (result.ok) onClose();
    // 409 from the server: someone took the slot meanwhile - show who.
    else if (result.error.details?.conflicts) setConflicts(result.error.details.conflicts);
  };

  return {
    isEdit: Boolean(calendarEvent),
    values,
    errors,
    members,
    typeOptions,
    listingOptions,
    isViewing,
    isBill,
    slotIsValid,
    conflicts,
    checking,
    isSaving,
    handleChange,
    handleSubmit,
  };
}
