/**
 * @file Calendar state: visible month, selected day, type / "only mine" / apartment filters.
 */
import { useCallback, useMemo, useState } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';
import { formatMonth, todayKey } from '../../../utils/dates.js';
import { buildMonthGrid, groupEventsByDay } from '../utils/calendarUtils.js';

const selectSource = (s) => ({ events: s.events, eventTypes: s.meta.eventTypes, user: s.user });

/**
 * @returns {object} Grid, grouped events, selection and filter controls.
 */
export function useCalendar() {
  const { events, eventTypes, user } = useApiStore(selectSource);
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selectedKey, setSelectedKey] = useState(todayKey());
  const [hiddenTypes, setHiddenTypes] = useState([]);
  const [onlyMine, setOnlyMine] = useState(false);

  const visibleEvents = useMemo(
    () =>
      events.filter(
        (e) => !hiddenTypes.includes(e.type) && (!onlyMine || e.assignedUserId === user?.id || e.scope === 'viewing'),
      ),
    [events, hiddenTypes, onlyMine, user],
  );

  const eventsByDay = useMemo(() => groupEventsByDay(visibleEvents), [visibleEvents]);
  const grid = useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor]);
  // How many events fall in the days of the shown month (not the grey days around it).
  const monthEventCount = useMemo(() => {
    let count = 0;
    for (const cell of grid) {
      const dayEvents = eventsByDay.get(cell.key) ?? [];
      if (cell.inMonth) count += dayEvents.length;
    }
    return count;
  }, [grid, eventsByDay]);

  const shiftMonth = useCallback((delta) => {
    setCursor(({ year, month }) => {
      const date = new Date(year, month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  }, []);

  const goToday = useCallback(() => {
    const today = new Date();
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedKey(todayKey());
  }, []);

  const selectDay = useCallback((cell) => {
    setSelectedKey(cell.key);
    if (!cell.inMonth) setCursor({ year: cell.date.getFullYear(), month: cell.date.getMonth() });
  }, []);

  const toggleType = useCallback((type) => setHiddenTypes((list) => (list.includes(type) ? list.filter((t) => t !== type) : [...list, type])), []);

  return {
    grid,
    eventsByDay,
    eventTypes,
    monthTitle: formatMonth(cursor.year, cursor.month),
    monthEventCount,
    selectedKey,
    selectedEvents: eventsByDay.get(selectedKey) ?? [],
    todayKey: todayKey(),
    goPrev: () => shiftMonth(-1),
    goNext: () => shiftMonth(1),
    goToday,
    selectDay,
    hiddenTypes,
    toggleType,
    onlyMine,
    setOnlyMine,
  };
}
